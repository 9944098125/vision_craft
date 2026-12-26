import axios from 'axios';
import { API_BASE_URL, API_ENDPOINTS, API_TIMEOUT_MS } from '@/constants/api';

const NON_REFRESH_PATHS = [
  API_ENDPOINTS.AUTH.LOGIN,
  API_ENDPOINTS.AUTH.REGISTER,
  API_ENDPOINTS.AUTH.REFRESH,
  API_ENDPOINTS.AUTH.LOGOUT,
  API_ENDPOINTS.AUTH.FORGOT_PASSWORD,
  API_ENDPOINTS.AUTH.RESET_PASSWORD,
  API_ENDPOINTS.AUTH.VERIFY_EMAIL,
];

let inMemoryAccessToken = null;
let onTokenRefreshed = null;
let onAuthFailure = null;
let activeRefreshPromise = null;

/**
 * Stores the current JWT access token strictly in memory.
 */
export function setApiAccessToken(token) {
  inMemoryAccessToken = token || null;
}

export function getApiAccessToken() {
  return inMemoryAccessToken;
}

/**
 * Registers store callbacks so the Axios interceptor can update Redux cleanly
 * without circular imports between store and apiClient.
 */
export function configureApiAuthHandlers({ onRefreshSuccess, onRefreshFailure }) {
  onTokenRefreshed = onRefreshSuccess || null;
  onAuthFailure = onRefreshFailure || null;
}

function normalizeError(error) {
  const serverPayload = error.response?.data;
  return {
    status: error.response?.status ?? null,
    code: serverPayload?.code || null,
    message:
      serverPayload?.message ||
      error.message ||
      'Unable to reach the VisionCraft API. Please try again.',
    errors: Array.isArray(serverPayload?.errors) ? serverPayload.errors : [],
    raw: error,
  };
}

function shouldSkipRefresh(url = '') {
  return NON_REFRESH_PATHS.some((path) => url.includes(path));
}

/**
 * Single shared Axios instance for all VisionCraft API calls.
 */
const apiClient = axios.create({
  baseURL: API_BASE_URL || undefined,
  timeout: API_TIMEOUT_MS,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

async function performSingleFlightRefresh() {
  if (!activeRefreshPromise) {
    activeRefreshPromise = apiClient
      .post(API_ENDPOINTS.AUTH.REFRESH, {}, { _skipAuthRefresh: true })
      .then((response) => {
        const payload = response.data?.data;
        if (!payload?.accessToken) {
          throw new Error('Refresh response did not include an access token');
        }
        setApiAccessToken(payload.accessToken);
        onTokenRefreshed?.(payload);
        return payload.accessToken;
      })
      .catch((err) => {
        setApiAccessToken(null);
        onAuthFailure?.();
        throw err;
      })
      .finally(() => {
        activeRefreshPromise = null;
      });
  }
  return activeRefreshPromise;
}

apiClient.interceptors.request.use(
  (config) => {
    if (!API_BASE_URL && !config.baseURL) {
      return Promise.reject(
        new Error(
          'VITE_API_BASE_URL is not configured. Add VITE_API_BASE_URL to backend/.env and restart the dev server.'
        )
      );
    }

    if (inMemoryAccessToken && !config.headers?.Authorization) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
    }

    return config;
  },
  (error) => Promise.reject(normalizeError(error))
);

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;

    if (
      status === 401 &&
      error.response?.data?.code !== 'INVALID_CREDENTIALS' &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest._skipAuthRefresh &&
      !shouldSkipRefresh(originalRequest.url || '')
    ) {
      originalRequest._retry = true;
      try {
        const nextToken = await performSingleFlightRefresh();
        originalRequest.headers = originalRequest.headers || {};
        originalRequest.headers.Authorization = `Bearer ${nextToken}`;
        return apiClient(originalRequest);
      } catch (refreshError) {
        return Promise.reject(normalizeError(refreshError));
      }
    }

    return Promise.reject(normalizeError(error));
  }
);

export default apiClient;

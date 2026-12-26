import apiClient from './apiClient';
import { API_ENDPOINTS } from '@/constants/api';

export async function registerRequest(payload) {
  const response = await apiClient.post(API_ENDPOINTS.AUTH.REGISTER, payload);
  return response.data;
}

export async function loginRequest(payload) {
  const response = await apiClient.post(API_ENDPOINTS.AUTH.LOGIN, payload);
  return response.data;
}

export async function refreshRequest() {
  const response = await apiClient.post(API_ENDPOINTS.AUTH.REFRESH, {}, { _skipAuthRefresh: true });
  return response.data;
}

export async function logoutRequest() {
  const response = await apiClient.post(API_ENDPOINTS.AUTH.LOGOUT);
  return response.data;
}

export async function logoutAllRequest() {
  const response = await apiClient.post(API_ENDPOINTS.AUTH.LOGOUT_ALL);
  return response.data;
}

export async function fetchMeRequest() {
  const response = await apiClient.get(API_ENDPOINTS.AUTH.ME);
  return response.data;
}

export async function updateProfileRequest(payload) {
  const response = await apiClient.patch(API_ENDPOINTS.AUTH.PROFILE, payload);
  return response.data;
}

export async function fetchPreferencesRequest() {
  const response = await apiClient.get(API_ENDPOINTS.AUTH.PREFERENCES);
  return response.data;
}

export async function updatePreferencesRequest(payload) {
  const response = await apiClient.patch(API_ENDPOINTS.AUTH.PREFERENCES, payload);
  return response.data;
}

export async function markOnboardingSeenRequest(keys) {
  const response = await apiClient.patch(API_ENDPOINTS.AUTH.ONBOARDING, { keys });
  return response.data;
}

export async function fetchSessionsRequest() {
  const response = await apiClient.get(API_ENDPOINTS.AUTH.SESSIONS);
  return response.data;
}

export async function revokeSessionRequest(familyId) {
  const response = await apiClient.delete(API_ENDPOINTS.AUTH.SESSION_BY_ID(familyId));
  return response.data;
}

export async function revokeOtherSessionsRequest() {
  const response = await apiClient.delete(API_ENDPOINTS.AUTH.REVOKE_OTHER_SESSIONS);
  return response.data;
}

export async function changePasswordRequest(payload) {
  const response = await apiClient.patch(API_ENDPOINTS.AUTH.CHANGE_PASSWORD, payload);
  return response.data;
}

export async function forgotPasswordRequest(payload) {
  const response = await apiClient.post(API_ENDPOINTS.AUTH.FORGOT_PASSWORD, payload, {
    timeout: 20000,
  });
  return response.data;
}

export async function resetPasswordRequest(payload) {
  const response = await apiClient.post(API_ENDPOINTS.AUTH.RESET_PASSWORD, payload);
  return response.data;
}

export async function verifyEmailRequest(payload) {
  const response = await apiClient.post(API_ENDPOINTS.AUTH.VERIFY_EMAIL, payload);
  return response.data;
}

export async function resendVerificationRequest() {
  const response = await apiClient.post(
    API_ENDPOINTS.AUTH.RESEND_VERIFICATION,
    {},
    { timeout: 20000 }
  );
  return response.data;
}

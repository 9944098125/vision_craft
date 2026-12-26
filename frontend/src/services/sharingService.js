import apiClient from './apiClient';
import { API_ENDPOINTS } from '@/constants/api';

export async function listBoardSharesRequest(boardId, signal) {
  const response = await apiClient.get(API_ENDPOINTS.BOARDS.SHARES(boardId), { signal });
  return response.data.data;
}

export async function createBoardShareRequest(boardId, payload) {
  const response = await apiClient.post(API_ENDPOINTS.BOARDS.SHARES(boardId), payload);
  return response.data.data;
}

export async function updateBoardShareRequest(boardId, shareId, payload) {
  const response = await apiClient.patch(
    API_ENDPOINTS.BOARDS.SHARE_BY_ID(boardId, shareId),
    payload
  );
  return response.data.data.share;
}

export async function revokeBoardShareRequest(boardId, shareId) {
  const response = await apiClient.delete(API_ENDPOINTS.BOARDS.SHARE_BY_ID(boardId, shareId));
  return response.data.data.share;
}

export async function regenerateBoardShareRequest(boardId, shareId) {
  const response = await apiClient.post(API_ENDPOINTS.BOARDS.SHARE_REGENERATE(boardId, shareId));
  return response.data.data;
}

export async function updateBoardPrivacyRequest(boardId, mode, confirmPublic = false) {
  const response = await apiClient.patch(API_ENDPOINTS.BOARDS.PRIVACY(boardId), {
    mode,
    confirmPublic,
  });
  return response.data.data;
}

export async function getPublicBoardShareRequest(token, accessToken, signal) {
  const response = await apiClient.get(API_ENDPOINTS.PUBLIC_SHARES.BY_TOKEN(token), {
    signal,
    ...(accessToken ? { headers: { 'X-Board-Share-Access': accessToken } } : {}),
  });
  return response.data.data;
}

export async function verifyPublicSharePasswordRequest(token, password) {
  const response = await apiClient.post(API_ENDPOINTS.PUBLIC_SHARES.VERIFY_PASSWORD(token), {
    password,
  });
  return response.data.data;
}

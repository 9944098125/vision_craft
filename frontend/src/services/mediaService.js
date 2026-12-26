import apiClient from './apiClient';
import { API_ENDPOINTS } from '@/constants/api';

export async function uploadMediaRequest(files, { onUploadProgress, signal } = {}) {
  const formData = new FormData();
  for (const file of files) {
    formData.append('files', file);
  }
  const response = await apiClient.post(API_ENDPOINTS.MEDIA.UPLOAD, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 60000,
    onUploadProgress,
    signal,
  });
  return response.data;
}

export async function listMediaRequest(params = {}, signal) {
  const cleanParams = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      cleanParams[key] = value;
    }
  }
  const response = await apiClient.get(API_ENDPOINTS.MEDIA.ROOT, {
    params: cleanParams,
    signal,
  });
  return response.data;
}

export async function fetchMediaStatsRequest(signal) {
  const response = await apiClient.get(API_ENDPOINTS.MEDIA.STATS, { signal });
  return response.data;
}

export async function getMediaByIdRequest(assetId, signal) {
  const response = await apiClient.get(API_ENDPOINTS.MEDIA.BY_ID(assetId), { signal });
  return response.data;
}

export async function updateMediaRequest(assetId, payload) {
  const response = await apiClient.patch(API_ENDPOINTS.MEDIA.BY_ID(assetId), payload);
  return response.data;
}

export async function deleteMediaRequest(assetId, { force = false } = {}) {
  const response = await apiClient.delete(API_ENDPOINTS.MEDIA.BY_ID(assetId), {
    params: force ? { force: 'true' } : undefined,
  });
  return response.data;
}

export async function bulkDeleteMediaRequest(assetIds, { force = false } = {}) {
  const response = await apiClient.post(API_ENDPOINTS.MEDIA.BULK_DELETE, {
    assetIds,
    force,
  });
  return response.data;
}

export async function attachThemeAssetsRequest(boardId, themeId, assetIds) {
  const response = await apiClient.post(API_ENDPOINTS.BOARDS.THEME_ASSETS(boardId, themeId), {
    assetIds,
  });
  return response.data;
}

export async function detachThemeAssetRequest(boardId, themeId, assetId) {
  const response = await apiClient.delete(
    API_ENDPOINTS.BOARDS.THEME_ASSET_BY_ID(boardId, themeId, assetId)
  );
  return response.data;
}

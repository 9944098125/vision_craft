import apiClient from './apiClient';
import { API_ENDPOINTS } from '@/constants/api';

export async function fetchVisionCategoriesRequest(signal) {
  const response = await apiClient.get(API_ENDPOINTS.VISION.CATEGORIES, { signal });
  return response.data;
}

export async function listBoardThemesRequest(boardId, signal) {
  const response = await apiClient.get(API_ENDPOINTS.BOARDS.THEMES(boardId), { signal });
  return response.data;
}

export async function createThemeRequest(boardId, payload) {
  const response = await apiClient.post(API_ENDPOINTS.BOARDS.THEMES(boardId), payload);
  return response.data;
}

export async function updateThemeRequest(boardId, themeId, payload) {
  const response = await apiClient.patch(
    API_ENDPOINTS.BOARDS.THEME_BY_ID(boardId, themeId),
    payload
  );
  return response.data;
}

export async function deleteThemeRequest(boardId, themeId) {
  const response = await apiClient.delete(API_ENDPOINTS.BOARDS.THEME_BY_ID(boardId, themeId));
  return response.data;
}

export async function bulkCreateThemesRequest(boardId, themes) {
  const response = await apiClient.post(API_ENDPOINTS.BOARDS.THEMES_BULK(boardId), { themes });
  return response.data;
}

export async function reorderThemesRequest(boardId, orderedThemeIds) {
  const response = await apiClient.patch(API_ENDPOINTS.BOARDS.THEMES_REORDER(boardId), {
    orderedThemeIds,
  });
  return response.data;
}

export async function saveDiscoveryProgressRequest(boardId, payload) {
  const response = await apiClient.patch(API_ENDPOINTS.BOARDS.DISCOVERY(boardId), payload);
  return response.data;
}

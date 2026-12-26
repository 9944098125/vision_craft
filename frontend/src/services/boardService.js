import apiClient from './apiClient';
import { API_ENDPOINTS } from '@/constants/api';

export async function fetchBoardStatsRequest(signal) {
  const response = await apiClient.get(API_ENDPOINTS.BOARDS.STATS, { signal });
  return response.data;
}

export async function listBoardsRequest(params = {}, signal) {
  const cleanParams = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      cleanParams[key] = value;
    }
  }
  const response = await apiClient.get(API_ENDPOINTS.BOARDS.ROOT, {
    params: cleanParams,
    signal,
  });
  return response.data;
}

export async function createBoardRequest(payload) {
  const response = await apiClient.post(API_ENDPOINTS.BOARDS.ROOT, payload);
  return response.data;
}

export async function getBoardByIdRequest(boardId, signal) {
  const response = await apiClient.get(API_ENDPOINTS.BOARDS.BY_ID(boardId), { signal });
  return response.data;
}

export async function updateBoardRequest(boardId, payload) {
  const response = await apiClient.patch(API_ENDPOINTS.BOARDS.BY_ID(boardId), payload);
  return response.data;
}

export async function duplicateBoardRequest(boardId) {
  const response = await apiClient.post(API_ENDPOINTS.BOARDS.DUPLICATE(boardId));
  return response.data;
}

export async function archiveBoardRequest(boardId) {
  const response = await apiClient.patch(API_ENDPOINTS.BOARDS.ARCHIVE(boardId));
  return response.data;
}

export async function restoreBoardRequest(boardId) {
  const response = await apiClient.patch(API_ENDPOINTS.BOARDS.RESTORE(boardId));
  return response.data;
}

export async function deleteBoardRequest(boardId) {
  const response = await apiClient.delete(API_ENDPOINTS.BOARDS.BY_ID(boardId));
  return response.data;
}

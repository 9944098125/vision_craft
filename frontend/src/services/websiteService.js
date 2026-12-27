import apiClient from './apiClient';
import { API_ENDPOINTS } from '@/constants/api';

export async function getBoardWebsiteRequest(boardId, signal) {
  const { data } = await apiClient.get(API_ENDPOINTS.BOARDS.WEBSITE(boardId), { signal });
  return data;
}

export async function createBoardWebsiteRequest(boardId, payload = {}) {
  const { data } = await apiClient.post(API_ENDPOINTS.BOARDS.WEBSITE(boardId), payload);
  return data;
}

export async function updateBoardWebsiteRequest(boardId, payload) {
  const { data } = await apiClient.patch(API_ENDPOINTS.BOARDS.WEBSITE(boardId), payload);
  return data;
}

export async function publishBoardWebsiteRequest(boardId) {
  const { data } = await apiClient.post(API_ENDPOINTS.BOARDS.WEBSITE_PUBLISH(boardId), {
    confirmPublic: true,
  });
  return data;
}

export async function unpublishBoardWebsiteRequest(boardId) {
  const { data } = await apiClient.post(API_ENDPOINTS.BOARDS.WEBSITE_UNPUBLISH(boardId));
  return data;
}

export async function getPublicWebsiteRequest(slug, signal) {
  const { data } = await apiClient.get(API_ENDPOINTS.PUBLIC_WEBSITES.BY_SLUG(slug), { signal });
  return data;
}

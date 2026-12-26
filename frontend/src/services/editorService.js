import apiClient from './apiClient';
import { API_ENDPOINTS } from '@/constants/api';

export async function getEditorDocumentRequest(boardId, signal) {
  const response = await apiClient.get(API_ENDPOINTS.BOARDS.EDITOR(boardId), { signal });
  return response.data;
}

export async function saveEditorDocumentRequest(boardId, payload) {
  const response = await apiClient.put(API_ENDPOINTS.BOARDS.EDITOR(boardId), payload);
  return response.data;
}

export async function listBoardRevisionsRequest(boardId, params = {}, signal) {
  const response = await apiClient.get(API_ENDPOINTS.BOARDS.REVISIONS(boardId), {
    params,
    signal,
  });
  return response.data;
}

export async function getBoardRevisionDetailRequest(boardId, revisionId, signal) {
  const response = await apiClient.get(API_ENDPOINTS.BOARDS.REVISION_BY_ID(boardId, revisionId), {
    signal,
  });
  return response.data;
}

export async function restoreBoardRevisionRequest(boardId, revisionId, expectedVersion) {
  const response = await apiClient.post(
    API_ENDPOINTS.BOARDS.REVISION_RESTORE(boardId, revisionId),
    {
      expectedVersion,
    }
  );
  return response.data;
}

import apiClient from './apiClient';
import { API_ENDPOINTS } from '@/constants/api';

function cleanQuery(params = {}) {
  const out = {};
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') out[k] = v;
  }
  return out;
}

export async function listSystemTemplatesRequest(params = {}, signal) {
  const response = await apiClient.get(API_ENDPOINTS.TEMPLATES.ROOT, {
    params: cleanQuery(params),
    signal,
  });
  return response.data;
}

export async function listPersonalTemplatesRequest(params = {}, signal) {
  const response = await apiClient.get(API_ENDPOINTS.TEMPLATES.MINE, {
    params: cleanQuery(params),
    signal,
  });
  return response.data;
}

export async function getTemplateByIdRequest(templateId, signal) {
  const response = await apiClient.get(API_ENDPOINTS.TEMPLATES.BY_ID(templateId), { signal });
  return response.data;
}

export async function createPersonalTemplateRequest(payload) {
  const response = await apiClient.post(API_ENDPOINTS.TEMPLATES.ROOT, payload);
  return response.data;
}

export async function updatePersonalTemplateRequest(templateId, payload) {
  const response = await apiClient.patch(API_ENDPOINTS.TEMPLATES.BY_ID(templateId), payload);
  return response.data;
}

export async function deletePersonalTemplateRequest(templateId) {
  const response = await apiClient.delete(API_ENDPOINTS.TEMPLATES.BY_ID(templateId));
  return response.data;
}

export async function createBoardFromTemplateRequest(payload) {
  const response = await apiClient.post(API_ENDPOINTS.BOARDS.FROM_TEMPLATE, payload);
  return response.data;
}

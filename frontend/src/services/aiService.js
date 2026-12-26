import apiClient from './apiClient';
import { API_ENDPOINTS } from '@/constants/api';

const AI_REQUEST_TIMEOUT_MS = 35000;

export async function getAiStatusRequest(signal) {
  const { data } = await apiClient.get(API_ENDPOINTS.AI.STATUS, { signal });
  return data;
}

export async function getAiUsageRequest(signal) {
  const { data } = await apiClient.get(API_ENDPOINTS.AI.USAGE, { signal });
  return data;
}

export async function refineGoalRequest(payload, signal) {
  const { data } = await apiClient.post(API_ENDPOINTS.AI.REFINE_GOAL, payload, {
    signal,
    timeout: AI_REQUEST_TIMEOUT_MS,
  });
  return data;
}

export async function suggestThemesRequest(payload, signal) {
  const { data } = await apiClient.post(API_ENDPOINTS.AI.SUGGEST_THEMES, payload, {
    signal,
    timeout: AI_REQUEST_TIMEOUT_MS,
  });
  return data;
}

export async function suggestScenesRequest(payload, signal) {
  const { data } = await apiClient.post(API_ENDPOINTS.AI.SUGGEST_SCENES, payload, {
    signal,
    timeout: AI_REQUEST_TIMEOUT_MS,
  });
  return data;
}

export async function generateCaptionsRequest(payload, signal) {
  const { data } = await apiClient.post(API_ENDPOINTS.AI.GENERATE_CAPTIONS, payload, {
    signal,
    timeout: AI_REQUEST_TIMEOUT_MS,
  });
  return data;
}

export async function generateAffirmationsRequest(payload, signal) {
  const { data } = await apiClient.post(API_ENDPOINTS.AI.GENERATE_AFFIRMATIONS, payload, {
    signal,
    timeout: AI_REQUEST_TIMEOUT_MS,
  });
  return data;
}

export async function generateImagePromptRequest(payload, signal) {
  const { data } = await apiClient.post(API_ENDPOINTS.AI.GENERATE_IMAGE_PROMPT, payload, {
    signal,
    timeout: AI_REQUEST_TIMEOUT_MS,
  });
  return data;
}

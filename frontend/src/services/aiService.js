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

export async function listSavedPromptsRequest(signal) {
  const { data } = await apiClient.get(API_ENDPOINTS.AI.SAVED_PROMPTS, { signal });
  return data;
}

export async function savePromptRequest(payload) {
  const { data } = await apiClient.post(API_ENDPOINTS.AI.SAVED_PROMPTS, payload);
  return data;
}

export async function deleteSavedPromptRequest(promptId) {
  const { data } = await apiClient.delete(API_ENDPOINTS.AI.SAVED_PROMPT_BY_ID(promptId));
  return data;
}

export async function refineGoalRequest(payload, signal) {
  const { data } = await apiClient.post(API_ENDPOINTS.AI.REFINE_GOAL, payload, {
    signal,
    timeout: AI_REQUEST_TIMEOUT_MS,
  });
  return data;
}

export async function generateGoalsRequest(payload, signal) {
  const { data } = await apiClient.post(API_ENDPOINTS.AI.GENERATE_GOALS, payload, {
    signal,
    timeout: AI_REQUEST_TIMEOUT_MS,
  });
  return data;
}

export async function breakdownGoalRequest(payload, signal) {
  const { data } = await apiClient.post(API_ENDPOINTS.AI.BREAKDOWN_GOAL, payload, {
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

export async function boardContentRequest(payload, signal) {
  const { data } = await apiClient.post(API_ENDPOINTS.AI.BOARD_CONTENT, payload, {
    signal,
    timeout: AI_REQUEST_TIMEOUT_MS,
  });
  return data;
}

export async function textAssistRequest(payload, signal) {
  const { data } = await apiClient.post(API_ENDPOINTS.AI.TEXT_ASSIST, payload, {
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

export async function analyzeImageRequest(payload, signal) {
  const { data } = await apiClient.post(API_ENDPOINTS.AI.ANALYZE_IMAGE, payload, {
    signal,
    timeout: AI_REQUEST_TIMEOUT_MS,
  });
  return data;
}

export async function recommendDesignRequest(payload, signal) {
  const { data } = await apiClient.post(API_ENDPOINTS.AI.RECOMMEND_DESIGN, payload, {
    signal,
    timeout: AI_REQUEST_TIMEOUT_MS,
  });
  return data;
}

export async function recommendTemplatesRequest(payload, signal) {
  const { data } = await apiClient.post(API_ENDPOINTS.AI.RECOMMEND_TEMPLATES, payload, {
    signal,
    timeout: AI_REQUEST_TIMEOUT_MS,
  });
  return data;
}

export async function organizeBoardRequest(payload, signal) {
  const { data } = await apiClient.post(API_ENDPOINTS.AI.ORGANIZE_BOARD, payload, {
    signal,
    timeout: AI_REQUEST_TIMEOUT_MS,
  });
  return data;
}

export async function reviewBoardRequest(payload, signal) {
  const { data } = await apiClient.post(API_ENDPOINTS.AI.REVIEW_BOARD, payload, {
    signal,
    timeout: AI_REQUEST_TIMEOUT_MS,
  });
  return data;
}

export async function recommendResizeLayoutRequest(payload, signal) {
  const { data } = await apiClient.post(API_ENDPOINTS.AI.RESIZE_RECOMMENDATIONS, payload, {
    signal,
    timeout: AI_REQUEST_TIMEOUT_MS,
  });
  return data;
}

export async function generateSocialCaptionsRequest(payload, signal) {
  const { data } = await apiClient.post(API_ENDPOINTS.AI.SOCIAL_CAPTIONS, payload, {
    signal,
    timeout: AI_REQUEST_TIMEOUT_MS,
  });
  return data;
}

export async function generateBoardDraftRequest(payload, signal) {
  const { data } = await apiClient.post(API_ENDPOINTS.AI.BOARD_GENERATION, payload, {
    signal,
    timeout: AI_REQUEST_TIMEOUT_MS,
  });
  return data;
}

export async function chatAssistantRequest(payload, signal) {
  const { data } = await apiClient.post(API_ENDPOINTS.AI.CHAT, payload, {
    signal,
    timeout: AI_REQUEST_TIMEOUT_MS,
  });
  return data;
}

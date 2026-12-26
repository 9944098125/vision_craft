/**
 * Centralized API configuration.
 * All requests MUST use this base URL driven by VITE_API_BASE_URL.
 */
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');

export const API_ENDPOINTS = Object.freeze({
  HEALTH: '/health',
  HEALTH_READY: '/health/ready',
  AUTH: Object.freeze({
    REGISTER: '/auth/register',
    LOGIN: '/auth/login',
    REFRESH: '/auth/refresh',
    LOGOUT: '/auth/logout',
    LOGOUT_ALL: '/auth/logout-all',
    ME: '/auth/me',
    PROFILE: '/auth/me/profile',
    PREFERENCES: '/auth/me/preferences',
    SESSIONS: '/auth/sessions',
    SESSION_BY_ID: (familyId) => `/auth/sessions/${encodeURIComponent(familyId)}`,
    REVOKE_OTHER_SESSIONS: '/auth/sessions/others',
    CHANGE_PASSWORD: '/auth/change-password',
    FORGOT_PASSWORD: '/auth/forgot-password',
    RESET_PASSWORD: '/auth/reset-password',
    VERIFY_EMAIL: '/auth/verify-email',
    RESEND_VERIFICATION: '/auth/resend-verification',
  }),
  VISION: Object.freeze({
    CATEGORIES: '/vision/categories',
  }),
  AI: Object.freeze({
    STATUS: '/ai/status',
    USAGE: '/ai/usage',
    REFINE_GOAL: '/ai/refine-goal',
    SUGGEST_THEMES: '/ai/suggest-themes',
    SUGGEST_SCENES: '/ai/suggest-scenes',
    GENERATE_CAPTIONS: '/ai/generate-captions',
    GENERATE_AFFIRMATIONS: '/ai/generate-affirmations',
    GENERATE_IMAGE_PROMPT: '/ai/generate-image-prompt',
  }),
  TEMPLATES: Object.freeze({
    ROOT: '/templates',
    MINE: '/templates/mine',
    BY_ID: (templateId) => `/templates/${templateId}`,
  }),
  MEDIA: Object.freeze({
    ROOT: '/media',
    STATS: '/media/stats',
    UPLOAD: '/media/upload',
    BULK_DELETE: '/media/bulk-delete',
    BY_ID: (assetId) => `/media/${assetId}`,
  }),
  BOARDS: Object.freeze({
    ROOT: '/boards',
    FROM_TEMPLATE: '/boards/from-template',
    STATS: '/boards/stats',
    BY_ID: (boardId) => `/boards/${boardId}`,
    SHARES: (boardId) => `/boards/${boardId}/shares`,
    SHARE_BY_ID: (boardId, shareId) => `/boards/${boardId}/shares/${shareId}`,
    SHARE_REGENERATE: (boardId, shareId) => `/boards/${boardId}/shares/${shareId}/regenerate`,
    PRIVACY: (boardId) => `/boards/${boardId}/privacy`,
    DUPLICATE: (boardId) => `/boards/${boardId}/duplicate`,
    ARCHIVE: (boardId) => `/boards/${boardId}/archive`,
    RESTORE: (boardId) => `/boards/${boardId}/restore`,
    EDITOR: (boardId) => `/boards/${boardId}/editor`,
    REVISIONS: (boardId) => `/boards/${boardId}/revisions`,
    REVISION_BY_ID: (boardId, revisionId) => `/boards/${boardId}/revisions/${revisionId}`,
    REVISION_RESTORE: (boardId, revisionId) => `/boards/${boardId}/revisions/${revisionId}/restore`,
    DISCOVERY: (boardId) => `/boards/${boardId}/discovery`,
    THEMES: (boardId) => `/boards/${boardId}/themes`,
    THEMES_BULK: (boardId) => `/boards/${boardId}/themes/bulk`,
    THEMES_REORDER: (boardId) => `/boards/${boardId}/themes/reorder`,
    THEME_BY_ID: (boardId, themeId) => `/boards/${boardId}/themes/${themeId}`,
    THEME_ASSETS: (boardId, themeId) => `/boards/${boardId}/themes/${themeId}/assets`,
    THEME_ASSET_BY_ID: (boardId, themeId, assetId) =>
      `/boards/${boardId}/themes/${themeId}/assets/${assetId}`,
  }),
  PUBLIC_SHARES: Object.freeze({
    BY_TOKEN: (token) => `/public/shares/${encodeURIComponent(token)}`,
    VERIFY_PASSWORD: (token) => `/public/shares/${encodeURIComponent(token)}/verify-password`,
  }),
});

export const API_TIMEOUT_MS = 10000;

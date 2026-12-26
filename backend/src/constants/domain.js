export const DEFAULT_TARGET_YEAR = 2027;

export const USER_ROLES = Object.freeze(['user', 'admin']);
export const USER_STATUSES = Object.freeze(['active', 'suspended']);

export const BOARD_VISIBILITIES = Object.freeze(['private', 'public']);
export const BOARD_STATUSES = Object.freeze(['active', 'archived', 'deleted']);

export const ELEMENT_TYPES = Object.freeze([
  'image',
  'text',
  'sticker',
  'shape',
  'card',
  'decorative',
]);

export const THEME_CATEGORIES = Object.freeze([
  'Career',
  'Health/Fitness',
  'Finance',
  'Travel',
  'Relationships',
  'Family',
  'Personal Growth',
  'Education',
  'Lifestyle',
  'Creativity',
  'Experiences',
  'Custom',
]);

export const THEME_PRIORITIES = Object.freeze(['low', 'medium', 'high']);
export const THEME_STATUSES = Object.freeze(['draft', 'active', 'completed', 'archived']);
export const DISCOVERY_COMPLETION_STATUSES = Object.freeze([
  'not_started',
  'in_progress',
  'completed',
]);

export const MEDIA_RESOURCE_TYPES = Object.freeze(['image']);
export const MEDIA_SOURCES = Object.freeze(['upload', 'generated', 'external']);
export const ALLOWED_IMAGE_MIME_TYPES = Object.freeze([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/gif',
]);
export const UPLOAD_IMAGE_MIME_TYPES = Object.freeze([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
]);
export const MAX_ASSET_TAGS = 20;
export const MAX_TAG_LENGTH = 40;

export const SHARE_PERMISSIONS = Object.freeze(['read-only']);

export const AI_USAGE_STATUSES = Object.freeze(['success', 'failed', 'rate_limited', 'cancelled']);
export const AI_OPERATIONS = Object.freeze([
  'goal_suggestions',
  'goal_refinement',
  'theme_suggestions',
  'scene_description',
  'scene_suggestions',
  'caption_generation',
  'affirmation_generation',
  'image_prompt_generation',
  'discovery_prompts',
  'image_generation',
]);

export const AI_TONES = Object.freeze([
  'minimal',
  'motivational',
  'confident',
  'calm',
  'aspirational',
  'professional',
  'personal',
]);

export const AI_VISUAL_STYLES = Object.freeze([
  'photorealistic',
  'editorial',
  'cinematic',
  'minimalist',
  'illustration',
  'watercolor',
]);

export const AI_ASPECT_RATIOS = Object.freeze(['1:1', '4:5', '16:9', '9:16']);

export const AI_MAX_INPUT_CHARS = 1500;

export const MAX_ELEMENTS_PER_BOARD = 200;
export const MAX_CANVAS_DIMENSION = 6000;
export const MIN_CANVAS_DIMENSION = 200;
export const MAX_THEMES_BULK_CREATE = 50;
export const MAX_REVISIONS_PER_BOARD = 50;
export const AUTOSAVE_REVISION_INTERVAL_MS = 2 * 60 * 1000;
export const REVISION_SOURCES = Object.freeze([
  'autosave',
  'manual_save',
  'template_apply',
  'conflict_resolution',
  'restore',
  'checkpoint',
]);

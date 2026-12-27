/**
 * Centralized constants & URL/slug safety helpers for Prompt 20: Board-to-Website Converter.
 */

export const WEBSITE_LAYOUTS = Object.freeze([
  'editorial',
  'masonry',
  'portfolio',
  'minimal',
  'magazine',
  'grid',
]);

export const WEBSITE_SECTION_TYPES = Object.freeze([
  'hero',
  'about',
  'goals',
  'gallery',
  'milestones',
  'affirmations',
  'closing',
]);

export const WEBSITE_THEME_MODES = Object.freeze(['light', 'dark']);
export const WEBSITE_STATUSES = Object.freeze(['draft', 'published']);

export const MAX_WEBSITE_SECTIONS = 12;
export const MAX_WEBSITE_IMAGE_NOTES = 40;
export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function normalizeWebsiteSlug(raw = '') {
  const cleaned = String(raw || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 56);
  return cleaned.length >= 3 ? cleaned : 'vision-site';
}

/**
 * Strictly allows http: and https: external links only.
 * Rejects javascript:, data:, vbscript:, file:, and protocol-relative // URLs.
 */
export function isSafeExternalUrl(raw) {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('//')) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeExternalUrl(raw) {
  return isSafeExternalUrl(raw) ? raw.trim() : null;
}

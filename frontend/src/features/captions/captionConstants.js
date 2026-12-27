/**
 * Frontend mirror of centralized social-caption platform constraints, tones, and lengths (Prompt 18).
 */

export const CAPTION_PLATFORMS = Object.freeze([
  {
    id: 'instagram',
    label: 'Instagram',
    maxChars: 2200,
    maxHashtags: 5,
    note: 'Hook in first ~125 chars · max 5 hashtags',
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    maxChars: 3000,
    maxHashtags: 5,
    note: 'Authentic reflection · ~140 chars before fold',
  },
  {
    id: 'facebook',
    label: 'Facebook',
    maxChars: 63206,
    maxHashtags: 5,
    note: 'Conversational paragraphs · high ceiling',
  },
  {
    id: 'x',
    label: 'X',
    maxChars: 280,
    maxHashtags: 3,
    strictLimit: true,
    note: '280 weighted chars (standard accounts)',
  },
  {
    id: 'pinterest',
    label: 'Pinterest',
    maxChars: 800,
    maxHashtags: 0,
    note: 'Keyword-rich Pin description · no hashtag spam',
  },
  {
    id: 'general',
    label: 'General',
    maxChars: 2200,
    maxHashtags: 5,
    note: 'Flexible format for any channel',
  },
]);

export const CAPTION_TONES = Object.freeze([
  'Inspirational',
  'Motivational',
  'Professional',
  'Personal',
  'Emotional',
  'Minimalist',
  'Confident',
  'Reflective',
  'Creative',
  'Casual',
]);

export const CAPTION_LENGTHS = Object.freeze([
  { id: 'short', label: 'Short', hint: '1–2 lines' },
  { id: 'medium', label: 'Medium', hint: '2–4 sentences' },
  { id: 'long', label: 'Long', hint: 'Multi-paragraph' },
]);

export const CAPTION_OPTION_ITEMS = Object.freeze([
  { key: 'includeEmojis', label: 'Include emojis', hint: 'Subtle, tasteful emojis only' },
  { key: 'includeHashtags', label: 'Include hashtags', hint: 'Platform-safe hashtag limit' },
  { key: 'includeCta', label: 'Include call to action', hint: 'Gentle, authentic prompt' },
  { key: 'includeQuestion', label: 'Include engagement question', hint: 'Invites genuine replies' },
  { key: 'firstPerson', label: 'First-person voice', hint: 'Written using "I" / "my"' },
]);

export const DEFAULT_CAPTION_OPTIONS = Object.freeze({
  includeEmojis: false,
  includeHashtags: true,
  includeCta: false,
  includeQuestion: false,
  firstPerson: true,
});

export function getCaptionPlatformConfig(platformId) {
  return CAPTION_PLATFORMS.find((p) => p.id === platformId) || CAPTION_PLATFORMS[5];
}

/**
 * Counts characters accurately using Unicode code points; applies X weighted
 * approximation (URLs = 23 chars, emojis/CJK/wide symbols = 2 chars).
 */
export function countCaptionCharacters(text = '', platformId = 'general') {
  const value = String(text || '');
  if (platformId !== 'x') {
    return Array.from(value).length;
  }

  const urlNormalized = value.replace(/https?:\/\/\S+/g, 'x'.repeat(23));
  let total = 0;
  for (const ch of urlNormalized) {
    const code = ch.codePointAt(0) || 0;
    const isWide =
      code > 0x10ff && !(code >= 0x2000 && code <= 0x200d) && !(code >= 0x2010 && code <= 0x201f);
    total += isWide ? 2 : 1;
  }
  return total;
}

export function formatCaptionWithHashtags(text = '', hashtags = [], callToAction = '') {
  const parts = [String(text || '').trim()].filter(Boolean);
  const cleanCta = String(callToAction || '').trim();
  if (cleanCta && !parts[0]?.includes(cleanCta)) {
    parts.push(cleanCta);
  }
  const cleanTags = (hashtags || []).filter(Boolean);
  if (cleanTags.length > 0) {
    parts.push(cleanTags.join(' '));
  }
  return parts.join('\n\n');
}

/**
 * Centralized social-caption platform constraints, tones, and length rules (Prompt 18).
 *
 * Character and hashtag limits reflect documented platform ceilings:
 * - Instagram: 2,200 chars; 5-hashtag cap; ~125 chars visible before "more".
 * - LinkedIn: 3,000 chars standard post; ~140-210 chars before "see more".
 * - Facebook: 63,206 chars API ceiling; ~125 chars mobile fold.
 * - X: 280 chars standard post (Premium allows up to 25,000); URLs count as 23,
 *   most emojis/CJK count as 2 weighted chars.
 * - Pinterest: 800 chars Pin description (API v5).
 * - General: flexible default (2,200 chars).
 */

export const SOCIAL_CAPTION_PLATFORM_IDS = Object.freeze([
  'instagram',
  'linkedin',
  'facebook',
  'x',
  'pinterest',
  'general',
]);

export const SOCIAL_CAPTION_PLATFORM_CONFIG = Object.freeze({
  instagram: Object.freeze({
    id: 'instagram',
    label: 'Instagram',
    maxChars: 2200,
    maxHashtags: 5,
    foldChars: 125,
    strictLimit: false,
    guidance:
      'Start with a natural opening hook that fits inside the first ~125 characters. Use clean line breaks for readability. Avoid hashtag stuffing (max 5 relevant hashtags).',
  }),
  linkedin: Object.freeze({
    id: 'linkedin',
    label: 'LinkedIn',
    maxChars: 3000,
    maxHashtags: 5,
    foldChars: 140,
    strictLimit: false,
    guidance:
      'Write in an authentic, grounded professional voice with a clear reflection or takeaway. Avoid buzzwords and artificial corporate jargon. Short paragraphs read well.',
  }),
  facebook: Object.freeze({
    id: 'facebook',
    label: 'Facebook',
    maxChars: 63206,
    maxHashtags: 5,
    foldChars: 125,
    strictLimit: false,
    guidance:
      'Use a warm, conversational tone with readable paragraphs. Keep it concise enough to stay engaging (aim well under 1,200 characters even though the platform ceiling is high).',
  }),
  x: Object.freeze({
    id: 'x',
    label: 'X',
    maxChars: 280,
    maxHashtags: 3,
    foldChars: null,
    strictLimit: true,
    guidance:
      'Stay strictly under 280 weighted characters (standard X accounts). Emojis count as 2 characters and URLs count as 23. Be sharp, concise, and clear with zero fluff.',
  }),
  pinterest: Object.freeze({
    id: 'pinterest',
    label: 'Pinterest',
    maxChars: 800,
    maxHashtags: 0,
    foldChars: null,
    strictLimit: false,
    guidance:
      'Write a descriptive, goal-oriented Pin description weaving in natural searchable keywords related to the board. Avoid hashtags (Pinterest prioritizes natural keywords).',
  }),
  general: Object.freeze({
    id: 'general',
    label: 'General',
    maxChars: 2200,
    maxHashtags: 5,
    foldChars: null,
    strictLimit: false,
    guidance: 'Write a versatile, natural caption without forced platform-specific formatting.',
  }),
});

export const SOCIAL_CAPTION_TONES = Object.freeze([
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

export const SOCIAL_CAPTION_LENGTHS = Object.freeze(['short', 'medium', 'long']);

export const SOCIAL_CAPTION_LENGTH_GUIDANCE = Object.freeze({
  short: '1-2 crisp sentences (roughly 15-40 words, tighter on X).',
  medium: '2-4 sentences or 2 short paragraphs (roughly 45-95 words; stay ≤ 260 chars on X).',
  long: 'A richer multi-paragraph reflection (roughly 100-190 words; still strictly ≤ 280 weighted chars on X).',
});

/**
 * Counts characters accurately using Unicode code points; applies X weighted
 * approximation (URLs = 23 chars, non-BMP/emoji/CJK = 2 chars) when platform === 'x'.
 */
export function countCaptionCharacters(text = '', platformId = 'general') {
  const value = String(text || '');
  if (platformId !== 'x') {
    return Array.from(value).length;
  }

  // Replace http(s) URLs with 23-char placeholder token before weighted count
  const urlNormalized = value.replace(/https?:\/\/\S+/g, 'x'.repeat(23));
  let total = 0;
  for (const ch of urlNormalized) {
    const code = ch.codePointAt(0) || 0;
    // Standard ASCII & common Latin chars weigh 1; emojis, CJK, and wide symbols weigh 2
    const isWide =
      code > 0x10ff && !(code >= 0x2000 && code <= 0x200d) && !(code >= 0x2010 && code <= 0x201f);
    total += isWide ? 2 : 1;
  }
  return total;
}

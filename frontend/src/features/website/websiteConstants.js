import { TYPOGRAPHY_PAIRINGS } from '@/features/templates/designPresets';

export const WEBSITE_LAYOUT_OPTIONS = Object.freeze([
  {
    id: 'editorial',
    label: 'Editorial',
    description: 'Spacious magazine-column story flow with pull-quote affirmations.',
  },
  {
    id: 'masonry',
    label: 'Masonry gallery',
    description: 'Asymmetric waterfall photo columns with interactive note cards.',
  },
  {
    id: 'portfolio',
    label: 'Portfolio',
    description: 'Split-screen hero with numbered goal cards and crisp showcase grid.',
  },
  {
    id: 'minimal',
    label: 'Minimal landing page',
    description: 'Calm centered single column with generous breathing room.',
  },
  {
    id: 'magazine',
    label: 'Magazine',
    description: 'Bold full-bleed banner, featured lead grid, and milestones strip.',
  },
  {
    id: 'grid',
    label: 'Grid gallery',
    description: 'Symmetrical card matrix pairing structured goals and visual tiles.',
  },
]);

export const WEBSITE_SECTION_LABELS = Object.freeze({
  hero: 'Hero section',
  about: 'About this vision',
  goals: 'Goals',
  gallery: 'Image gallery',
  milestones: 'Milestones',
  affirmations: 'Affirmations',
  closing: 'Closing message',
});

export const WEBSITE_COLOR_SWATCHES = Object.freeze([
  { name: 'Terracotta', primary: '#9A5B32', bg: '#FAF8F5' },
  { name: 'Sage Earth', primary: '#4F6D5A', bg: '#EEF3EF' },
  { name: 'Ocean Calm', primary: '#305A6E', bg: '#EEF3F5' },
  { name: 'Plum Dusk', primary: '#6B4E71', bg: '#F4F0F7' },
  { name: 'Charcoal', primary: '#292524', bg: '#F7F5F0' },
  { name: 'Amber Gold', primary: '#B45309', bg: '#FBF7F0' },
]);

export function getWebsiteFontPair(fontPairingId) {
  return TYPOGRAPHY_PAIRINGS.find((t) => t.id === fontPairingId) || TYPOGRAPHY_PAIRINGS[0];
}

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

export function buildPublicWebsiteUrl(slug) {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/site/${encodeURIComponent(slug || '')}`;
}

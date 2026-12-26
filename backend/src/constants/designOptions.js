/**
 * Backend allowlist mirroring frontend/src/features/templates/designPresets.js
 * so AI theme/design recommendations only reference real supported presets.
 */

export const SUPPORTED_COLOR_PALETTES = Object.freeze([
  { id: 'warm-minimal', name: 'Warm Minimal', bg: '#FAF8F5', accent: '#9A5B32' },
  { id: 'soft-neutral', name: 'Soft Neutral', bg: '#F6F1E9', accent: '#8C6239' },
  { id: 'sage-earth', name: 'Sage & Earth', bg: '#EBF1EC', accent: '#4F6D5A' },
  { id: 'ocean-calm', name: 'Ocean Calm', bg: '#EEF3F5', accent: '#305A6E' },
  { id: 'sunset-energy', name: 'Sunset Energy', bg: '#FAF4EE', accent: '#B84B2A' },
  { id: 'lavender-dreams', name: 'Lavender Dreams', bg: '#F4F0F7', accent: '#6B4E71' },
  { id: 'monochrome', name: 'Monochrome', bg: '#FFFFFF', accent: '#404040' },
  { id: 'modern-editorial', name: 'Modern Editorial', bg: '#F7F5F0', accent: '#8A5A3C' },
  { id: 'bold-vibrant', name: 'Bold & Vibrant', bg: '#FCF7F2', accent: '#A84E5A' },
  { id: 'pastel-studio', name: 'Pastel Studio', bg: '#FBF3F1', accent: '#9B5660' },
  { id: 'midnight-contrast', name: 'Midnight Contrast', bg: '#1C1917', accent: '#D97706' },
  { id: 'natural-harmony', name: 'Natural Harmony', bg: '#F2EFEA', accent: '#6B705C' },
]);

export const SUPPORTED_TYPOGRAPHY_PAIRINGS = Object.freeze([
  { id: 'studio-sans', name: 'Studio Sans', heading: 'Poppins', body: 'Poppins' },
  { id: 'editorial-classic', name: 'Editorial Classic', heading: 'Georgia, serif', body: 'Poppins' },
  { id: 'modern-serif', name: 'Modern Serif', heading: 'ui-serif, serif', body: 'Poppins' },
  { id: 'creative-mono', name: 'Creative Mono', heading: 'ui-monospace, monospace', body: 'Poppins' },
  { id: 'bold-poster', name: 'Bold Poster', heading: 'Poppins', body: 'Poppins' },
  { id: 'airy-light', name: 'Airy Light', heading: 'Georgia, serif', body: 'Poppins' },
]);

export const SUPPORTED_LAYOUT_PRESETS = Object.freeze([
  { id: 'balanced-grid', name: 'Balanced Grid', desc: 'Even columns with clean spacing' },
  { id: 'editorial-collage', name: 'Editorial Collage', desc: 'Subtle tilted gallery overlap' },
  { id: 'photo-mosaic', name: 'Photo Mosaic', desc: 'Tight visual-first tile matrix' },
  { id: 'vertical-story', name: 'Vertical Story', desc: 'Stacked top-to-bottom rhythm' },
  { id: 'center-focus', name: 'Center Focus', desc: 'Hero center surrounded by anchors' },
  { id: 'asymmetric-gallery', name: 'Asymmetric Gallery', desc: 'Wide feature + side accents' },
  { id: 'clean-minimal', name: 'Clean Minimal', desc: 'Generous margins, calm breathing room' },
  { id: 'magazine-layout', name: 'Magazine Layout', desc: 'Title left, visual feature right' },
]);

export const SUPPORTED_PALETTE_IDS = Object.freeze(SUPPORTED_COLOR_PALETTES.map((p) => p.id));
export const SUPPORTED_TYPOGRAPHY_IDS = Object.freeze(
  SUPPORTED_TYPOGRAPHY_PAIRINGS.map((t) => t.id)
);
export const SUPPORTED_LAYOUT_IDS = Object.freeze(SUPPORTED_LAYOUT_PRESETS.map((l) => l.id));

/**
 * Centralized JS mirror of VisionCraft CSS design tokens for programmatic usage
 * (e.g., canvas export presets, dynamic previews, and editor swatch pickers).
 */
export const DESIGN_TOKENS = Object.freeze({
  colors: {
    primary: '#1c1917',
    secondary: '#4f6d5a',
    accent: '#9a5b32',
    canvas: '#f7f5f0',
    canvasSubtle: '#f1ede6',
    surface: '#ffffff',
    ink: '#1c1917',
    muted: '#67605a',
    border: '#e6e1d9',
    success: '#2f6846',
    warning: '#8f5a12',
    error: '#a63434',
    info: '#2d5c7f',
    tints: {
      clay: '#f2e4d8',
      sage: '#e4ede6',
      mist: '#e5ebf0',
      sand: '#f4eee2',
      blush: '#f3e6e4',
    },
  },
  fonts: {
    sans: 'Poppins',
    display: 'Poppins',
  },
  fontWeights: {
    thin: 400,
    default: 600,
    regular: 400,
    medium: 600,
    semibold: 600,
    bold: 800,
  },
  typographyScale: {
    xs: '0.75rem',
    sm: '0.875rem',
    base: '1rem',
    lg: '1.125rem',
    xl: '1.25rem',
    '2xl': '1.5rem',
    '3xl': '2rem',
    '4xl': '2.75rem',
    '5xl': '3.75rem',
  },
  lineHeights: {
    tight: 1.08,
    snug: 1.25,
    normal: 1.5,
    relaxed: 1.65,
  },
  spacing: {
    1: '0.25rem',
    2: '0.5rem',
    3: '0.75rem',
    4: '1rem',
    6: '1.5rem',
    8: '2rem',
    12: '3rem',
    16: '4rem',
    24: '6rem',
  },
  radii: {
    sm: '6px',
    md: '10px',
    lg: '14px',
    xl: '18px',
    '2xl': '24px',
    full: '9999px',
  },
  breakpoints: {
    sm: '640px',
    md: '768px',
    lg: '1024px',
    xl: '1280px',
    '2xl': '1536px',
  },
  durations: {
    fast: 0.14,
    base: 0.2,
    slow: 0.32,
  },
});

export const CANVAS_SWATCHES = Object.freeze([
  { id: 'warm-paper', label: 'Warm Paper', value: '#f7f5f0' },
  { id: 'pure-linen', label: 'Pure Linen', value: '#ffffff' },
  { id: 'clay-wash', label: 'Soft Clay', value: '#f2e4d8' },
  { id: 'sage-mist', label: 'Sage Mist', value: '#e4ede6' },
  { id: 'sky-fog', label: 'Quiet Mist', value: '#e5ebf0' },
  { id: 'blush-sand', label: 'Blush Sand', value: '#f3e6e4' },
  { id: 'charcoal', label: 'Studio Charcoal', value: '#1c1917' },
]);

export const FONT_PAIRINGS = Object.freeze([
  {
    id: 'poppins',
    label: 'Poppins (Default)',
    display: 'Poppins',
    body: 'Poppins',
  },
  {
    id: 'modern',
    label: 'Poppins + Sans',
    display: 'Poppins',
    body: 'sans-serif',
  },
  { id: 'classic', label: 'Georgia + Poppins', display: 'Georgia', body: 'Poppins' },
]);

/**
 * Unified Design Customization presets for Prompt 09:
 * - 12 curated color palettes
 * - 6 typography pairings
 * - 8 deterministic layout composition transformations
 */

export const COLOR_PALETTES = Object.freeze([
  {
    id: 'warm-minimal',
    name: 'Warm Minimal',
    bg: '#FAF8F5',
    surface: '#EDE8E0',
    accent: '#9A5B32',
    ink: '#1C1917',
  },
  {
    id: 'soft-neutral',
    name: 'Soft Neutral',
    bg: '#F6F1E9',
    surface: '#E5D8C5',
    accent: '#8C6239',
    ink: '#2A231E',
  },
  {
    id: 'sage-earth',
    name: 'Sage & Earth',
    bg: '#EBF1EC',
    surface: '#D6E2D8',
    accent: '#4F6D5A',
    ink: '#1F2E24',
  },
  {
    id: 'ocean-calm',
    name: 'Ocean Calm',
    bg: '#EEF3F5',
    surface: '#D6E4EA',
    accent: '#305A6E',
    ink: '#1B2830',
  },
  {
    id: 'sunset-energy',
    name: 'Sunset Energy',
    bg: '#FAF4EE',
    surface: '#F0D5C1',
    accent: '#B84B2A',
    ink: '#261712',
  },
  {
    id: 'lavender-dreams',
    name: 'Lavender Dreams',
    bg: '#F4F0F7',
    surface: '#E4DAE9',
    accent: '#6B4E71',
    ink: '#231C26',
  },
  {
    id: 'monochrome',
    name: 'Monochrome',
    bg: '#FFFFFF',
    surface: '#F0F0F0',
    accent: '#404040',
    ink: '#111111',
  },
  {
    id: 'modern-editorial',
    name: 'Modern Editorial',
    bg: '#F7F5F0',
    surface: '#E8DFD3',
    accent: '#8A5A3C',
    ink: '#292524',
  },
  {
    id: 'bold-vibrant',
    name: 'Bold & Vibrant',
    bg: '#FCF7F2',
    surface: '#F4DFC8',
    accent: '#A84E5A',
    ink: '#2B2129',
  },
  {
    id: 'pastel-studio',
    name: 'Pastel Studio',
    bg: '#FBF3F1',
    surface: '#F0DDD9',
    accent: '#9B5660',
    ink: '#2E1E21',
  },
  {
    id: 'midnight-contrast',
    name: 'Midnight Contrast',
    bg: '#1C1917',
    surface: '#292524',
    accent: '#D97706',
    ink: '#FAF8F5',
  },
  {
    id: 'natural-harmony',
    name: 'Natural Harmony',
    bg: '#F2EFEA',
    surface: '#E2DCD2',
    accent: '#6B705C',
    ink: '#2E2B26',
  },
]);

export const TYPOGRAPHY_PAIRINGS = Object.freeze([
  {
    id: 'studio-sans',
    name: 'Studio Sans',
    heading: 'Poppins',
    body: 'Poppins',
    sample: 'Calm Clarity',
  },
  {
    id: 'editorial-classic',
    name: 'Editorial Classic',
    heading: 'Georgia, serif',
    body: 'Poppins',
    sample: 'Next Chapter',
  },
  {
    id: 'modern-serif',
    name: 'Modern Serif',
    heading: 'ui-serif, serif',
    body: 'Poppins',
    sample: 'Quiet Vision',
  },
  {
    id: 'creative-mono',
    name: 'Creative Mono',
    heading: 'ui-monospace, monospace',
    body: 'Poppins',
    sample: '2027 · LOG',
  },
  {
    id: 'bold-poster',
    name: 'Bold Poster',
    heading: 'Poppins',
    body: 'Poppins',
    sample: 'BIG DREAMS',
    headingWeight: 800,
    bodyWeight: 600,
  },
  {
    id: 'airy-light',
    name: 'Airy Light',
    heading: 'Georgia, serif',
    body: 'Poppins',
    sample: 'Slow Morning',
    headingWeight: 600,
    bodyWeight: 400,
  },
]);

export const LAYOUT_PRESETS = Object.freeze([
  { id: 'balanced-grid', name: 'Balanced Grid', desc: 'Even columns with clean spacing' },
  { id: 'editorial-collage', name: 'Editorial Collage', desc: 'Subtle tilted gallery overlap' },
  { id: 'photo-mosaic', name: 'Photo Mosaic', desc: 'Tight visual-first tile matrix' },
  { id: 'vertical-story', name: 'Vertical Story', desc: 'Stacked top-to-bottom rhythm' },
  { id: 'center-focus', name: 'Center Focus', desc: 'Hero center surrounded by anchors' },
  { id: 'asymmetric-gallery', name: 'Asymmetric Gallery', desc: 'Wide feature + side accents' },
  { id: 'clean-minimal', name: 'Clean Minimal', desc: 'Generous margins, calm breathing room' },
  { id: 'magazine-layout', name: 'Magazine Layout', desc: 'Title left, visual feature right' },
]);

/**
 * Deterministic composition transformation that repositions unlocked visible elements
 * while preserving every element's content, media references, and theme associations.
 */
export function computeLayoutTransformation(elements, canvas, presetId) {
  const unlocked = elements.filter((el) => !el.locked && !el.hidden);
  if (!unlocked.length) return elements;

  const pad = presetId === 'clean-minimal' ? 110 : presetId === 'photo-mosaic' ? 40 : 72;
  const gap = presetId === 'photo-mosaic' ? 20 : 32;
  const innerW = Math.max(200, canvas.width - pad * 2);
  const innerH = Math.max(200, canvas.height - pad * 2);

  const headings = unlocked.filter((el) => el.type === 'text' && (el.styles?.fontSize || 24) >= 34);
  const bodyItems = unlocked.filter((el) => !headings.includes(el));

  const nextPosMap = new Map();

  // Place primary heading cleanly at top when present (except magazine-layout)
  let topOffset = pad;
  if (headings.length > 0 && presetId !== 'magazine-layout' && presetId !== 'editorial-collage') {
    const h = headings[0];
    nextPosMap.set(h.id, {
      x: Math.round(pad),
      y: Math.round(pad),
      width: Math.round(innerW),
      height: Math.min(140, Math.max(72, h.height)),
      rotation: 0,
    });
    topOffset = pad + Math.min(140, Math.max(72, h.height)) + gap;
    headings.slice(1).forEach((extra) => bodyItems.unshift(extra));
  }

  const pool =
    presetId === 'magazine-layout' || presetId === 'editorial-collage' ? unlocked : bodyItems;
  const availH = Math.max(160, canvas.height - topOffset - pad);
  const count = pool.length;

  if (count === 0) {
    return elements.map((el) => (nextPosMap.has(el.id) ? { ...el, ...nextPosMap.get(el.id) } : el));
  }

  if (presetId === 'vertical-story') {
    const rowH = Math.max(90, (availH - gap * (count - 1)) / count);
    pool.forEach((el, idx) => {
      nextPosMap.set(el.id, {
        x: Math.round(pad + innerW * 0.08),
        y: Math.round(topOffset + idx * (rowH + gap)),
        width: Math.round(innerW * 0.84),
        height: Math.round(rowH),
        rotation: 0,
      });
    });
  } else if (presetId === 'center-focus') {
    const hero = pool[0];
    const heroW = Math.round(innerW * 0.46);
    const heroH = Math.round(availH * 0.62);
    nextPosMap.set(hero.id, {
      x: Math.round((canvas.width - heroW) / 2),
      y: Math.round(topOffset + (availH - heroH) / 2),
      width: heroW,
      height: heroH,
      rotation: 0,
    });
    const rest = pool.slice(1);
    const radiusX = innerW * 0.36;
    const radiusY = availH * 0.34;
    const cx = canvas.width / 2;
    const cy = topOffset + availH / 2;
    rest.forEach((el, idx) => {
      const angle = (idx / Math.max(1, rest.length)) * Math.PI * 2 - Math.PI / 2;
      const w = Math.min(300, Math.round(innerW * 0.22));
      const h = Math.min(220, Math.round(availH * 0.26));
      nextPosMap.set(el.id, {
        x: Math.round(
          Math.max(pad, Math.min(cx + Math.cos(angle) * radiusX - w / 2, canvas.width - pad - w))
        ),
        y: Math.round(
          Math.max(
            topOffset,
            Math.min(cy + Math.sin(angle) * radiusY - h / 2, canvas.height - pad - h)
          )
        ),
        width: w,
        height: h,
        rotation: 0,
      });
    });
  } else if (presetId === 'magazine-layout') {
    const leftW = Math.round(innerW * 0.36);
    const rightX = pad + leftW + gap;
    const rightW = innerW - leftW - gap;
    const leftItems = pool.slice(0, Math.ceil(count / 2));
    const rightItems = pool.slice(Math.ceil(count / 2));
    const lh = (innerH - gap * Math.max(0, leftItems.length - 1)) / Math.max(1, leftItems.length);
    leftItems.forEach((el, idx) => {
      nextPosMap.set(el.id, {
        x: pad,
        y: Math.round(pad + idx * (lh + gap)),
        width: leftW,
        height: Math.round(Math.max(80, lh)),
        rotation: 0,
      });
    });
    const rh = (innerH - gap * Math.max(0, rightItems.length - 1)) / Math.max(1, rightItems.length);
    rightItems.forEach((el, idx) => {
      nextPosMap.set(el.id, {
        x: rightX,
        y: Math.round(pad + idx * (rh + gap)),
        width: rightW,
        height: Math.round(Math.max(80, rh)),
        rotation: 0,
      });
    });
  } else if (presetId === 'asymmetric-gallery') {
    const heroW = Math.round(innerW * 0.56);
    nextPosMap.set(pool[0].id, {
      x: pad,
      y: topOffset,
      width: heroW,
      height: Math.round(availH * 0.65),
      rotation: 0,
    });
    const side = pool.slice(1);
    const sideX = pad + heroW + gap;
    const sideW = innerW - heroW - gap;
    const sideH = (availH - gap * Math.max(0, side.length - 1)) / Math.max(1, side.length);
    side.forEach((el, idx) => {
      nextPosMap.set(el.id, {
        x: sideX,
        y: Math.round(topOffset + idx * (sideH + gap)),
        width: sideW,
        height: Math.round(Math.max(90, sideH)),
        rotation: 0,
      });
    });
  } else {
    // Balanced Grid, Photo Mosaic, Clean Minimal, Editorial Collage
    const cols = count === 1 ? 1 : count <= 4 ? 2 : 3;
    const rows = Math.ceil(count / cols);
    const cellW = (innerW - gap * (cols - 1)) / cols;
    const cellH = (availH - gap * (rows - 1)) / rows;
    const tiltCycle = [-3, 2, -1, 3, -2, 1];

    pool.forEach((el, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      nextPosMap.set(el.id, {
        x: Math.round(pad + col * (cellW + gap)),
        y: Math.round(topOffset + row * (cellH + gap)),
        width: Math.round(cellW),
        height: Math.round(Math.max(80, cellH)),
        rotation: presetId === 'editorial-collage' ? tiltCycle[idx % tiltCycle.length] : 0,
      });
    });
  }

  return elements.map((el) => (nextPosMap.has(el.id) ? { ...el, ...nextPosMap.get(el.id) } : el));
}

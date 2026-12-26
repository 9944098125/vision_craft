import { MAX_EXPORT_DIMENSION, MAX_EXPORT_PIXELS, MIN_EXPORT_DIMENSION } from './exportConstants';

export const EXPORT_PRESETS = Object.freeze([
  {
    id: 'original',
    label: 'Original Canvas',
    category: 'original',
    ratio: 'Original',
    width: null,
    height: null,
    use: 'Preserve current canvas dimensions',
  },
  {
    id: 'square-post',
    label: 'Square Post',
    category: 'social',
    ratio: '1:1',
    width: 1080,
    height: 1080,
    use: 'Instagram & LinkedIn square',
  },
  {
    id: 'portrait-post',
    label: 'Portrait Post',
    category: 'social',
    ratio: '4:5',
    width: 1080,
    height: 1350,
    use: 'Instagram feed portrait (4:5)',
  },
  {
    id: 'landscape-post',
    label: 'Landscape Post',
    category: 'social',
    ratio: '16:9',
    width: 1200,
    height: 675,
    use: 'X / LinkedIn / blog banner',
  },
  {
    id: 'story',
    label: 'Story',
    category: 'social',
    ratio: '9:16',
    width: 1080,
    height: 1920,
    use: 'Stories & Reels (9:16)',
  },
  {
    id: 'wallpaper-iphone',
    label: 'Phone Wallpaper',
    category: 'wallpaper',
    ratio: '9:19.5',
    width: 1170,
    height: 2532,
    use: 'Modern iPhone lock screen',
    isWallpaper: true,
  },
  {
    id: 'wallpaper-android',
    label: 'Android Wallpaper',
    category: 'wallpaper',
    ratio: '9:20',
    width: 1080,
    height: 2400,
    use: 'Standard Android display',
    isWallpaper: true,
  },
  {
    id: 'wallpaper-promax',
    label: 'Large Wallpaper',
    category: 'wallpaper',
    ratio: '9:19.5',
    width: 1290,
    height: 2796,
    use: 'Large flagship phone display',
    isWallpaper: true,
  },
  {
    id: 'hd-landscape',
    label: 'HD Landscape',
    category: 'desktop',
    ratio: '16:9',
    width: 1920,
    height: 1080,
    use: 'Desktop wallpaper & slides',
  },
  {
    id: 'custom',
    label: 'Custom Size',
    category: 'custom',
    ratio: 'Custom',
    width: null,
    height: null,
    use: 'User-defined width & height',
  },
]);

export function resolvePresetDimensions(presetId, canvasSettings, customWidth, customHeight) {
  const baseW = Math.round(canvasSettings?.width || 1600);
  const baseH = Math.round(canvasSettings?.height || 1200);
  if (presetId === 'custom') {
    return {
      width: Math.round(Number(customWidth) || 0),
      height: Math.round(Number(customHeight) || 0),
      isWallpaper: false,
    };
  }
  const preset = EXPORT_PRESETS.find((p) => p.id === presetId) || EXPORT_PRESETS[0];
  if (preset.id === 'original') {
    return { width: baseW, height: baseH, isWallpaper: false };
  }
  return {
    width: preset.width,
    height: preset.height,
    isWallpaper: Boolean(preset.isWallpaper),
  };
}

export function formatAspectRatio(width, height) {
  const w = Math.round(Number(width) || 0);
  const h = Math.round(Number(height) || 0);
  if (w <= 0 || h <= 0) return '—';
  const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));
  const d = gcd(w, h);
  const rw = w / d;
  const rh = h / d;
  if (rw <= 32 && rh <= 32) return `${rw}:${rh}`;
  return `${(w / h).toFixed(2)}:1`;
}

export function validateExportDimensions(width, height) {
  const w = Number(width);
  const h = Number(height);
  if (!Number.isFinite(w) || !Number.isFinite(h) || !Number.isInteger(w) || !Number.isInteger(h)) {
    return 'Width and height must be whole numbers.';
  }
  if (w < MIN_EXPORT_DIMENSION || h < MIN_EXPORT_DIMENSION) {
    return `Dimensions must be at least ${MIN_EXPORT_DIMENSION}×${MIN_EXPORT_DIMENSION} px.`;
  }
  if (w > MAX_EXPORT_DIMENSION || h > MAX_EXPORT_DIMENSION) {
    return `Maximum supported dimension is ${MAX_EXPORT_DIMENSION} px per side to keep browser memory safe.`;
  }
  if (w * h > MAX_EXPORT_PIXELS) {
    return `Total area (${((w * h) / 1_000_000).toFixed(1)} MP) exceeds the safe 12 MP browser limit. Try a smaller size (e.g., 1920×1080 or 1080×1350).`;
  }
  return null;
}

/**
 * Computes the destination rectangle for placing the original board inside the export frame
 * without ever distorting aspect ratio or mutating the board document.
 * offsetX / offsetY are normalized pan adjustments in [-1, 1].
 */
export function computeFitFillRect({
  srcWidth,
  srcHeight,
  destWidth,
  destHeight,
  fitMode = 'fit',
  offsetX = 0,
  offsetY = 0,
}) {
  const sw = Math.max(1, Number(srcWidth) || 1);
  const sh = Math.max(1, Number(srcHeight) || 1);
  const dw = Math.max(1, Number(destWidth) || 1);
  const dh = Math.max(1, Number(destHeight) || 1);

  const scale = fitMode === 'fill' ? Math.max(dw / sw, dh / sh) : Math.min(dw / sw, dh / sh);
  const drawW = sw * scale;
  const drawH = sh * scale;

  const baseX = (dw - drawW) / 2;
  const baseY = (dh - drawH) / 2;
  const maxShiftX = Math.abs(dw - drawW) / 2;
  const maxShiftY = Math.abs(dh - drawH) / 2;
  const clampedOX = Math.max(-1, Math.min(1, Number(offsetX) || 0));
  const clampedOY = Math.max(-1, Math.min(1, Number(offsetY) || 0));

  return {
    x: baseX + clampedOX * maxShiftX,
    y: baseY + clampedOY * maxShiftY,
    width: drawW,
    height: drawH,
    scale,
  };
}

/**
 * Builds a clean, filesystem-safe export filename without exposing internal IDs.
 */
export function sanitizeExportFilename({ title, format, width, height }) {
  const slug = String(title || 'vision-board')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const base = slug || 'vision-board';
  const ext = format === 'jpg' ? 'jpg' : format === 'html' ? 'html' : 'png';
  if (ext === 'html') {
    return `visioncraft-${base}.html`;
  }
  return `visioncraft-${base}-${Math.round(width)}x${Math.round(height)}.${ext}`;
}

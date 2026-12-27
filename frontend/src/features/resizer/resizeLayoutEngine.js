import { computeFitFillRect } from '@/features/export/exportPresets';

export const ALIGNMENT_MODES = Object.freeze([
  { id: 'center', label: 'Center', offsetY: 0 },
  { id: 'top', label: 'Top', offsetY: -1 },
  { id: 'bottom', label: 'Bottom', offsetY: 1 },
]);

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

/**
 * Returns the pixel safe-area rectangle for a target canvas and preset safe-area ratios.
 */
export function getSafeAreaRect(width, height, safeArea = {}) {
  const w = Math.max(1, Number(width) || 1);
  const h = Math.max(1, Number(height) || 1);
  const left = Math.round(w * clamp(Number(safeArea.left) || 0, 0, 0.4));
  const right = Math.round(w * clamp(Number(safeArea.right) || 0, 0, 0.4));
  const top = Math.round(h * clamp(Number(safeArea.top) || 0, 0, 0.4));
  const bottom = Math.round(h * clamp(Number(safeArea.bottom) || 0, 0, 0.4));

  return {
    x: left,
    y: top,
    width: Math.max(1, w - left - right),
    height: Math.max(1, h - top - bottom),
  };
}

/**
 * Computes which derived visible elements fall outside the approximate safe-area box.
 */
export function detectSafeAreaWarnings(derivedElements = [], targetWidth, targetHeight, safeArea) {
  const safe = getSafeAreaRect(targetWidth, targetHeight, safeArea);
  const warnings = [];
  for (const el of derivedElements) {
    if (el.hidden) continue;
    const outLeft = el.x < safe.x;
    const outTop = el.y < safe.y;
    const outRight = el.x + el.width > safe.x + safe.width;
    const outBottom = el.y + el.height > safe.y + safe.height;
    if (outLeft || outTop || outRight || outBottom) {
      warnings.push({
        id: el.id,
        label: el.metadata?.label || el.type,
        type: el.type,
      });
    }
  }
  return warnings;
}

/**
 * Pure, non-mutating transformation engine.
 * Converts an existing board document into a derived target-dimension canvas document
 * suitable for live preview, export (via existing exportService), or Save as New Board.
 *
 * Preserves aspect ratio (never stretches images or distorts text), rotation, z-index,
 * backgrounds, and decorative elements.
 */
export function computeResizedBoardDocument({
  canvasSettings,
  elements = [],
  targetWidth,
  targetHeight,
  fitMode = 'fit',
  alignment = 'center',
  offsetX = 0,
  offsetY = 0,
  backgroundColor,
  textScale = 1,
  aiOverrides = null,
}) {
  const srcW = Math.max(1, Number(canvasSettings?.width) || 1600);
  const srcH = Math.max(1, Number(canvasSettings?.height) || 1200);
  const destW = Math.max(1, Math.round(Number(targetWidth) || srcW));
  const destH = Math.max(1, Math.round(Number(targetHeight) || srcH));

  const alignPreset = ALIGNMENT_MODES.find((a) => a.id === alignment);
  const effectiveOffsetY =
    alignment === 'custom' ? clamp(Number(offsetY) || 0, -1, 1) : (alignPreset?.offsetY ?? 0);
  const effectiveOffsetX = clamp(Number(offsetX) || 0, -1, 1);

  const rect = computeFitFillRect({
    srcWidth: srcW,
    srcHeight: srcH,
    destWidth: destW,
    destHeight: destH,
    fitMode,
    offsetX: effectiveOffsetX,
    offsetY: effectiveOffsetY,
  });

  const scale = rect.scale;
  const safeTextScale = clamp(Number(textScale) || 1, 0.7, 1.5);

  const hiddenSet = new Set(aiOverrides?.hiddenIds || []);
  const textScaleMap = new Map(
    Object.entries(aiOverrides?.textScaleById || {}).map(([id, mult]) => [
      id,
      clamp(Number(mult) || 1, 0.65, 1.5),
    ])
  );
  const repositionMap = new Map(Object.entries(aiOverrides?.repositionById || {}));

  const derivedElements = [...elements]
    .sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0))
    .map((el, idx) => {
      const nextHidden = Boolean(el.hidden || hiddenSet.has(el.id));
      const baseX = rect.x + (Number(el.x) || 0) * scale;
      const baseY = rect.y + (Number(el.y) || 0) * scale;
      const nextW = Math.max(8, (Number(el.width) || 100) * scale);
      const nextH = Math.max(8, (Number(el.height) || 100) * scale);

      // Apply optional validated AI relative reposition shift (normalized percentages)
      const shift = repositionMap.get(el.id);
      const finalX = shift
        ? clamp(
            destW * clamp(Number(shift.xPct) || 0, 0, 1) - nextW / 2,
            -nextW * 0.5,
            destW - nextW * 0.5
          )
        : baseX;
      const finalY = shift
        ? clamp(
            destH * clamp(Number(shift.yPct) || 0, 0, 1) - nextH / 2,
            -nextH * 0.5,
            destH - nextH * 0.5
          )
        : baseY;

      const styles = { ...(el.styles || {}) };
      if (styles.borderWidth !== undefined) {
        styles.borderWidth = clamp((Number(styles.borderWidth) || 0) * scale, 0, 24);
      }
      if (styles.borderRadius !== undefined) {
        styles.borderRadius = clamp((Number(styles.borderRadius) || 0) * scale, 0, 500);
      }
      if (styles.padding !== undefined) {
        styles.padding = clamp((Number(styles.padding) || 0) * scale, 0, 120);
      }
      if (el.type === 'text') {
        const aiFontMult = textScaleMap.get(el.id) ?? 1;
        const baseFont = Number(styles.fontSize) || 24;
        // Clamp font readability within [10, 240] px on output canvas
        styles.fontSize = Math.round(clamp(baseFont * scale * safeTextScale * aiFontMult, 10, 240));
        if (styles.letterSpacing !== undefined) {
          styles.letterSpacing = clamp((Number(styles.letterSpacing) || 0) * scale, -10, 40);
        }
      }

      return {
        ...el,
        x: Math.round(finalX),
        y: Math.round(finalY),
        width: Math.round(nextW),
        height: Math.round(nextH),
        rotation: Number(el.rotation) || 0,
        zIndex: idx,
        opacity: clamp(el.opacity ?? 1, 0, 1),
        hidden: nextHidden,
        content: { ...(el.content || {}) },
        styles,
        metadata: { ...(el.metadata || {}) },
      };
    });

  return {
    canvasSettings: {
      ...(canvasSettings || {}),
      width: destW,
      height: destH,
      backgroundColor: backgroundColor || canvasSettings?.backgroundColor || '#F7F5F0',
    },
    elements: derivedElements,
    scale,
    frameRect: rect,
  };
}

/**
 * Generates a fresh element list with unique IDs safe for saving as a NEW board
 * without touching or referencing the original board's element IDs or themes.
 */
export function cloneDerivedElementsForNewBoard(derivedElements = []) {
  return derivedElements.map((el, index) => ({
    id: `el-${Math.random().toString(36).slice(2, 10)}-${index}`,
    type: el.type,
    x: Math.round(el.x),
    y: Math.round(el.y),
    width: Math.max(1, Math.round(el.width)),
    height: Math.max(1, Math.round(el.height)),
    rotation: Number(el.rotation) || 0,
    zIndex: index,
    opacity: clamp(el.opacity ?? 1, 0, 1),
    locked: false,
    hidden: Boolean(el.hidden),
    assetId: el.type === 'image' ? el.assetId || null : null,
    themeId: null,
    content: {
      text: el.content?.text ?? '',
      caption: el.content?.caption ?? '',
      url: '',
      alt: el.content?.alt ?? '',
      fit: el.content?.fit || 'cover',
      shapeKind: el.content?.shapeKind ?? null,
      stickerKey: el.content?.stickerKey ?? null,
    },
    styles: { ...(el.styles || {}) },
    metadata: {
      label: el.metadata?.label || '',
      assetRemoved: Boolean(el.metadata?.assetRemoved),
      aiGenerated: Boolean(el.metadata?.aiGenerated),
    },
  }));
}

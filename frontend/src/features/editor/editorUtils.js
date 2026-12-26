import { SNAP_THRESHOLD_PX } from './editorConstants';

export function generateElementId(prefix = 'el') {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${rand}`;
}

export function normalizeZOrder(elements = []) {
  return [...elements]
    .sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0))
    .map((el, index) => ({ ...el, zIndex: index }));
}

export function cloneSnapshot(canvasSettings, elements) {
  return {
    canvasSettings: { ...canvasSettings },
    elements: elements.map((el) => ({
      ...el,
      content: { ...(el.content || {}) },
      styles: { ...(el.styles || {}) },
      metadata: { ...(el.metadata || {}) },
    })),
  };
}

function centerOffset(canvas, width, height, count = 0) {
  const stagger = (count % 6) * 24;
  return {
    x: Math.round(
      Math.max(24, Math.min((canvas.width - width) / 2 + stagger, canvas.width - width - 16))
    ),
    y: Math.round(
      Math.max(24, Math.min((canvas.height - height) / 2 + stagger, canvas.height - height - 16))
    ),
  };
}

export function createImageElementFromAsset(asset, canvas, existingCount = 0) {
  const natW = asset.dimensions?.width || 800;
  const natH = asset.dimensions?.height || 600;
  const ratio = natW / natH;
  const maxDim = Math.min(440, canvas.width * 0.45);
  const width = Math.round(ratio >= 1 ? maxDim : maxDim * ratio);
  const height = Math.round(ratio >= 1 ? maxDim / ratio : maxDim);
  const pos = centerOffset(canvas, width, height, existingCount);

  return {
    id: generateElementId('img'),
    type: 'image',
    x: pos.x,
    y: pos.y,
    width: Math.max(80, width),
    height: Math.max(60, height),
    rotation: 0,
    zIndex: existingCount,
    opacity: 1,
    locked: false,
    hidden: false,
    assetId: asset._id,
    themeId: null,
    content: {
      url: asset.previewUrl || asset.secureUrl,
      alt: asset.altText || asset.displayName || asset.originalName || '',
      fit: 'cover',
    },
    styles: {
      borderRadius: 16,
      borderWidth: 0,
      borderColor: '#FFFFFF',
      shadow: 'sm',
    },
    metadata: {
      label: asset.displayName || asset.originalName || 'Image',
      assetRemoved: false,
    },
    resolvedAsset: asset,
  };
}

export function createTextElementFromPreset(preset, canvas, existingCount = 0) {
  const pos = centerOffset(canvas, preset.width, preset.height, existingCount);
  return {
    id: generateElementId('txt'),
    type: 'text',
    x: pos.x,
    y: pos.y,
    width: preset.width,
    height: preset.height,
    rotation: 0,
    zIndex: existingCount,
    opacity: 1,
    locked: false,
    hidden: false,
    assetId: null,
    themeId: null,
    content: { text: preset.sample },
    styles: {
      fontFamily: 'Poppins',
      fontSize: 24,
      fontWeight: 600,
      color: '#1C1917',
      backgroundColor: 'transparent',
      textAlign: 'left',
      lineHeight: 1.35,
      letterSpacing: 0,
      padding: 8,
      borderRadius: 0,
      borderWidth: 0,
      borderColor: '#9A5B32',
      shadow: 'none',
      ...preset.styles,
    },
    metadata: { label: preset.label.replace(/^Add\s+/i, '') },
  };
}

export function createShapeElement(shapeSpec, canvas, existingCount = 0) {
  const pos = centerOffset(canvas, shapeSpec.width, shapeSpec.height, existingCount);
  const isLine = shapeSpec.kind === 'line';
  return {
    id: generateElementId('shp'),
    type: 'shape',
    x: pos.x,
    y: pos.y,
    width: shapeSpec.width,
    height: shapeSpec.height,
    rotation: 0,
    zIndex: existingCount,
    opacity: 1,
    locked: false,
    hidden: false,
    assetId: null,
    themeId: null,
    content: { shapeKind: shapeSpec.kind },
    styles: {
      backgroundColor: isLine ? '#9A5B32' : '#EFE6DC',
      borderColor: '#9A5B32',
      borderWidth: isLine ? 0 : 1,
      borderRadius: shapeSpec.radius,
      shadow: 'none',
    },
    metadata: { label: shapeSpec.label },
  };
}

export function createStickerElement(sticker, canvas, existingCount = 0) {
  const size = 96;
  const pos = centerOffset(canvas, size, size, existingCount);
  return {
    id: generateElementId('stk'),
    type: 'sticker',
    x: pos.x,
    y: pos.y,
    width: size,
    height: size,
    rotation: 0,
    zIndex: existingCount,
    opacity: 1,
    locked: false,
    hidden: false,
    assetId: null,
    themeId: null,
    content: { stickerKey: sticker.key },
    styles: {
      color: sticker.defaultColor || '#9A5B32',
      backgroundColor: 'transparent',
      borderRadius: 0,
      borderWidth: 0,
      shadow: 'none',
    },
    metadata: { label: sticker.label },
  };
}

/**
 * Computes snapped coordinates and active alignment guide lines relative to canvas
 * edges/center, optional grid, and other visible elements.
 */
export function computeSnapAndGuides({
  movingIds,
  targetX,
  targetY,
  width,
  height,
  canvas,
  elements,
  snapEnabled,
  gridSize = 20,
}) {
  if (!snapEnabled) {
    return { x: Math.round(targetX), y: Math.round(targetY), guides: [] };
  }

  let bestX = targetX;
  let bestY = targetY;
  let minDx = SNAP_THRESHOLD_PX + 1;
  let minDy = SNAP_THRESHOLD_PX + 1;
  let guideX = null;
  let guideY = null;

  const movingXTargets = [
    { offset: 0, value: targetX },
    { offset: width / 2, value: targetX + width / 2 },
    { offset: width, value: targetX + width },
  ];
  const movingYTargets = [
    { offset: 0, value: targetY },
    { offset: height / 2, value: targetY + height / 2 },
    { offset: height, value: targetY + height },
  ];

  const refXs = [0, canvas.width / 2, canvas.width];
  const refYs = [0, canvas.height / 2, canvas.height];

  const movingSet = new Set(movingIds);
  for (const el of elements) {
    if (movingSet.has(el.id) || el.hidden) continue;
    refXs.push(el.x, el.x + el.width / 2, el.x + el.width);
    refYs.push(el.y, el.y + el.height / 2, el.y + el.height);
  }

  for (const refX of refXs) {
    for (const m of movingXTargets) {
      const diff = Math.abs(m.value - refX);
      if (diff <= SNAP_THRESHOLD_PX && diff < minDx) {
        minDx = diff;
        bestX = refX - m.offset;
        guideX = refX;
      }
    }
  }

  for (const refY of refYs) {
    for (const m of movingYTargets) {
      const diff = Math.abs(m.value - refY);
      if (diff <= SNAP_THRESHOLD_PX && diff < minDy) {
        minDy = diff;
        bestY = refY - m.offset;
        guideY = refY;
      }
    }
  }

  if (guideX === null && gridSize > 1) {
    bestX = Math.round(bestX / gridSize) * gridSize;
  }
  if (guideY === null && gridSize > 1) {
    bestY = Math.round(bestY / gridSize) * gridSize;
  }

  const guides = [];
  if (guideX !== null) guides.push({ orientation: 'vertical', position: guideX });
  if (guideY !== null) guides.push({ orientation: 'horizontal', position: guideY });

  return { x: Math.round(bestX), y: Math.round(bestY), guides };
}

export function buildSavePayload(canvasSettings, designSettings, elements) {
  return {
    canvasSettings: {
      width: Math.round(Number(canvasSettings.width) || 1600),
      height: Math.round(Number(canvasSettings.height) || 1200),
      backgroundColor: canvasSettings.backgroundColor || '#F7F5F0',
      backgroundType: canvasSettings.backgroundType === 'image' ? 'image' : 'color',
      backgroundImageAssetId:
        canvasSettings.backgroundType === 'image'
          ? canvasSettings.backgroundImageAssetId || null
          : null,
      backgroundOpacity:
        canvasSettings.backgroundOpacity === undefined
          ? 1
          : Number(canvasSettings.backgroundOpacity),
      showGrid: Boolean(canvasSettings.showGrid),
      snapToGrid: Boolean(canvasSettings.snapToGrid),
      gridSize: Math.round(Number(canvasSettings.gridSize) || 20),
    },
    designSettings: designSettings || {},
    elements: normalizeZOrder(elements).map((el) => {
      const content = {
        text: el.content?.text ?? '',
        caption: el.content?.caption ?? '',
        url: el.type === 'image' ? '' : (el.content?.url ?? ''),
        alt: el.content?.alt ?? '',
        fit: el.content?.fit || 'cover',
        shapeKind: el.content?.shapeKind ?? null,
        stickerKey: el.content?.stickerKey ?? null,
      };
      const styles = { ...(el.styles || {}) };
      if (styles.borderWidth !== undefined)
        styles.borderWidth = Math.max(0, Math.min(24, Number(styles.borderWidth) || 0));
      if (styles.borderRadius !== undefined)
        styles.borderRadius = Math.max(0, Math.min(500, Number(styles.borderRadius) || 0));
      if (styles.fontSize !== undefined)
        styles.fontSize = Math.max(8, Math.min(240, Number(styles.fontSize) || 16));
      if (styles.fontWeight !== undefined) {
        const w = Number(styles.fontWeight);
        styles.fontWeight = [400, 600, 800].includes(w) ? w : 600;
      }
      if (styles.lineHeight !== undefined)
        styles.lineHeight = Math.max(0.8, Math.min(3, Number(styles.lineHeight) || 1.4));
      if (styles.letterSpacing !== undefined)
        styles.letterSpacing = Math.max(-10, Math.min(40, Number(styles.letterSpacing) || 0));
      if (styles.padding !== undefined)
        styles.padding = Math.max(0, Math.min(120, Number(styles.padding) || 0));

      return {
        id: el.id,
        type: el.type,
        x: Math.round(el.x),
        y: Math.round(el.y),
        width: Math.max(1, Math.round(el.width)),
        height: Math.max(1, Math.round(el.height)),
        rotation: Math.max(-360, Math.min(360, Number(el.rotation) || 0)),
        zIndex: el.zIndex,
        opacity: Math.max(0, Math.min(1, el.opacity ?? 1)),
        locked: Boolean(el.locked),
        hidden: Boolean(el.hidden),
        content,
        assetId: el.type === 'image' ? el.assetId || null : null,
        themeId: el.themeId || null,
        styles,
        metadata: {
          label: el.metadata?.label || '',
          assetRemoved: Boolean(el.metadata?.assetRemoved),
          aiGenerated: Boolean(el.metadata?.aiGenerated),
        },
      };
    }),
  };
}

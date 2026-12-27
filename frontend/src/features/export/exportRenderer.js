import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { STICKER_ICON_MAP } from '@/features/editor/editorConstants';
import { stripHtmlToPlainText } from '@/features/editor/richTextUtils';
import { DEFAULT_JPG_QUALITY, SUPPORTED_EXPORT_ELEMENT_TYPES } from './exportConstants';
import { computeFitFillRect, validateExportDimensions } from './exportPresets';

const SHADOW_SPEC = {
  none: null,
  sm: { blur: 10, offsetY: 2, color: 'rgba(28, 25, 23, 0.08)' },
  md: { blur: 24, offsetY: 8, color: 'rgba(28, 25, 23, 0.12)' },
  lg: { blur: 40, offsetY: 16, color: 'rgba(28, 25, 23, 0.18)' },
};

/**
 * Validates structured board document before export. Never mutates inputs.
 */
export function validateDocumentForExport({ canvasSettings, elements = [], width, height }) {
  const dimError = validateExportDimensions(width, height);
  if (dimError) return { valid: false, error: dimError, unsupportedElements: [] };
  if (!canvasSettings || !canvasSettings.width || !canvasSettings.height) {
    return {
      valid: false,
      error: 'Canvas settings are missing or invalid.',
      unsupportedElements: [],
    };
  }
  const unsupported = elements.filter(
    (el) => !el.hidden && !SUPPORTED_EXPORT_ELEMENT_TYPES.includes(el.type)
  );
  if (unsupported.length > 0) {
    return {
      valid: false,
      error: `Unsupported element type(s): ${unsupported.map((e) => e.type).join(', ')}.`,
      unsupportedElements: unsupported,
    };
  }
  return { valid: true, error: null, unsupportedElements: [] };
}

/**
 * Waits safely for browser fonts so exported text matches the live editor typography.
 */
export async function waitForExportFonts() {
  if (typeof document === 'undefined' || !document.fonts?.ready) return;
  try {
    await Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 4000))]);
  } catch {
    // Graceful fallback if font API is restricted
  }
}

function buildRoundedRectPath(ctx, x, y, w, h, radius) {
  const r = Math.max(0, Math.min(Number(radius) || 0, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawImageWithObjectFit(ctx, img, x, y, w, h, fit = 'cover') {
  const iw = img.naturalWidth || img.width || 1;
  const ih = img.naturalHeight || img.height || 1;

  if (fit === 'fill') {
    ctx.drawImage(img, x, y, w, h);
    return;
  }

  const imgRatio = iw / ih;
  const boxRatio = w / h;

  if (fit === 'contain') {
    let dw = w;
    let dh = h;
    if (imgRatio > boxRatio) dh = w / imgRatio;
    else dw = h * imgRatio;
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    return;
  }

  // Default: cover crop
  let sx = 0;
  let sy = 0;
  let sw = iw;
  let sh = ih;
  if (imgRatio > boxRatio) {
    sw = ih * boxRatio;
    sx = (iw - sw) / 2;
  } else {
    sh = iw / boxRatio;
    sy = (ih - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function measureTrackedText(ctx, text, letterSpacing) {
  const value = String(text || '');
  return ctx.measureText(value).width + (value.length - 1) * letterSpacing;
}

function wrapTextLines(ctx, text, maxWidth, letterSpacing = 0) {
  const paragraphs = String(text || '').split('\n');
  const lines = [];
  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push('');
      continue;
    }
    const words = para.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (measureTrackedText(ctx, candidate, letterSpacing) > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function drawTextElement(ctx, element) {
  const styles = element.styles || {};
  const content = element.content || {};
  const padding = Number(styles.padding ?? 8);
  const fontSize = Number(styles.fontSize || 24);
  const fontWeight = Number(styles.fontWeight || 600);
  const fontFamily = styles.fontFamily || 'Poppins, sans-serif';
  const lineHeightPx = fontSize * Number(styles.lineHeight || 1.35);
  const textAlign = styles.textAlign || 'left';
  const letterSpacing = Number(styles.letterSpacing || 0);
  const maxWidth = Math.max(10, element.width - padding * 2);

  ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
  ctx.fillStyle = styles.color || '#1C1917';
  ctx.textBaseline = 'top';
  ctx.textAlign = textAlign;

  const lines = wrapTextLines(ctx, stripHtmlToPlainText(content.text || ''), maxWidth, letterSpacing);
  const anchorX =
    textAlign === 'center'
      ? element.width / 2
      : textAlign === 'right'
        ? element.width - padding
        : padding;

  lines.forEach((line, idx) => {
    const y = padding + idx * lineHeightPx;
    if (y > element.height) return;
    if (!letterSpacing) {
      ctx.fillText(line, anchorX, y);
      return;
    }
    const textWidth = measureTrackedText(ctx, line, letterSpacing);
    let x =
      textAlign === 'center'
        ? anchorX - textWidth / 2
        : textAlign === 'right'
          ? anchorX - textWidth
          : anchorX;
    for (const character of line) {
      ctx.fillText(character, x, y);
      x += ctx.measureText(character).width + letterSpacing;
    }
  });
}

async function renderStickerToImage(stickerKey, color) {
  const Icon = STICKER_ICON_MAP[stickerKey] || STICKER_ICON_MAP.sparkles;
  const svgMarkup = renderToStaticMarkup(
    createElement(Icon, {
      xmlns: 'http://www.w3.org/2000/svg',
      width: 256,
      height: 256,
      stroke: color || '#9A5B32',
      strokeWidth: 1.75,
      fill: 'none',
    })
  );
  const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Sticker SVG render failed.'));
    img.src = svgDataUrl;
  });
}

/**
 * Renders the full structured VisionCraft document directly onto an HTML5 Canvas.
 * Never includes selection handles, alignment guides, grids, toolbars, or editor chrome.
 */
export async function renderBoardToCanvas(options) {
  const canvas = document.createElement('canvas');
  try {
    return await renderBoardToCanvasInternal(canvas, options);
  } catch (error) {
    canvas.width = 0;
    canvas.height = 0;
    throw error;
  }
}

async function renderBoardToCanvasInternal(
  canvas,
  {
    canvasSettings,
    elements = [],
    loadedImages = new Map(),
    outputWidth,
    outputHeight,
    fitMode = 'fit',
    offsetX = 0,
    offsetY = 0,
    backgroundColor,
    transparent = false,
    format = 'png',
  }
) {
  canvas.width = Math.round(outputWidth);
  canvas.height = Math.round(outputHeight);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize canvas rendering context.');
  }

  const effectiveBg = backgroundColor || canvasSettings?.backgroundColor || '#F7F5F0';

  // Frame background (opaque always required for JPG)
  if (!(format === 'png' && transparent)) {
    ctx.fillStyle = effectiveBg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  const rect = computeFitFillRect({
    srcWidth: canvasSettings.width,
    srcHeight: canvasSettings.height,
    destWidth: canvas.width,
    destHeight: canvas.height,
    fitMode,
    offsetX,
    offsetY,
  });

  ctx.save();
  ctx.beginPath();
  ctx.rect(rect.x, rect.y, rect.width, rect.height);
  ctx.clip();
  ctx.translate(rect.x, rect.y);
  ctx.scale(rect.scale, rect.scale);

  // Original board canvas background
  if (!(format === 'png' && transparent)) {
    ctx.fillStyle = canvasSettings.backgroundColor || '#F7F5F0';
    ctx.fillRect(0, 0, canvasSettings.width, canvasSettings.height);
  }

  if (canvasSettings.backgroundType === 'image' && canvasSettings.backgroundImageUrl) {
    const bgImg = loadedImages.get(canvasSettings.backgroundImageUrl);
    if (bgImg) {
      ctx.save();
      ctx.globalAlpha = canvasSettings.backgroundOpacity ?? 1;
      drawImageWithObjectFit(
        ctx,
        bgImg,
        0,
        0,
        canvasSettings.width,
        canvasSettings.height,
        'cover'
      );
      ctx.restore();
    }
  }

  // Render visible elements strictly in zIndex order
  const sorted = [...elements]
    .filter((el) => !el.hidden)
    .sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0));

  for (const el of sorted) {
    const styles = el.styles || {};
    const content = el.content || {};
    const isCircle = el.type === 'shape' && content.shapeKind === 'circle';
    const radius = isCircle ? Math.min(el.width, el.height) / 2 : Number(styles.borderRadius ?? 0);
    const shadow = SHADOW_SPEC[styles.shadow || 'none'];

    ctx.save();
    ctx.globalAlpha = el.opacity ?? 1;
    ctx.translate(el.x + el.width / 2, el.y + el.height / 2);
    if (el.rotation) ctx.rotate((Number(el.rotation) * Math.PI) / 180);
    ctx.translate(-el.width / 2, -el.height / 2);

    if (shadow) {
      ctx.save();
      ctx.shadowColor = shadow.color;
      ctx.shadowBlur = shadow.blur;
      ctx.shadowOffsetY = shadow.offsetY;
      buildRoundedRectPath(ctx, 0, 0, el.width, el.height, radius);
      ctx.fillStyle =
        styles.backgroundColor && styles.backgroundColor !== 'transparent'
          ? styles.backgroundColor
          : '#FFFFFF';
      ctx.fill();
      ctx.restore();
    }

    buildRoundedRectPath(ctx, 0, 0, el.width, el.height, radius);
    ctx.save();
    ctx.clip();

    if (el.type !== 'image' && styles.backgroundColor && styles.backgroundColor !== 'transparent') {
      ctx.fillStyle = styles.backgroundColor;
      ctx.fillRect(0, 0, el.width, el.height);
    }

    if (el.type === 'image') {
      const img = content.url ? loadedImages.get(content.url) : null;
      if (img) {
        drawImageWithObjectFit(ctx, img, 0, 0, el.width, el.height, content.fit || 'cover');
      } else {
        ctx.fillStyle = '#EFEAE2';
        ctx.fillRect(0, 0, el.width, el.height);
      }
    } else if (el.type === 'text') {
      drawTextElement(ctx, el);
    } else if (el.type === 'sticker') {
      try {
        const stickerImg = await renderStickerToImage(content.stickerKey, styles.color);
        const pad = Math.min(el.width, el.height) * 0.06;
        ctx.drawImage(stickerImg, pad, pad, el.width - pad * 2, el.height - pad * 2);
      } catch {
        // Skip sticker if SVG serialization fails unexpectedly
      }
    }

    ctx.restore();

    // Border drawn cleanly outside inner clip
    const borderWidth = Number(styles.borderWidth || 0);
    if (borderWidth > 0) {
      buildRoundedRectPath(
        ctx,
        borderWidth / 2,
        borderWidth / 2,
        el.width - borderWidth,
        el.height - borderWidth,
        radius
      );
      ctx.lineWidth = borderWidth;
      ctx.strokeStyle = styles.borderColor || '#9A5B32';
      ctx.stroke();
    }

    ctx.restore();
  }

  ctx.restore();
  return canvas;
}

/**
 * Encodes canvas to Blob and explicitly releases browser GPU/heap backing store.
 */
export async function encodeCanvasToBlob(canvas, format = 'png', quality = DEFAULT_JPG_QUALITY) {
  const mime = format === 'jpg' ? 'image/jpeg' : 'image/png';
  const clampedQuality = Math.max(0.1, Math.min(1, Number(quality) || DEFAULT_JPG_QUALITY));

  try {
    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) resolve(result);
          else reject(new Error('Failed to encode exported image.'));
        },
        mime,
        format === 'jpg' ? clampedQuality : undefined
      );
    });
    return blob;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

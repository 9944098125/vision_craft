import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { STICKER_ICON_MAP } from '@/features/editor/editorConstants';
import { isRichTextHtml, sanitizeRichTextHtml } from '@/features/editor/richTextUtils';
import { imageToDataUrl, isSafeExportImageUrl } from './exportAssetResolver';
import { MAX_EMBEDDED_HTML_BYTES } from './exportConstants';

const SHADOW_CSS = {
  none: 'none',
  sm: '0 2px 10px rgba(28, 25, 23, 0.08)',
  md: '0 8px 24px rgba(28, 25, 23, 0.12)',
  lg: '0 16px 40px rgba(28, 25, 23, 0.18)',
};

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeColor(color, fallback = 'transparent') {
  const str = String(color || '').trim();
  if (/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(str)) return str;
  if (/^rgba?\(\s*[\d.\s,%]+\)$/i.test(str)) return str;
  if (str.toLowerCase() === 'transparent') return 'transparent';
  return fallback;
}

function sanitizeFontFamily(fontFamily) {
  const clean = String(fontFamily || 'Poppins, sans-serif')
    .replace(/[^a-zA-Z0-9,\s\-_]/g, '')
    .trim();
  return clean || 'Poppins, sans-serif';
}

function sanitizeObjectFit(fit) {
  return fit === 'contain' || fit === 'fill' ? fit : 'cover';
}

function sanitizeTextAlign(align) {
  return align === 'center' || align === 'right' ? align : 'left';
}

function pct(val, total) {
  return `${((Number(val) || 0) / Math.max(1, Number(total) || 1)) * 100}%`;
}

function escapeCssString(value) {
  return String(value)
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/[\n\r\f]/g, (character) => `\\${character.codePointAt(0).toString(16)} `);
}

/**
 * Generates a lightweight, self-contained, responsive HTML5 vision board export.
 * Contains ZERO JavaScript, ZERO auth tokens, ZERO secrets, and strict CSP headers.
 */
export function generateStandaloneHtml({
  boardTitle = 'Vision Board',
  canvasSettings,
  elements = [],
  loadedImages = new Map(),
  assetMode = 'embedded',
  backgroundColor,
}) {
  const cw = Math.max(1, Math.round(canvasSettings?.width || 1600));
  const ch = Math.max(1, Math.round(canvasSettings?.height || 1200));
  const pageBg = sanitizeColor(backgroundColor || canvasSettings?.backgroundColor, '#F7F5F0');
  const boardBg = sanitizeColor(canvasSettings?.backgroundColor, '#F7F5F0');
  const safeTitle = escapeHtml(boardTitle);

  let embeddedBytes = 0;
  let exceededSizeLimit = false;
  let usesRemoteAssets = false;
  let omittedAssetsCount = 0;
  let sizeOmittedAssetsCount = 0;

  const resolveSrc = (url) => {
    if (!url || !isSafeExportImageUrl(url)) {
      omittedAssetsCount += 1;
      return '';
    }
    if (assetMode === 'embedded') {
      if (url.startsWith('data:image/')) {
        if (embeddedBytes + url.length <= MAX_EMBEDDED_HTML_BYTES) {
          embeddedBytes += url.length;
          return url;
        }
        exceededSizeLimit = true;
        omittedAssetsCount += 1;
        sizeOmittedAssetsCount += 1;
        return '';
      }
      const img = loadedImages.get(url);
      if (img) {
        try {
          const dataUrl = imageToDataUrl(img, 'image/jpeg', 0.86);
          if (embeddedBytes + dataUrl.length > MAX_EMBEDDED_HTML_BYTES) {
            exceededSizeLimit = true;
            usesRemoteAssets = true;
            return url;
          }
          embeddedBytes += dataUrl.length;
          return dataUrl;
        } catch {
          usesRemoteAssets = true;
          return url;
        }
      }
      usesRemoteAssets = true;
      return url;
    }
    usesRemoteAssets = true;
    return url;
  };

  let bgImageCss = '';
  if (canvasSettings?.backgroundType === 'image' && canvasSettings?.backgroundImageUrl) {
    const resolvedBg = resolveSrc(canvasSettings.backgroundImageUrl);
    if (resolvedBg) {
      const opacity = Math.max(0, Math.min(1, Number(canvasSettings.backgroundOpacity ?? 1)));
      const cssUrl = escapeHtml(escapeCssString(resolvedBg));
      bgImageCss = `<div class="vc-bg-img" style="opacity:${opacity};background-image:url(&quot;${cssUrl}&quot;);"></div>`;
    }
  }

  const sorted = [...elements]
    .filter((el) => !el.hidden)
    .sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0));

  const elementMarkup = sorted
    .map((el) => {
      const styles = el.styles || {};
      const content = el.content || {};
      const isCircle = el.type === 'shape' && content.shapeKind === 'circle';
      const borderRadius = isCircle
        ? '9999px'
        : `${Math.max(0, Number(styles.borderRadius ?? 0))}px`;
      const borderWidth = Math.max(0, Number(styles.borderWidth || 0));
      const borderColor = sanitizeColor(styles.borderColor, '#9A5B32');
      const shadow = SHADOW_CSS[styles.shadow || 'none'] || 'none';
      const bg =
        el.type === 'image' ? 'transparent' : sanitizeColor(styles.backgroundColor, 'transparent');
      const opacity = Math.max(0, Math.min(1, Number(el.opacity ?? 1)));
      const rotation = Number(el.rotation || 0);
      const zIndex = Math.round(Number(el.zIndex ?? 0));

      const outerStyle = [
        `left:${pct(el.x, cw)}`,
        `top:${pct(el.y, ch)}`,
        `width:${pct(el.width, cw)}`,
        `height:${pct(el.height, ch)}`,
        `transform:rotate(${rotation}deg)`,
        `opacity:${opacity}`,
        `z-index:${zIndex}`,
        `border-radius:${borderRadius}`,
        `background-color:${bg}`,
        `box-shadow:${shadow}`,
        borderWidth > 0 ? `border:${borderWidth}px solid ${borderColor}` : 'border:none',
      ].join(';');

      if (el.type === 'image') {
        const src = resolveSrc(content.url);
        const alt = escapeHtml(content.alt || el.metadata?.label || 'Vision board image');
        const fit = sanitizeObjectFit(content.fit);
        if (!src) {
          return `<div class="vc-el vc-el-placeholder" style="${outerStyle}"><span>Image unavailable</span></div>`;
        }
        return `<div class="vc-el vc-el-img" style="${outerStyle}"><img src="${escapeHtml(src)}" alt="${alt}" style="object-fit:${fit}" loading="lazy" /></div>`;
      }

      if (el.type === 'text') {
        const fontFamily = sanitizeFontFamily(styles.fontFamily);
        const fontCqw = ((Number(styles.fontSize || 24) / cw) * 100).toFixed(3);
        const fontWeight = Math.min(900, Math.max(100, Number(styles.fontWeight || 600)));
        const color = sanitizeColor(styles.color, '#1C1917');
        const align = sanitizeTextAlign(styles.textAlign);
        const lineHeight = Math.max(0.8, Math.min(3, Number(styles.lineHeight || 1.35)));
        const padCqw = ((Number(styles.padding ?? 8) / cw) * 100).toFixed(3);
        const letterSpacingCqw = ((Number(styles.letterSpacing || 0) / cw) * 100).toFixed(3);
        const textStyle = `font-family:${fontFamily};font-size:${fontCqw}cqw;font-weight:${fontWeight};color:${color};text-align:${align};line-height:${lineHeight};letter-spacing:${letterSpacingCqw}cqw;padding:${padCqw}cqw;`;
        const rawText = content.text || '';
        const renderedText = isRichTextHtml(rawText)
          ? sanitizeRichTextHtml(rawText)
          : escapeHtml(rawText);
        return `<div class="vc-el vc-el-text" style="${outerStyle}"><div class="vc-text-inner vc-rich-text" style="${textStyle}">${renderedText}</div></div>`;
      }

      if (el.type === 'shape') {
        return `<div class="vc-el" style="${outerStyle}"></div>`;
      }

      if (el.type === 'sticker') {
        const Icon = STICKER_ICON_MAP[content.stickerKey] || STICKER_ICON_MAP.sparkles;
        const stickerColor = sanitizeColor(styles.color, '#9A5B32');
        const svg = renderToStaticMarkup(
          createElement(Icon, {
            stroke: stickerColor,
            strokeWidth: 1.75,
            fill: 'none',
            style: { width: '88%', height: '88%' },
            'aria-hidden': 'true',
          })
        );
        return `<div class="vc-el vc-el-sticker" style="${outerStyle}">${svg}</div>`;
      }

      return '';
    })
    .join('\n      ');

  const cspImgSrc = usesRemoteAssets ? 'data: https:' : 'data:';
  const cspFontSrc = usesRemoteAssets ? 'https://fonts.gstatic.com' : "'none'";
  const cspStyleSrc = usesRemoteAssets
    ? "'unsafe-inline' https://fonts.googleapis.com"
    : "'unsafe-inline'";
  const fontLink = usesRemoteAssets
    ? `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;600;800&display=swap" />`
    : '';

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${cspImgSrc}; style-src ${cspStyleSrc}; font-src ${cspFontSrc};" />
  <title>${safeTitle} — VisionCraft</title>
  ${fontLink}
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      background: ${pageBg};
      color: #1c1917;
      font-family: Poppins, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      padding: 24px;
    }
    .vc-frame {
      width: 100%;
      max-width: ${cw}px;
      border-radius: 16px;
      overflow: hidden;
      box-shadow: 0 20px 50px rgba(28, 25, 23, 0.12);
    }
    .vc-canvas {
      position: relative;
      width: 100%;
      aspect-ratio: ${cw} / ${ch};
      background: ${boardBg};
      overflow: hidden;
      container-type: inline-size;
    }
    .vc-bg-img {
      position: absolute;
      inset: 0;
      background-size: cover;
      background-position: center;
    }
    .vc-el {
      position: absolute;
      transform-origin: center center;
      overflow: hidden;
    }
    .vc-el-img img {
      width: 100%;
      height: 100%;
      display: block;
      transition: transform 0.25s ease;
    }
    .vc-el-img:hover img {
      transform: scale(1.02);
    }
    .vc-el-text {
      display: flex;
      align-items: flex-start;
    }
    .vc-text-inner {
      width: 100%;
      height: 100%;
      white-space: pre-wrap;
      word-break: break-word;
    }
    .vc-rich-text p { margin: 0 0 0.25em; }
    .vc-rich-text p:last-child { margin-bottom: 0; }
    .vc-rich-text ul { list-style: disc; padding-left: 1.35em; margin: 0.2em 0; }
    .vc-rich-text ol { list-style: decimal; padding-left: 1.35em; margin: 0.2em 0; }
    .vc-rich-text blockquote { border-left: 3px solid #9a5b32; padding-left: 0.7em; margin: 0.3em 0; }
    .vc-rich-text h1 { font-size: 1.5em; font-weight: 800; margin: 0.15em 0; }
    .vc-rich-text h2 { font-size: 1.25em; font-weight: 800; margin: 0.15em 0; }
    .vc-rich-text h3 { font-size: 1.1em; font-weight: 700; margin: 0.15em 0; }
    .vc-rich-text .ql-align-center { text-align: center; }
    .vc-rich-text .ql-align-right { text-align: right; }
    .vc-rich-text .ql-align-justify { text-align: justify; }
    .vc-el-sticker {
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .vc-el-placeholder {
      display: flex;
      align-items: center;
      justify-content: center;
      background: #efeae2;
      color: #78716c;
      font-size: 12px;
      font-weight: 600;
    }
    .vc-footer {
      margin-top: 14px;
      font-size: 12px;
      color: #78716c;
      text-align: center;
    }
  </style>
</head>
<body>
  <main class="vc-frame" aria-label="${safeTitle}">
    <div class="vc-canvas">
      ${bgImageCss}
      ${elementMarkup}
    </div>
  </main>
  <footer class="vc-footer">${safeTitle} &middot; Exported from VisionCraft</footer>
</body>
</html>`;

  const byteSize = new Blob([html], { type: 'text/html;charset=utf-8' }).size;

  return {
    html,
    byteSize,
    embeddedBytes,
    usesRemoteAssets,
    exceededSizeLimit,
    omittedAssetsCount,
    sizeOmittedAssetsCount,
  };
}

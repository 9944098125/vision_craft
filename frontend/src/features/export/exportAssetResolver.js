const SAFE_IMAGE_DATA_PREFIXES = [
  'data:image/png;base64,',
  'data:image/jpeg;base64,',
  'data:image/jpg;base64,',
  'data:image/webp;base64,',
  'data:image/avif;base64,',
  'data:image/gif;base64,',
];

/**
 * Validates that an image URL uses an allowlisted safe scheme before loading or embedding.
 * Rejects javascript:, arbitrary data:text/html, or untrusted SVG data URIs.
 */
export function isSafeExportImageUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('data:')) {
    return SAFE_IMAGE_DATA_PREFIXES.some((prefix) => trimmed.toLowerCase().startsWith(prefix));
  }
  try {
    const parsed = new URL(trimmed, window.location.origin);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Loads an image with CORS anonymous mode set BEFORE assigning src so the canvas never taints.
 */
export function loadCorsImage(url, timeoutMs = 15000, signal) {
  return new Promise((resolve, reject) => {
    if (!isSafeExportImageUrl(url)) {
      reject(new Error('Unsupported or unsafe image URL scheme.'));
      return;
    }

    const img = new Image();
    let settled = false;
    const cleanup = (cancelLoad = false) => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', handleAbort);
      img.onload = null;
      img.onerror = null;
      if (cancelLoad && img.src) img.src = '';
    };
    const finish = (callback, value) => {
      if (settled) return;
      settled = true;
      cleanup(callback === reject);
      callback(value);
    };
    const handleAbort = () => finish(reject, new DOMException('Export cancelled', 'AbortError'));
    const timer = setTimeout(() => {
      finish(reject, new Error('Image timed out while loading for export.'));
    }, timeoutMs);

    if (signal?.aborted) {
      handleAbort();
      return;
    }
    signal?.addEventListener('abort', handleAbort, { once: true });

    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => {
      finish(resolve, img);
    };
    img.onerror = () => {
      finish(reject, new Error('Image could not be loaded (network error or CORS blocked).'));
    };
    img.src = url;
  });
}

/**
 * Resolves all unique visible image URLs (background + image elements) for raster export.
 * Tracks any failed or unavailable images explicitly so callers never silently omit broken media.
 */
export async function resolveExportImages({
  canvasSettings,
  elements = [],
  allowMissingAssets = false,
  signal,
}) {
  const urls = new Map();
  const issues = [];

  const registerUrl = (label, url) => {
    if (!url) {
      issues.push({ label, reason: 'Missing image asset URL' });
      return;
    }
    if (!isSafeExportImageUrl(url)) {
      issues.push({ label, reason: 'Unsupported image URL scheme' });
      return;
    }
    if (!urls.has(url)) urls.set(url, label);
  };

  if (canvasSettings?.backgroundType === 'image' && canvasSettings?.backgroundImageUrl) {
    registerUrl('Board background image', canvasSettings.backgroundImageUrl);
  }

  for (const el of elements) {
    if (el.hidden || el.type !== 'image') continue;
    if (el.metadata?.assetRemoved) {
      issues.push({
        label: el.metadata?.label || 'Image element',
        reason: 'Media asset was removed',
      });
      continue;
    }
    registerUrl(el.content?.alt || el.metadata?.label || 'Image element', el.content?.url);
  }

  const loadedImages = new Map();
  for (const [url, label] of urls.entries()) {
    if (signal?.aborted) {
      throw new DOMException('Export cancelled', 'AbortError');
    }
    try {
      const img = await loadCorsImage(url, 15000, signal);
      loadedImages.set(url, img);
    } catch (err) {
      if (err?.name === 'AbortError') throw err;
      issues.push({
        label,
        url,
        reason: err?.message || 'Blocked by CORS or unavailable.',
      });
    }
  }

  if (issues.length > 0 && !allowMissingAssets) {
    return { loadedImages, issues, blocked: true };
  }

  return { loadedImages, issues, blocked: false };
}

/**
 * Converts a loaded image element to a safe data URL for standalone offline HTML export.
 */
export function imageToDataUrl(img, mimeType = 'image/jpeg', quality = 0.88) {
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth || img.width || 1;
  canvas.height = img.naturalHeight || img.height || 1;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');
  ctx.drawImage(img, 0, 0);
  const dataUrl = canvas.toDataURL(mimeType, quality);
  canvas.width = 0;
  canvas.height = 0;
  return dataUrl;
}

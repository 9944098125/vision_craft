import crypto from 'node:crypto';
import path from 'node:path';

/**
 * Inspects file magic bytes directly (never trusting filename extensions or browser MIME headers)
 * to identify allowed raster image formats and block disguised SVG/HTML/executable payloads.
 */
export function detectImageSignature(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }

  // Reject SVG / HTML / XML text payloads disguised as images
  const headText = buffer.subarray(0, 256).toString('utf8').trimStart().toLowerCase();
  if (
    headText.startsWith('<!doctype') ||
    headText.startsWith('<html') ||
    headText.startsWith('<svg') ||
    headText.startsWith('<?xml') ||
    headText.startsWith('<script')
  ) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { format: 'jpg', mimeType: 'image/jpeg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { format: 'png', mimeType: 'image/png' };
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { format: 'webp', mimeType: 'image/webp' };
  }

  // AVIF: ....ftyp(avif|avis|mif1|msf1)
  if (buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buffer.subarray(8, 12).toString('ascii').toLowerCase();
    if (['avif', 'avis', 'mif1', 'msf1'].includes(brand)) {
      return { format: 'avif', mimeType: 'image/avif' };
    }
  }

  return null;
}

/**
 * Strips path traversal segments and unsafe characters from user-supplied filenames.
 */
export function sanitizeOriginalFilename(rawName = 'image') {
  const normalized = String(rawName || 'image').replace(/\\/g, '/');
  const base = path.basename(normalized);
  const withoutControl = Array.from(base)
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code >= 32 && code !== 127;
    })
    .join('');
  const cleaned = withoutControl
    .replace(/[<>:"/\\|?*]+/g, '-')
    .replace(/\.{2,}/g, '.')
    .replace(/\s+/g, ' ')
    .trim();
  const safe = cleaned || 'image';
  return safe.slice(0, 180);
}

/**
 * Produces a friendly default display name without extension.
 */
export function deriveDisplayName(sanitizedName) {
  const ext = path.extname(sanitizedName);
  const stem = ext ? sanitizedName.slice(0, -ext.length) : sanitizedName;
  return stem.replace(/[_-]+/g, ' ').trim().slice(0, 120) || 'Untitled image';
}

export function computeBufferHash(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

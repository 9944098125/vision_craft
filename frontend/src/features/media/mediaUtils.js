export const ALLOWED_UPLOAD_MIME_TYPES = Object.freeze([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
]);

export const MAX_UPLOAD_SIZE_MB = 10;
export const MAX_UPLOAD_SIZE_BYTES = MAX_UPLOAD_SIZE_MB * 1024 * 1024;
export const MAX_UPLOAD_FILES = 10;

export function formatBytes(bytes = 0) {
  const num = Number(bytes) || 0;
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

export function validateUploadFile(file) {
  if (!ALLOWED_UPLOAD_MIME_TYPES.includes(file.type)) {
    return 'Unsupported format. Allowed: JPEG, PNG, WebP, AVIF.';
  }
  if (file.size <= 0) {
    return 'File appears to be empty.';
  }
  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    return `Exceeds ${MAX_UPLOAD_SIZE_MB} MB limit (${formatBytes(file.size)}).`;
  }
  return null;
}

export function getAssetLabel(asset) {
  return asset?.displayName || asset?.originalName || 'Untitled image';
}

export const EXPORT_FORMATS = Object.freeze([
  {
    id: 'png',
    label: 'PNG',
    ext: 'png',
    mime: 'image/png',
    description: 'Crisp lossless image with optional transparency',
  },
  {
    id: 'jpg',
    label: 'JPG',
    ext: 'jpg',
    mime: 'image/jpeg',
    description: 'Smaller compressed photo format',
  },
  {
    id: 'html',
    label: 'HTML',
    ext: 'html',
    mime: 'text/html',
    description: 'Standalone responsive web file',
  },
]);

export const FIT_MODES = Object.freeze([
  { id: 'fit', label: 'Fit', description: 'Preserve full board with background padding' },
  { id: 'fill', label: 'Fill', description: 'Fill entire frame (may crop edges)' },
]);

export const HTML_ASSET_MODES = Object.freeze([
  { id: 'embedded', label: 'Embedded (Offline)', description: 'Images stored inside HTML file' },
  { id: 'remote', label: 'Remote URLs', description: 'Smaller file; requires internet connection' },
]);

export const MIN_EXPORT_DIMENSION = 100;
export const MAX_EXPORT_DIMENSION = 4096;
export const MAX_EXPORT_PIXELS = 12_000_000;
export const DEFAULT_JPG_QUALITY = 0.92;
export const MAX_EMBEDDED_HTML_BYTES = 12 * 1024 * 1024;
export const SUPPORTED_EXPORT_ELEMENT_TYPES = Object.freeze(['image', 'text', 'shape', 'sticker']);

export const EXPORT_STAGES = Object.freeze({
  PREPARING: 'Preparing board...',
  RESOLVING_IMAGES: 'Resolving images...',
  LOADING_FONTS: 'Loading fonts...',
  RENDERING_CANVAS: 'Rendering canvas...',
  ENCODING_IMAGE: 'Encoding image...',
  GENERATING_HTML: 'Building standalone HTML...',
  PREPARING_DOWNLOAD: 'Preparing download...',
});

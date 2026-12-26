import { resolveExportImages } from './exportAssetResolver';
import { DEFAULT_JPG_QUALITY, EXPORT_STAGES } from './exportConstants';
import { generateStandaloneHtml } from './exportHtmlGenerator';
import { sanitizeExportFilename } from './exportPresets';
import {
  encodeCanvasToBlob,
  renderBoardToCanvas,
  validateDocumentForExport,
  waitForExportFonts,
} from './exportRenderer';

export function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  try {
    document.body.appendChild(link);
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  } finally {
    link.remove();
  }
}

export async function runBoardExport({
  boardTitle,
  canvasSettings,
  elements,
  format = 'png',
  width,
  height,
  fitMode = 'fit',
  offsetX = 0,
  offsetY = 0,
  backgroundColor,
  transparent = false,
  quality = DEFAULT_JPG_QUALITY,
  htmlAssetMode = 'embedded',
  allowMissingAssets = false,
  onStage,
  signal,
}) {
  onStage?.(EXPORT_STAGES.PREPARING);
  const validation = validateDocumentForExport({
    canvasSettings,
    elements,
    width: format === 'html' ? canvasSettings?.width : width,
    height: format === 'html' ? canvasSettings?.height : height,
  });
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  onStage?.(EXPORT_STAGES.RESOLVING_IMAGES);
  const shouldLoadImages = format !== 'html' || htmlAssetMode === 'embedded';
  const assetResult = shouldLoadImages
    ? await resolveExportImages({
        canvasSettings,
        elements,
        allowMissingAssets,
        signal,
      })
    : { loadedImages: new Map(), issues: [], blocked: false };

  if (assetResult.blocked) {
    const err = new Error(
      `${assetResult.issues.length} image asset(s) could not be loaded for export (CORS blocked or missing).`
    );
    err.assetIssues = assetResult.issues;
    throw err;
  }

  if (signal?.aborted) {
    throw new DOMException('Export cancelled', 'AbortError');
  }

  const filename = sanitizeExportFilename({
    title: boardTitle,
    format,
    width,
    height,
  });

  if (format === 'html') {
    onStage?.(EXPORT_STAGES.GENERATING_HTML);
    const result = generateStandaloneHtml({
      boardTitle,
      canvasSettings,
      elements,
      loadedImages: assetResult.loadedImages,
      assetMode: htmlAssetMode,
      backgroundColor,
    });
    const blob = new Blob([result.html], { type: 'text/html;charset=utf-8' });
    onStage?.(EXPORT_STAGES.PREPARING_DOWNLOAD);
    triggerBlobDownload(blob, filename);
    return {
      filename,
      byteSize: result.byteSize,
      usesRemoteAssets: result.usesRemoteAssets,
      exceededSizeLimit: result.exceededSizeLimit,
      omittedAssetsCount: result.omittedAssetsCount,
      sizeOmittedAssetsCount: result.sizeOmittedAssetsCount,
      issues: assetResult.issues,
    };
  }

  onStage?.(EXPORT_STAGES.LOADING_FONTS);
  await waitForExportFonts();

  if (signal?.aborted) {
    throw new DOMException('Export cancelled', 'AbortError');
  }

  onStage?.(EXPORT_STAGES.RENDERING_CANVAS);
  const canvas = await renderBoardToCanvas({
    canvasSettings,
    elements,
    loadedImages: assetResult.loadedImages,
    outputWidth: width,
    outputHeight: height,
    fitMode,
    offsetX,
    offsetY,
    backgroundColor,
    transparent,
    format,
  });

  onStage?.(EXPORT_STAGES.ENCODING_IMAGE);
  const blob = await encodeCanvasToBlob(canvas, format, quality);

  onStage?.(EXPORT_STAGES.PREPARING_DOWNLOAD);
  triggerBlobDownload(blob, filename);

  return {
    filename,
    byteSize: blob.size,
    width: Math.round(width),
    height: Math.round(height),
    format,
    issues: assetResult.issues,
  };
}

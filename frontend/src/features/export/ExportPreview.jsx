import { STICKER_ICON_MAP } from '@/features/editor/editorConstants';
import { isRichTextHtml, sanitizeRichTextHtml } from '@/features/editor/richTextUtils';
import { computeFitFillRect } from './exportPresets';

export function ExportPreview({
  canvasSettings,
  elements = [],
  width,
  height,
  fitMode = 'fit',
  offsetX = 0,
  offsetY = 0,
  backgroundColor,
  transparent = false,
  format = 'png',
  isWallpaper = false,
  showSafeAreas = false,
}) {
  const safeW = Math.max(100, Number(width) || canvasSettings?.width || 1600);
  const safeH = Math.max(100, Number(height) || canvasSettings?.height || 1200);
  const srcW = Math.max(1, canvasSettings?.width || 1600);
  const srcH = Math.max(1, canvasSettings?.height || 1200);

  const previewMaxW = 360;
  const previewMaxH = 340;
  const previewScale = Math.min(previewMaxW / safeW, previewMaxH / safeH);
  const frameW = Math.round(safeW * previewScale);
  const frameH = Math.round(safeH * previewScale);

  const rect = computeFitFillRect({
    srcWidth: srcW,
    srcHeight: srcH,
    destWidth: frameW,
    destHeight: frameH,
    fitMode: format === 'html' ? 'fit' : fitMode,
    offsetX: format === 'html' ? 0 : offsetX,
    offsetY: format === 'html' ? 0 : offsetY,
  });

  const sorted = [...elements]
    .filter((el) => !el.hidden)
    .sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0));

  const checkerboard =
    format === 'png' && transparent
      ? {
          backgroundImage:
            'linear-gradient(45deg, #e5e2dc 25%, transparent 25%), linear-gradient(-45deg, #e5e2dc 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e5e2dc 75%), linear-gradient(-45deg, transparent 75%, #e5e2dc 75%)',
          backgroundSize: '14px 14px',
          backgroundPosition: '0 0, 0 7px, 7px -7px, -7px 0',
          backgroundColor: '#FFFFFF',
        }
      : {
          backgroundColor: backgroundColor || canvasSettings?.backgroundColor || '#F7F5F0',
        };

  return (
    <div className="flex flex-col items-center justify-center gap-2.5 rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-4">
      <div
        className="relative overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border-strong)] shadow-[var(--shadow-sm)]"
        style={{
          width: `${frameW}px`,
          height: `${frameH}px`,
          ...checkerboard,
        }}
        aria-label="Export preview"
      >
        <div
          style={{
            position: 'absolute',
            left: `${rect.x}px`,
            top: `${rect.y}px`,
            width: `${srcW}px`,
            height: `${srcH}px`,
            transform: `scale(${rect.scale})`,
            transformOrigin: 'top left',
            backgroundColor:
              format === 'png' && transparent
                ? 'transparent'
                : canvasSettings?.backgroundColor || '#F7F5F0',
            overflow: 'hidden',
          }}
        >
          {canvasSettings?.backgroundType === 'image' && canvasSettings?.backgroundImageUrl && (
            <img
              src={canvasSettings.backgroundImageUrl}
              alt=""
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
              style={{ opacity: canvasSettings.backgroundOpacity ?? 1 }}
            />
          )}

          {sorted.map((el) => {
            const styles = el.styles || {};
            const content = el.content || {};
            const isCircle = el.type === 'shape' && content.shapeKind === 'circle';
            const radius = isCircle ? '9999px' : `${styles.borderRadius ?? 0}px`;
            const StickerIcon =
              el.type === 'sticker'
                ? STICKER_ICON_MAP[content.stickerKey] || STICKER_ICON_MAP.sparkles
                : null;

            return (
              <div
                key={el.id}
                style={{
                  position: 'absolute',
                  left: `${el.x}px`,
                  top: `${el.y}px`,
                  width: `${el.width}px`,
                  height: `${el.height}px`,
                  transform: `rotate(${el.rotation || 0}deg)`,
                  transformOrigin: 'center center',
                  opacity: el.opacity ?? 1,
                  zIndex: el.zIndex ?? 0,
                  borderRadius: radius,
                  border:
                    (styles.borderWidth || 0) > 0
                      ? `${styles.borderWidth}px solid ${styles.borderColor || '#9A5B32'}`
                      : 'none',
                  backgroundColor:
                    el.type === 'image' ? 'transparent' : styles.backgroundColor || 'transparent',
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {el.type === 'image' && content.url && !el.metadata?.assetRemoved && (
                  <img
                    src={content.url}
                    alt=""
                    className="h-full w-full"
                    style={{ objectFit: content.fit || 'cover' }}
                  />
                )}
                {el.type === 'text' &&
                  (isRichTextHtml(content.text || '') ? (
                    <div
                      className="vc-rich-text h-full w-full break-words"
                      style={{
                        fontFamily: styles.fontFamily || 'Poppins, sans-serif',
                        fontSize: `${styles.fontSize || 24}px`,
                        fontWeight: styles.fontWeight || 600,
                        color: styles.color || '#1C1917',
                        textAlign: styles.textAlign || 'left',
                        lineHeight: styles.lineHeight || 1.35,
                        letterSpacing: `${styles.letterSpacing || 0}px`,
                        padding: `${styles.padding ?? 8}px`,
                      }}
                      dangerouslySetInnerHTML={{ __html: sanitizeRichTextHtml(content.text || '') }}
                    />
                  ) : (
                    <div
                      className="h-full w-full whitespace-pre-wrap break-words"
                      style={{
                        fontFamily: styles.fontFamily || 'Poppins, sans-serif',
                        fontSize: `${styles.fontSize || 24}px`,
                        fontWeight: styles.fontWeight || 600,
                        color: styles.color || '#1C1917',
                        textAlign: styles.textAlign || 'left',
                        lineHeight: styles.lineHeight || 1.35,
                        letterSpacing: `${styles.letterSpacing || 0}px`,
                        padding: `${styles.padding ?? 8}px`,
                      }}
                    >
                      {content.text || ''}
                    </div>
                  ))}
                {el.type === 'sticker' && StickerIcon && (
                  <StickerIcon
                    className="h-[88%] w-[88%]"
                    strokeWidth={1.75}
                    style={{ color: styles.color || '#9A5B32' }}
                    aria-hidden="true"
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Preview-only phone wallpaper safe-area guides (never rendered in final file) */}
        {format !== 'html' && isWallpaper && showSafeAreas && (
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <div className="absolute inset-x-0 top-0 flex h-[15%] items-end justify-center border-b border-dashed border-sky-500/80 bg-sky-500/10 pb-1">
              <span className="rounded bg-white/85 px-1.5 py-0.5 text-[9px] font-semibold text-sky-700">
                Clock area (preview only)
              </span>
            </div>
            <div className="absolute inset-x-0 bottom-0 flex h-[10%] items-start justify-center border-t border-dashed border-sky-500/80 bg-sky-500/10 pt-1">
              <span className="rounded bg-white/85 px-1.5 py-0.5 text-[9px] font-semibold text-sky-700">
                Home bar (preview only)
              </span>
            </div>
          </div>
        )}
      </div>

      <p className="text-[11px] font-medium text-[var(--color-muted)] tabular-nums">
        {format === 'html'
          ? `Responsive (${Math.round(srcW)} × ${Math.round(srcH)} ratio)`
          : `${Math.round(safeW)} × ${Math.round(safeH)} px · ${fitMode === 'fill' ? 'Fill (crop)' : 'Fit'}`}
      </p>
    </div>
  );
}

export default ExportPreview;

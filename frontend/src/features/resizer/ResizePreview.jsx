import { useEffect, useRef, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { STICKER_ICON_MAP } from '@/features/editor/editorConstants';
import { isRichTextHtml, sanitizeRichTextHtml } from '@/features/editor/richTextUtils';
import { SafeAreaOverlay } from './SafeAreaOverlay';

const SHADOW_MAP = {
  none: 'none',
  sm: '0 2px 10px rgba(28, 25, 23, 0.08)',
  md: '0 8px 24px rgba(28, 25, 23, 0.12)',
  lg: '0 16px 40px rgba(28, 25, 23, 0.18)',
};

/**
 * Live scaled preview rendering the exact derived canvas document produced by resizeLayoutEngine.
 * Matches exportRenderer / exportHtmlGenerator proportionally without distorting elements.
 */
export function ResizePreview({ derivedDoc, safeArea, showSafeAreas = true }) {
  const containerRef = useRef(null);
  const [boxSize, setBoxSize] = useState({ width: 520, height: 380 });

  useEffect(() => {
    const node = containerRef.current;
    if (!node || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (r) setBoxSize({ width: Math.max(180, r.width), height: Math.max(160, r.height) });
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const cw = Math.max(1, derivedDoc?.canvasSettings?.width || 1080);
  const ch = Math.max(1, derivedDoc?.canvasSettings?.height || 1080);
  const pad = 20;
  const displayScale = Math.min((boxSize.width - pad * 2) / cw, (boxSize.height - pad * 2) / ch);
  const safeScale = Number.isFinite(displayScale) && displayScale > 0 ? displayScale : 0.3;

  const elements = [...(derivedDoc?.elements || [])]
    .filter((el) => !el.hidden)
    .sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0));

  return (
    <div
      ref={containerRef}
      className="vc-dot-grid relative flex min-h-[260px] w-full flex-1 items-center justify-center overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)] p-4 sm:min-h-[360px]"
    >
      <div
        role="img"
        aria-label={`Resized preview at ${cw} by ${ch} pixels`}
        style={{
          width: Math.round(cw * safeScale),
          height: Math.round(ch * safeScale),
          position: 'relative',
          overflow: 'hidden',
          borderRadius: 6,
          backgroundColor: derivedDoc?.canvasSettings?.backgroundColor || '#F7F5F0',
          boxShadow: '0 16px 40px rgba(28, 25, 23, 0.16)',
        }}
      >
        {/* Scaled inner coordinate plane matching exact output px */}
        <div
          style={{
            width: cw,
            height: ch,
            transform: `scale(${safeScale})`,
            transformOrigin: 'top left',
            position: 'relative',
          }}
        >
          {derivedDoc?.canvasSettings?.backgroundType === 'image' &&
            derivedDoc?.canvasSettings?.backgroundImageUrl && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  backgroundImage: `url("${derivedDoc.canvasSettings.backgroundImageUrl.replaceAll('"', '%22')}")`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                  opacity: derivedDoc.canvasSettings.backgroundOpacity ?? 1,
                }}
              />
            )}

          {elements.map((el) => {
            const styles = el.styles || {};
            const content = el.content || {};
            const isCircle = el.type === 'shape' && content.shapeKind === 'circle';
            const borderRadius = isCircle ? '9999px' : `${styles.borderRadius ?? 0}px`;
            const borderWidth = styles.borderWidth || 0;
            const StickerIcon =
              el.type === 'sticker'
                ? STICKER_ICON_MAP[content.stickerKey] || STICKER_ICON_MAP.sparkles
                : null;

            return (
              <div
                key={el.id}
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  width: el.width,
                  height: el.height,
                  transform: `translate3d(${el.x}px, ${el.y}px, 0) rotate(${el.rotation || 0}deg)`,
                  transformOrigin: 'center center',
                  zIndex: el.zIndex ?? 0,
                  opacity: el.opacity ?? 1,
                  borderRadius,
                  border:
                    borderWidth > 0
                      ? `${borderWidth}px solid ${styles.borderColor || '#9A5B32'}`
                      : 'none',
                  boxShadow: SHADOW_MAP[styles.shadow || 'none'] || 'none',
                  backgroundColor:
                    el.type === 'image' ? 'transparent' : styles.backgroundColor || 'transparent',
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {el.type === 'image' &&
                  (content.url && !el.metadata?.assetRemoved ? (
                    <img
                      src={content.url}
                      alt={content.alt || ''}
                      draggable={false}
                      className="h-full w-full"
                      style={{ objectFit: content.fit || 'cover' }}
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-[#EFEAE2] text-[#78716C]">
                      <ImageOff className="h-8 w-8" aria-hidden="true" />
                    </div>
                  ))}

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

        {showSafeAreas && <SafeAreaOverlay width={cw} height={ch} safeArea={safeArea} />}
      </div>
    </div>
  );
}

export default ResizePreview;

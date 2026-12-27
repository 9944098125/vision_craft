import { memo, useEffect, useRef, useState } from 'react';
import { ImageOff, Lock, RotateCw } from 'lucide-react';
import { STICKER_ICON_MAP } from './editorConstants';
import { isRichTextHtml, sanitizeRichTextHtml } from './richTextUtils';
import { cn } from '@/utils/cn';

const SHADOW_MAP = {
  none: 'none',
  sm: '0 2px 10px rgba(28, 25, 23, 0.08)',
  md: '0 8px 24px rgba(28, 25, 23, 0.12)',
  lg: '0 16px 40px rgba(28, 25, 23, 0.18)',
};

const RESIZE_HANDLES = [
  { id: 'nw', cursor: 'nwse-resize', style: { top: -5, left: -5 } },
  { id: 'n', cursor: 'ns-resize', style: { top: -5, left: '50%', marginLeft: -5 } },
  { id: 'ne', cursor: 'nesw-resize', style: { top: -5, right: -5 } },
  { id: 'e', cursor: 'ew-resize', style: { top: '50%', right: -5, marginTop: -5 } },
  { id: 'se', cursor: 'nwse-resize', style: { bottom: -5, right: -5 } },
  { id: 's', cursor: 'ns-resize', style: { bottom: -5, left: '50%', marginLeft: -5 } },
  { id: 'sw', cursor: 'nesw-resize', style: { bottom: -5, left: -5 } },
  { id: 'w', cursor: 'ew-resize', style: { top: '50%', left: -5, marginTop: -5 } },
];

export const CanvasElement = memo(function CanvasElement({
  element,
  selected,
  showHandles,
  previewMode,
  isEditingText,
  onSelect,
  onStartDrag,
  onStartResize,
  onStartRotate,
  onEnterTextEdit,
  onCommitText,
  onExitTextEdit,
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const [textDraft, setTextDraft] = useState(element.content?.text || '');
  const textareaRef = useRef(null);

  useEffect(() => {
    setImgFailed(false);
  }, [element.content?.url]);

  useEffect(() => {
    if (isEditingText) {
      setTextDraft(element.content?.text || '');
      requestAnimationFrame(() => {
        textareaRef.current?.focus();
        textareaRef.current?.select();
      });
    }
  }, [isEditingText, element.content?.text]);

  if (element.hidden) return null;

  const styles = element.styles || {};
  const content = element.content || {};
  const borderWidth = styles.borderWidth || 0;
  const isCircle = element.type === 'shape' && content.shapeKind === 'circle';
  const borderRadius = isCircle ? '9999px' : `${styles.borderRadius ?? 0}px`;

  const handlePointerDown = (e) => {
    if (previewMode) return;
    if (isEditingText) {
      e.stopPropagation();
      return;
    }
    if (e.button !== 0) return;
    e.stopPropagation();
    onSelect?.(element.id, e.shiftKey);
    if (!element.locked) {
      onStartDrag?.(e, element);
    }
  };

  const handleDoubleClick = (e) => {
    if (previewMode || element.locked) return;
    if (element.type === 'text' && !isRichTextHtml(element.content?.text || '')) {
      e.stopPropagation();
      onEnterTextEdit?.(element.id);
    }
  };

  const StickerIcon =
    element.type === 'sticker'
      ? STICKER_ICON_MAP[content.stickerKey] || STICKER_ICON_MAP.sparkles
      : null;

  const containerStyle = {
    position: 'absolute',
    left: 0,
    top: 0,
    width: `${element.width}px`,
    height: `${element.height}px`,
    transform: `translate3d(${element.x}px, ${element.y}px, 0) rotate(${element.rotation || 0}deg)`,
    transformOrigin: 'center center',
    zIndex: element.zIndex ?? 0,
    opacity: element.opacity ?? 1,
    touchAction: previewMode ? 'auto' : 'none',
  };

  const innerStyle = {
    borderRadius,
    border: borderWidth > 0 ? `${borderWidth}px solid ${styles.borderColor || '#9A5B32'}` : 'none',
    boxShadow: SHADOW_MAP[styles.shadow || 'none'] || 'none',
    backgroundColor:
      element.type === 'image' ? 'transparent' : styles.backgroundColor || 'transparent',
  };

  return (
    <div
      data-element-id={element.id}
      data-element-type={element.type}
      style={containerStyle}
      onPointerDown={handlePointerDown}
      onDoubleClick={handleDoubleClick}
      className={cn(
        'select-none',
        !previewMode && !element.locked && !isEditingText && 'cursor-move',
        !previewMode && element.locked && 'cursor-not-allowed'
      )}
    >
      {/* Element Content */}
      <div
        className="flex h-full w-full items-center justify-center overflow-hidden"
        style={innerStyle}
      >
        {element.type === 'image' && (
          <>
            {content.url && !imgFailed && !element.metadata?.assetRemoved ? (
              <img
                src={content.url}
                alt={content.alt || element.metadata?.label || 'Vision board image'}
                draggable={false}
                onError={() => setImgFailed(true)}
                className="h-full w-full"
                style={{ objectFit: content.fit || 'cover' }}
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-[#EFEAE2] p-3 text-center text-[#78716C]">
                <ImageOff className="h-6 w-6" aria-hidden="true" />
                <span className="text-[11px] font-medium">
                  {element.metadata?.assetRemoved ? 'Media removed' : 'Image unavailable'}
                </span>
              </div>
            )}
          </>
        )}

        {element.type === 'text' &&
          (isEditingText ? (
            <textarea
              ref={textareaRef}
              aria-label="Edit text element"
              value={textDraft}
              onChange={(e) => setTextDraft(e.target.value)}
              onBlur={() => {
                onCommitText?.(element.id, textDraft);
                onExitTextEdit?.();
              }}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Escape') {
                  onExitTextEdit?.();
                } else if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                  onCommitText?.(element.id, textDraft);
                  onExitTextEdit?.();
                }
              }}
              className="h-full w-full resize-none bg-transparent outline-none"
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
            />
          ) : isRichTextHtml(content.text || '') ? (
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
              {content.text || 'Double-click to edit'}
            </div>
          ))}

        {element.type === 'shape' && <div className="h-full w-full" />}

        {element.type === 'sticker' && StickerIcon && (
          <StickerIcon
            className="h-[88%] w-[88%]"
            strokeWidth={1.75}
            style={{ color: styles.color || '#9A5B32' }}
            aria-hidden="true"
          />
        )}
      </div>

      {/* Selection Outline + Manipulation Handles */}
      {!previewMode && selected && (
        <div
          className={cn(
            'pointer-events-none absolute -inset-[1px] rounded-[2px] border-2',
            element.locked ? 'border-amber-600 border-dashed' : 'border-[var(--color-accent)]'
          )}
        >
          {element.locked && (
            <span className="absolute -top-6 left-0 inline-flex items-center gap-1 rounded bg-amber-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
              <Lock className="h-2.5 w-2.5" aria-hidden="true" /> Locked
            </span>
          )}

          {showHandles && !element.locked && !isEditingText && (
            <>
              {RESIZE_HANDLES.map((handle) => (
                <button
                  key={handle.id}
                  type="button"
                  aria-label={`Resize ${handle.id}`}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onStartResize?.(e, element, handle.id);
                  }}
                  className="pointer-events-auto absolute h-2.5 w-2.5 rounded-full border border-[var(--color-accent)] bg-white shadow-xs transition hover:scale-125"
                  style={{ ...handle.style, cursor: handle.cursor }}
                />
              ))}

              {/* Rotate Handle */}
              <div className="pointer-events-none absolute left-1/2 -top-9 flex -translate-x-1/2 flex-col items-center">
                <button
                  type="button"
                  aria-label="Rotate element"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onStartRotate?.(e, element);
                  }}
                  className="pointer-events-auto flex h-6 w-6 cursor-grab items-center justify-center rounded-full border border-[var(--color-accent)] bg-white text-[var(--color-accent)] shadow-sm active:cursor-grabbing"
                >
                  <RotateCw className="h-3 w-3" aria-hidden="true" />
                </button>
                <span className="h-3 w-px bg-[var(--color-accent)]" />
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
});

export default CanvasElement;

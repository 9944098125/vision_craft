import { memo } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { STICKER_ICON_MAP } from '@/features/editor/editorConstants';

/**
 * Renders an accurate miniature scaled representation directly from a template's
 * structured canvas geometry — never uses fake stock images or disconnected thumbnails.
 */
export const TemplatePreviewCanvas = memo(function TemplatePreviewCanvas({
  canvasSize,
  previewElements = [],
  className = '',
}) {
  const width = canvasSize?.width || 1600;
  const height = canvasSize?.height || 1200;
  const bg = canvasSize?.backgroundColor || '#F7F5F0';

  const toPct = (val, max) => `${(val / max) * 100}%`;

  const sorted = [...previewElements].sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0));

  return (
    <div
      className={`relative w-full overflow-hidden ${className}`}
      style={{
        aspectRatio: `${width} / ${height}`,
        backgroundColor: bg,
      }}
    >
      {sorted.map((el) => {
        const isCircle = el.shapeKind === 'circle' || (el.borderRadius || 0) >= 400;
        const style = {
          position: 'absolute',
          left: toPct(el.x, width),
          top: toPct(el.y, height),
          width: toPct(el.width, width),
          height: toPct(el.height, height),
          transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
          transformOrigin: 'center center',
          zIndex: el.zIndex ?? 1,
          borderRadius: isCircle ? '9999px' : `${Math.min(14, (el.borderRadius || 0) * 0.25)}px`,
          backgroundColor:
            el.type === 'image' ? 'rgba(154, 91, 50, 0.12)' : el.backgroundColor || 'transparent',
          overflow: 'hidden',
        };

        if (el.type === 'image') {
          return (
            <div
              key={el.id}
              style={{
                ...style,
                border: '1px dashed rgba(154, 91, 50, 0.35)',
              }}
              className="flex items-center justify-center"
            >
              <ImageIcon className="h-3.5 w-3.5 opacity-45" style={{ color: '#9A5B32' }} />
            </div>
          );
        }

        if (el.type === 'sticker') {
          const Icon = STICKER_ICON_MAP[el.stickerKey] || STICKER_ICON_MAP.sparkles;
          return (
            <div key={el.id} style={style} className="flex items-center justify-center">
              <Icon className="h-full w-full" style={{ color: el.color || '#9A5B32' }} />
            </div>
          );
        }

        if (el.type === 'text') {
          const scaleFont = Math.max(4, Math.min(11, (el.fontSize || 24) * 0.16));
          return (
            <div
              key={el.id}
              style={{
                ...style,
                color: el.color || '#1C1917',
                fontSize: `${scaleFont}px`,
                fontWeight: el.fontSize >= 36 ? 800 : 600,
                lineHeight: 1.15,
                padding: '2px',
              }}
              className="overflow-hidden break-words whitespace-pre-wrap"
            >
              {el.text}
            </div>
          );
        }

        return <div key={el.id} style={style} />;
      })}
    </div>
  );
});

export default TemplatePreviewCanvas;

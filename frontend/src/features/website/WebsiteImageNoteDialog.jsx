import { useEffect, useRef } from 'react';
import { ExternalLink, Target, X } from 'lucide-react';
import { isSafeExternalUrl } from './websiteConstants';

/**
 * Accessible image-note detail dialog shared between live preview and /site/:slug.
 * Zero dangerouslySetInnerHTML; strictly validates http(s): external links.
 */
export function WebsiteImageNoteDialog({ item, dark = false, accentColor = '#9A5B32', onClose }) {
  const closeBtnRef = useRef(null);

  useEffect(() => {
    if (!item) return undefined;
    const prevFocus = document.activeElement;
    closeBtnRef.current?.focus();
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (prevFocus && typeof prevFocus.focus === 'function') prevFocus.focus();
    };
  }, [item, onClose]);

  if (!item) return null;

  const note = item.note || {};
  const safeLink = isSafeExternalUrl(note.externalLink) ? note.externalLink.trim() : null;
  const surfaceClass = dark
    ? 'bg-[#211f1c] text-[#f4f1eb] border-[#3a352f]'
    : 'bg-white text-[#1c1917] border-[#e6e1d9]';
  const mutedClass = dark ? 'text-[#c2bbb2]' : 'text-[#57534e]';

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="website-image-note-title"
        onClick={(e) => e.stopPropagation()}
        className={`relative grid w-full max-w-2xl overflow-hidden rounded-2xl border shadow-2xl md:grid-cols-2 ${surfaceClass}`}
      >
        <button
          ref={closeBtnRef}
          type="button"
          aria-label="Close image note"
          onClick={onClose}
          className="vc-focus-ring absolute top-3 right-3 z-10 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white transition hover:bg-black/80"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="aspect-[4/3] w-full overflow-hidden bg-black/10 md:aspect-auto md:min-h-[300px]">
          <img
            src={item.url}
            alt={item.alt || note.title || 'Vision board image'}
            className="h-full w-full object-cover"
          />
        </div>

        <div className="flex flex-col justify-between gap-4 p-5 sm:p-6">
          <div className="space-y-3">
            <h2 id="website-image-note-title" className="text-lg font-extrabold leading-snug">
              {note.title || item.alt || 'Image note'}
            </h2>

            {note.description ? (
              <p className={`whitespace-pre-wrap text-sm leading-relaxed ${mutedClass}`}>
                {note.description}
              </p>
            ) : (
              <p className={`text-xs italic ${mutedClass}`}>
                No extra note attached to this image.
              </p>
            )}

            {note.relatedGoal && (
              <div
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold"
                style={{ backgroundColor: `${accentColor}1f`, color: accentColor }}
              >
                <Target className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{note.relatedGoal}</span>
              </div>
            )}
          </div>

          {safeLink && (
            <a
              href={safeLink}
              target="_blank"
              rel="noopener noreferrer"
              className="vc-focus-ring inline-flex w-fit items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold text-white transition hover:opacity-90"
              style={{ backgroundColor: accentColor }}
            >
              <span>Visit linked page</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

export default WebsiteImageNoteDialog;

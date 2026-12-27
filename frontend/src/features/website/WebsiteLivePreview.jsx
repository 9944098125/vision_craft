import { useState } from 'react';
import { Monitor, Smartphone } from 'lucide-react';
import { cn } from '@/utils/cn';
import { WebsiteSiteRenderer } from './WebsiteSiteRenderer';

/**
 * Renders the live website directly with the shared React renderer (zero unsafe iframes).
 */
export function WebsiteLivePreview({ website, content }) {
  const [viewport, setViewport] = useState('desktop');

  // Merge live unsaved imageNotes onto gallery items so preview matches edits instantly
  const notesByEl = new Map((website?.imageNotes || []).map((n) => [n.elementId, n]));
  const mergedGallery = (content?.gallery || []).map((img) => {
    const n = notesByEl.get(img.elementId);
    const show = Boolean(n && n.visible !== false);
    return {
      ...img,
      note: show
        ? {
            id: n.id,
            title: n.title || '',
            description: n.description || '',
            relatedGoal: n.relatedGoal || '',
            externalLink: n.externalLink || null,
          }
        : null,
    };
  });

  const heroMatch =
    mergedGallery.find((img) => img.elementId === website?.theme?.heroImageElementId) ||
    mergedGallery[0] ||
    null;

  const liveContent = {
    ...(content || {}),
    gallery: mergedGallery,
    heroImageUrl: heroMatch?.url || null,
    heroImageAlt: heroMatch?.alt || website?.title || 'Vision board',
  };

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-[var(--color-ink)]">Live Preview</span>
        <div
          role="group"
          aria-label="Preview viewport"
          className="inline-flex rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-0.5"
        >
          {[
            {
              id: 'desktop',
              label: 'Desktop',
              iconEl: <Monitor className="h-3 w-3" aria-hidden="true" />,
            },
            {
              id: 'mobile',
              label: 'Mobile',
              iconEl: <Smartphone className="h-3 w-3" aria-hidden="true" />,
            },
          ].map(({ id, label, iconEl }) => (
            <button
              key={id}
              type="button"
              aria-pressed={viewport === id}
              onClick={() => setViewport(id)}
              className={cn(
                'vc-focus-ring inline-flex cursor-pointer items-center gap-1 rounded-[var(--radius-sm)] px-2.5 py-1 text-[11px] font-semibold transition',
                viewport === id
                  ? 'bg-[var(--color-surface)] text-[var(--color-ink)] shadow-2xs'
                  : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
              )}
            >
              {iconEl}
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="max-h-[520px] overflow-y-auto rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-2 sm:p-3">
        <div
          data-preview-viewport={viewport}
          className={cn(
            'mx-auto overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] shadow-sm transition-all',
            viewport === 'mobile' ? 'max-w-[375px]' : 'w-full'
          )}
        >
          <WebsiteSiteRenderer website={website} content={liveContent} previewMode />
        </div>
      </div>
    </div>
  );
}

export default WebsiteLivePreview;

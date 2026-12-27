import { Trash2 } from 'lucide-react';
import { Input, Switch, Textarea } from '@/components/ui';
import { isSafeExternalUrl } from './websiteConstants';

export function WebsiteImageNoteEditor({ gallery = [], imageNotes = [], onChange }) {
  if (gallery.length === 0) {
    return (
      <p className="rounded-[var(--radius-lg)] border border-dashed border-[var(--color-border-strong)] bg-[var(--color-canvas)] p-4 text-xs text-[var(--color-muted)]">
        Add images to your vision board in the editor to attach clickable notes here.
      </p>
    );
  }

  const upsertNote = (elementId, patch) => {
    const exists = imageNotes.some((n) => n.elementId === elementId);
    if (exists) {
      onChange(imageNotes.map((n) => (n.elementId === elementId ? { ...n, ...patch } : n)));
    } else {
      onChange([
        ...imageNotes,
        {
          id: `note-${elementId.slice(0, 18)}`,
          elementId,
          title: '',
          description: '',
          relatedGoal: '',
          externalLink: null,
          visible: true,
          ...patch,
        },
      ]);
    }
  };

  const removeNote = (elementId) => {
    onChange(imageNotes.filter((n) => n.elementId !== elementId));
  };

  return (
    <div className="space-y-3">
      {gallery.map((img, idx) => {
        const note = imageNotes.find((n) => n.elementId === img.elementId) || {
          id: `note-${img.elementId.slice(0, 18)}`,
          elementId: img.elementId,
          title: '',
          description: '',
          relatedGoal: '',
          externalLink: '',
          visible: true,
        };
        const rawLink = note.externalLink || '';
        const linkError =
          rawLink.trim() && !isSafeExternalUrl(rawLink)
            ? 'External links must start with https:// or http://'
            : undefined;

        return (
          <div
            key={img.elementId}
            className="space-y-2.5 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3"
          >
            <div className="flex items-center gap-3">
              <img
                src={img.url}
                alt={img.alt || `Gallery image ${idx + 1}`}
                className="h-12 w-12 shrink-0 rounded-lg object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-[var(--color-ink)]">
                  {note.title || img.alt || `Image ${idx + 1}`}
                </p>
                <Switch
                  label="Show note"
                  checked={note.visible !== false}
                  onChange={(checked) => upsertNote(img.elementId, { visible: checked })}
                />
              </div>
              {imageNotes.some((n) => n.elementId === img.elementId) && (
                <button
                  type="button"
                  aria-label={`Remove note for image ${idx + 1}`}
                  onClick={() => removeNote(img.elementId)}
                  className="vc-focus-ring cursor-pointer rounded p-1.5 text-[var(--color-muted)] hover:bg-[var(--color-error-bg)] hover:text-[var(--color-error)]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <Input
              label="Note title"
              maxLength={120}
              value={note.title || ''}
              onChange={(e) => upsertNote(img.elementId, { title: e.target.value })}
            />
            <Textarea
              label="Note description"
              rows={2}
              maxLength={800}
              value={note.description || ''}
              onChange={(e) => upsertNote(img.elementId, { description: e.target.value })}
            />
            <div className="grid gap-2 sm:grid-cols-2">
              <Input
                label="Related goal (optional)"
                maxLength={160}
                value={note.relatedGoal || ''}
                onChange={(e) => upsertNote(img.elementId, { relatedGoal: e.target.value })}
              />
              <Input
                label="External link (optional)"
                type="url"
                placeholder="https://..."
                maxLength={500}
                value={rawLink}
                error={linkError}
                onChange={(e) =>
                  upsertNote(img.elementId, {
                    externalLink: e.target.value.trim() ? e.target.value : null,
                  })
                }
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default WebsiteImageNoteEditor;

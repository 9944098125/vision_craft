import { ArrowDown, ArrowUp } from 'lucide-react';
import { Input, Switch, Textarea } from '@/components/ui';
import { WEBSITE_SECTION_LABELS } from './websiteConstants';

export function WebsiteSectionEditor({ sections = [], onChange }) {
  const sorted = [...sections].sort((a, b) => a.order - b.order);

  const patchSection = (id, patch) => {
    onChange(sections.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const move = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= sorted.length) return;
    const next = [...sorted];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    onChange(next.map((s, order) => ({ ...s, order })));
  };

  return (
    <div className="space-y-3">
      {sorted.map((sec, idx) => (
        <div
          key={sec.id}
          className="space-y-2.5 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3"
        >
          <div className="flex items-center justify-between gap-2">
            <Switch
              label={WEBSITE_SECTION_LABELS[sec.type] || sec.type}
              checked={Boolean(sec.enabled)}
              onChange={(checked) => patchSection(sec.id, { enabled: checked })}
            />
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label={`Move ${WEBSITE_SECTION_LABELS[sec.type] || sec.type} up`}
                disabled={idx === 0}
                onClick={() => move(idx, -1)}
                className="vc-focus-ring cursor-pointer rounded p-1 text-[var(--color-muted)] hover:bg-[var(--color-canvas)] disabled:opacity-35"
              >
                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={`Move ${WEBSITE_SECTION_LABELS[sec.type] || sec.type} down`}
                disabled={idx === sorted.length - 1}
                onClick={() => move(idx, 1)}
                className="vc-focus-ring cursor-pointer rounded p-1 text-[var(--color-muted)] hover:bg-[var(--color-canvas)] disabled:opacity-35"
              >
                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {sec.enabled && (
            <div className="space-y-2 border-t border-[var(--color-border)] pt-2.5">
              <Input
                label="Section heading"
                maxLength={140}
                value={sec.title || ''}
                onChange={(e) => patchSection(sec.id, { title: e.target.value })}
              />
              <Textarea
                label="Description"
                rows={2}
                maxLength={1200}
                value={sec.description || ''}
                onChange={(e) => patchSection(sec.id, { description: e.target.value })}
              />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export default WebsiteSectionEditor;

import { cn } from '@/utils/cn';
import { WEBSITE_LAYOUT_OPTIONS } from './websiteConstants';

export function WebsiteLayoutSelector({ value, onChange }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {WEBSITE_LAYOUT_OPTIONS.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.id)}
            className={cn(
              'vc-focus-ring cursor-pointer rounded-[var(--radius-lg)] border p-3 text-left transition',
              active
                ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]/55 text-[var(--color-ink)]'
                : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-muted)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-ink)]'
            )}
          >
            <span className="block text-xs font-bold text-[var(--color-ink)]">{opt.label}</span>
            <span className="mt-0.5 block text-[11px] leading-snug">{opt.description}</span>
          </button>
        );
      })}
    </div>
  );
}

export default WebsiteLayoutSelector;

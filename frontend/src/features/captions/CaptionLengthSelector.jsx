import { cn } from '@/utils/cn';
import { CAPTION_LENGTHS } from './captionConstants';

export function CaptionLengthSelector({ value, onChange }) {
  return (
    <div className="space-y-1.5">
      <span className="text-xs font-bold tracking-wide text-[var(--color-ink)] uppercase">
        Length
      </span>
      <div className="grid grid-cols-3 gap-1.5">
        {CAPTION_LENGTHS.map((item) => {
          const active = value === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(item.id)}
              className={cn(
                'vc-focus-ring cursor-pointer rounded-[var(--radius-md)] border px-2 py-2 text-center transition',
                active
                  ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]/60 text-[var(--color-ink)]'
                  : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-muted)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-ink)]'
              )}
            >
              <span className="block text-xs font-bold">{item.label}</span>
              <span className="block text-[10px] opacity-75">{item.hint}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default CaptionLengthSelector;

import { cn } from '@/utils/cn';
import { CAPTION_PLATFORMS } from './captionConstants';

export function CaptionPlatformSelector({ value, onChange }) {
  return (
    <div className="space-y-1.5">
      <span className="text-xs font-bold tracking-wide text-[var(--color-ink)] uppercase">
        Platform
      </span>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
        {CAPTION_PLATFORMS.map((platform) => {
          const active = value === platform.id;
          return (
            <button
              key={platform.id}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(platform.id)}
              className={cn(
                'vc-focus-ring cursor-pointer rounded-[var(--radius-md)] border px-2.5 py-2 text-left transition',
                active
                  ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]/60 text-[var(--color-ink)]'
                  : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-muted)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-ink)]'
              )}
            >
              <span className="block text-xs font-bold">{platform.label}</span>
              <span className="block truncate text-[10px] opacity-80">
                {platform.maxChars.toLocaleString()} max
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default CaptionPlatformSelector;

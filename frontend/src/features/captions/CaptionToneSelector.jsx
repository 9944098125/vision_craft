import { cn } from '@/utils/cn';
import { CAPTION_TONES } from './captionConstants';

export function CaptionToneSelector({ value, onChange }) {
  return (
    <div className="space-y-1.5">
      <span className="text-xs font-bold tracking-wide text-[var(--color-ink)] uppercase">
        Tone
      </span>
      <div className="flex flex-wrap gap-1.5">
        {CAPTION_TONES.map((tone) => {
          const active = value === tone;
          return (
            <button
              key={tone}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(tone)}
              className={cn(
                'vc-focus-ring cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-semibold transition',
                active
                  ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                  : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-muted)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-ink)]'
              )}
            >
              {tone}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default CaptionToneSelector;

import { COLOR_PALETTES } from '@/features/templates/designPresets';
import { cn } from '@/utils/cn';
import { AI_BOARD_VISUAL_STYLES } from './aiBoardConstants';

export function AIBoardStyleStep({ form, onChange }) {
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <span className="text-xs font-bold tracking-wide text-[var(--color-ink)] uppercase">
          Visual style
        </span>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {AI_BOARD_VISUAL_STYLES.map((style) => {
            const active = form.visualStyle === style.id;
            return (
              <button
                key={style.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ visualStyle: style.id })}
                className={cn(
                  'vc-focus-ring cursor-pointer rounded-[var(--radius-md)] border px-3 py-2.5 text-left transition',
                  active
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]/60 text-[var(--color-ink)]'
                    : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-muted)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-ink)]'
                )}
              >
                <span className="block text-xs font-bold">{style.label}</span>
                <span className="block text-[10px] opacity-80">{style.hint}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <span className="text-xs font-bold tracking-wide text-[var(--color-ink)] uppercase">
          Color palette (optional)
        </span>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {COLOR_PALETTES.map((palette) => {
            const active = form.paletteId === palette.id;
            return (
              <button
                key={palette.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ paletteId: palette.id })}
                className={cn(
                  'vc-focus-ring flex cursor-pointer items-center gap-2 rounded-[var(--radius-md)] border p-2 text-left transition',
                  active
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]/50'
                    : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-border-strong)]'
                )}
              >
                <span className="flex shrink-0 -space-x-1" aria-hidden="true">
                  <span
                    className="h-5 w-5 rounded-full border border-black/10"
                    style={{ backgroundColor: palette.bg }}
                  />
                  <span
                    className="h-5 w-5 rounded-full border border-black/10"
                    style={{ backgroundColor: palette.surface }}
                  />
                  <span
                    className="h-5 w-5 rounded-full border border-black/10"
                    style={{ backgroundColor: palette.accent }}
                  />
                </span>
                <span className="truncate text-[11px] font-semibold text-[var(--color-ink)]">
                  {palette.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default AIBoardStyleStep;

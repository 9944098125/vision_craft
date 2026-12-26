import { cn } from '@/utils/cn';

const TONE_CLASSES = {
  primary: 'bg-[var(--color-primary)]',
  accent: 'bg-[var(--color-accent)]',
  secondary: 'bg-[var(--color-secondary)]',
  success: 'bg-[var(--color-success)]',
  warning: 'bg-[var(--color-warning)]',
};

export function Progress({
  value = 0,
  max = 100,
  label,
  showValue = false,
  tone = 'accent',
  size = 'md',
  className,
}) {
  const clamped = Math.max(0, Math.min(max, Number(value) || 0));
  const percent = max > 0 ? Math.round((clamped / max) * 100) : 0;

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {(label || showValue) && (
        <div className="flex items-center justify-between gap-2 text-xs">
          {label && <span className="font-medium text-[var(--color-ink-secondary)]">{label}</span>}
          {showValue && <span className="text-[var(--color-muted)] tabular-nums">{percent}%</span>}
        </div>
      )}
      <div
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-label={label || 'Progress'}
        className={cn(
          'w-full overflow-hidden rounded-full bg-[var(--color-canvas-subtle)]',
          size === 'sm' ? 'h-1.5' : 'h-2'
        )}
      >
        <div
          className={cn(
            'h-full rounded-full transition-all duration-300 ease-out',
            TONE_CLASSES[tone] || TONE_CLASSES.accent
          )}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

export default Progress;

import { cn } from '@/utils/cn';

const VARIANT_CLASSES = {
  neutral:
    'bg-[var(--color-primary-soft)] text-[var(--color-ink-secondary)] border-[var(--color-border)]',
  accent:
    'bg-[var(--color-accent-soft)] text-[var(--color-accent)] border-[var(--color-tint-clay)]',
  secondary:
    'bg-[var(--color-secondary-soft)] text-[var(--color-secondary)] border-[var(--color-tint-sage)]',
  success:
    'bg-[var(--color-success-bg)] text-[var(--color-success)] border-[var(--color-success-border)]',
  warning:
    'bg-[var(--color-warning-bg)] text-[var(--color-warning)] border-[var(--color-warning-border)]',
  error: 'bg-[var(--color-error-bg)] text-[var(--color-error)] border-[var(--color-error-border)]',
  info: 'bg-[var(--color-info-bg)] text-[var(--color-info)] border-[var(--color-info-border)]',
};

const DOT_CLASSES = {
  neutral: 'bg-[var(--color-subtle)]',
  accent: 'bg-[var(--color-accent)]',
  secondary: 'bg-[var(--color-secondary)]',
  success: 'bg-[var(--color-success)]',
  warning: 'bg-[var(--color-warning)]',
  error: 'bg-[var(--color-error)]',
  info: 'bg-[var(--color-info)]',
};

const SIZE_CLASSES = {
  sm: 'px-2 py-0.5 text-[11px] gap-1.5',
  md: 'px-2.5 py-1 text-xs gap-1.5',
};

export function Badge({
  variant = 'neutral',
  size = 'md',
  dot = false,
  pulse = false,
  className,
  children,
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border font-medium whitespace-nowrap',
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.neutral,
        SIZE_CLASSES[size] || SIZE_CLASSES.md,
        className
      )}
    >
      {(dot || pulse) && (
        <span className="relative flex h-1.5 w-1.5 shrink-0">
          {pulse && (
            <span
              className={cn(
                'absolute inline-flex h-full w-full animate-ping rounded-full opacity-70',
                DOT_CLASSES[variant] || DOT_CLASSES.neutral
              )}
            />
          )}
          <span
            className={cn(
              'relative inline-flex h-1.5 w-1.5 rounded-full',
              DOT_CLASSES[variant] || DOT_CLASSES.neutral
            )}
          />
        </span>
      )}
      {children}
    </span>
  );
}

export default Badge;

import { forwardRef } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/utils/cn';
import { Spinner } from './Spinner';

const VARIANT_CLASSES = {
  ghost:
    'text-[var(--color-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-primary-soft)] border border-transparent',
  secondary:
    'bg-[var(--color-surface)] text-[var(--color-ink-secondary)] border border-[var(--color-border)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-ink)] shadow-[var(--shadow-xs)]',
  primary:
    'bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-hover)] border border-transparent',
  accent:
    'bg-[var(--color-accent-soft)] text-[var(--color-accent)] hover:bg-[var(--color-tint-clay)] border border-transparent',
  danger: 'text-[var(--color-error)] hover:bg-[var(--color-error-bg)] border border-transparent',
};

const SIZE_CLASSES = {
  sm: 'h-8 w-8 rounded-[var(--radius-sm)]',
  md: 'h-9 w-9 rounded-[var(--radius-md)]',
  lg: 'h-11 w-11 rounded-[var(--radius-md)]',
};

export const IconButton = forwardRef(function IconButton(
  {
    label,
    variant = 'ghost',
    size = 'md',
    active = false,
    loading = false,
    disabled = false,
    className,
    children,
    type = 'button',
    ...props
  },
  ref
) {
  const isDisabled = disabled || loading;

  return (
    <motion.button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      disabled={isDisabled}
      aria-pressed={active || undefined}
      whileTap={isDisabled ? undefined : { scale: 0.94 }}
      transition={{ duration: 0.1 }}
      className={cn(
        'vc-focus-ring inline-flex shrink-0 cursor-pointer items-center justify-center transition-colors duration-150',
        'disabled:cursor-not-allowed disabled:opacity-45',
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.ghost,
        SIZE_CLASSES[size] || SIZE_CLASSES.md,
        active &&
          'bg-[var(--color-primary-soft)] text-[var(--color-ink)] ring-1 ring-[var(--color-border-strong)]',
        className
      )}
      {...props}
    >
      {loading ? <Spinner size="xs" tone="current" label={label} /> : children}
    </motion.button>
  );
});

export default IconButton;

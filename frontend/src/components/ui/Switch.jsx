import { useId } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/utils/cn';

export function Switch({
  id,
  checked = false,
  onChange,
  label,
  description,
  disabled = false,
  className,
}) {
  const generatedId = useId();
  const switchId = id || generatedId;

  return (
    <div className={cn('flex items-center justify-between gap-4', className)}>
      {(label || description) && (
        <label
          htmlFor={switchId}
          className={cn(
            'flex flex-col gap-0.5',
            disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
          )}
        >
          {label && <span className="text-sm font-medium text-[var(--color-ink)]">{label}</span>}
          {description && (
            <span className="text-xs leading-relaxed text-[var(--color-muted)]">{description}</span>
          )}
        </label>
      )}
      <button
        id={switchId}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange?.(!checked)}
        className={cn(
          'vc-focus-ring relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border border-transparent p-0.5 transition-colors duration-200',
          checked ? 'bg-[var(--color-primary)]' : 'bg-[var(--color-border-strong)]',
          'disabled:cursor-not-allowed disabled:opacity-55'
        )}
      >
        <motion.span
          layout
          transition={{ type: 'spring', stiffness: 520, damping: 34 }}
          className={cn(
            'pointer-events-none block h-5 w-5 rounded-full bg-white shadow-[var(--shadow-xs)]',
            checked ? 'ml-auto' : 'mr-auto'
          )}
        />
      </button>
    </div>
  );
}

export default Switch;

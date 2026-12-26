import { forwardRef, useId } from 'react';
import { cn } from '@/utils/cn';

export const Radio = forwardRef(function Radio(
  { id, label, description, disabled = false, checked, className, ...props },
  ref
) {
  const generatedId = useId();
  const inputId = id || generatedId;

  return (
    <label
      htmlFor={inputId}
      className={cn(
        'group inline-flex cursor-pointer items-start gap-2.5 select-none',
        disabled && 'cursor-not-allowed opacity-60',
        className
      )}
    >
      <span className="relative mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center">
        <input
          ref={ref}
          id={inputId}
          type="radio"
          checked={checked}
          disabled={disabled}
          className="peer sr-only"
          {...props}
        />
        <span
          aria-hidden="true"
          className={cn(
            'flex h-4.5 w-4.5 items-center justify-center rounded-full border border-[var(--color-border-strong)] bg-[var(--color-surface)] transition-colors duration-150',
            'group-hover:border-[var(--color-ink-secondary)]',
            'peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--color-accent)]/50 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-[var(--color-canvas)]',
            'peer-checked:border-[var(--color-primary)]'
          )}
        >
          {checked && <span className="h-2 w-2 rounded-full bg-[var(--color-primary)]" />}
        </span>
      </span>
      {(label || description) && (
        <span className="flex flex-col gap-0.5">
          {label && <span className="text-sm font-medium text-[var(--color-ink)]">{label}</span>}
          {description && (
            <span className="text-xs leading-relaxed text-[var(--color-muted)]">{description}</span>
          )}
        </span>
      )}
    </label>
  );
});

export function RadioGroup({ label, error, children, className }) {
  return (
    <fieldset className={cn('flex flex-col gap-2.5', className)}>
      {label && (
        <legend className="mb-1 text-xs font-medium tracking-wide text-[var(--color-ink-secondary)]">
          {label}
        </legend>
      )}
      {children}
      {error && (
        <p role="alert" className="text-xs text-[var(--color-error)]">
          {error}
        </p>
      )}
    </fieldset>
  );
}

export default Radio;

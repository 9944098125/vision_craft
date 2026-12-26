import { forwardRef, useId } from 'react';
import { cn } from '@/utils/cn';

export const Select = forwardRef(function Select(
  {
    id,
    label,
    helperText,
    error,
    options = [],
    placeholder,
    required = false,
    disabled = false,
    className,
    selectClassName,
    children,
    ...props
  },
  ref
) {
  const generatedId = useId();
  const selectId = id || generatedId;
  const messageId = error || helperText ? `${selectId}-desc` : undefined;

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <label
          htmlFor={selectId}
          className="text-xs font-medium tracking-wide text-[var(--color-ink-secondary)]"
        >
          {label}
          {required && <span className="ml-0.5 text-[var(--color-error)]">*</span>}
        </label>
      )}
      <select
        ref={ref}
        id={selectId}
        disabled={disabled}
        required={required}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={messageId}
        className={cn(
          'h-10 w-full cursor-pointer rounded-[var(--radius-md)] border bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] transition-colors duration-150',
          'hover:border-[var(--color-border-strong)]',
          'focus:border-[var(--color-accent)] focus:ring-3 focus:ring-[var(--color-accent)]/15 focus:outline-none',
          'disabled:cursor-not-allowed disabled:bg-[var(--color-canvas-subtle)] disabled:text-[var(--color-subtle)]',
          error
            ? 'border-[var(--color-error)] focus:border-[var(--color-error)] focus:ring-[var(--color-error)]/15'
            : 'border-[var(--color-border)]',
          selectClassName
        )}
        {...props}
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.length > 0
          ? options.map((opt) => (
              <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                {opt.label}
              </option>
            ))
          : children}
      </select>
      {(error || helperText) && (
        <p
          id={messageId}
          role={error ? 'alert' : undefined}
          className={cn(
            'text-xs',
            error ? 'text-[var(--color-error)]' : 'text-[var(--color-muted)]'
          )}
        >
          {error || helperText}
        </p>
      )}
    </div>
  );
});

export default Select;

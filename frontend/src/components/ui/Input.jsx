import { forwardRef, useId } from 'react';
import { cn } from '@/utils/cn';

export const Input = forwardRef(function Input(
  {
    id,
    label,
    helperText,
    error,
    leftIcon = null,
    rightElement = null,
    required = false,
    disabled = false,
    className,
    inputClassName,
    ...props
  },
  ref
) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const messageId = error || helperText ? `${inputId}-desc` : undefined;

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <label
          htmlFor={inputId}
          className="text-xs font-medium tracking-wide text-[var(--color-ink-secondary)]"
        >
          {label}
          {required && <span className="ml-0.5 text-[var(--color-error)]">*</span>}
        </label>
      )}
      <div className="relative flex items-center">
        {leftIcon && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-3 inline-flex items-center text-[var(--color-subtle)]"
          >
            {leftIcon}
          </span>
        )}
        <input
          ref={ref}
          id={inputId}
          disabled={disabled}
          required={required}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={messageId}
          className={cn(
            'h-10 w-full rounded-[var(--radius-md)] border bg-[var(--color-surface)] px-3.5 text-sm text-[var(--color-ink)] transition-colors duration-150',
            'placeholder:text-[var(--color-subtle)]',
            'hover:border-[var(--color-border-strong)]',
            'focus:border-[var(--color-accent)] focus:ring-3 focus:ring-[var(--color-accent)]/15 focus:outline-none',
            'disabled:cursor-not-allowed disabled:bg-[var(--color-canvas-subtle)] disabled:text-[var(--color-subtle)]',
            error
              ? 'border-[var(--color-error)] focus:border-[var(--color-error)] focus:ring-[var(--color-error)]/15'
              : 'border-[var(--color-border)]',
            leftIcon && 'pl-9',
            rightElement && 'pr-10',
            inputClassName
          )}
          {...props}
        />
        {rightElement && <div className="absolute right-2 flex items-center">{rightElement}</div>}
      </div>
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

export default Input;

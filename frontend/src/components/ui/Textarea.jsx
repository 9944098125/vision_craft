import { forwardRef, useId } from 'react';
import { cn } from '@/utils/cn';

export const Textarea = forwardRef(function Textarea(
  {
    id,
    label,
    helperText,
    error,
    required = false,
    disabled = false,
    maxLength,
    value,
    rows = 4,
    className,
    textareaClassName,
    ...props
  },
  ref
) {
  const generatedId = useId();
  const textareaId = id || generatedId;
  const messageId = error || helperText ? `${textareaId}-desc` : undefined;
  const currentLength = typeof value === 'string' ? value.length : 0;

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {(label || maxLength) && (
        <div className="flex items-center justify-between gap-2">
          {label && (
            <label
              htmlFor={textareaId}
              className="text-xs font-medium tracking-wide text-[var(--color-ink-secondary)]"
            >
              {label}
              {required && <span className="ml-0.5 text-[var(--color-error)]">*</span>}
            </label>
          )}
          {maxLength && (
            <span className="text-[11px] text-[var(--color-subtle)] tabular-nums">
              {currentLength}/{maxLength}
            </span>
          )}
        </div>
      )}
      <textarea
        ref={ref}
        id={textareaId}
        rows={rows}
        value={value}
        maxLength={maxLength}
        disabled={disabled}
        required={required}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={messageId}
        className={cn(
          'w-full resize-y rounded-[var(--radius-md)] border bg-[var(--color-surface)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--color-ink)] transition-colors duration-150',
          'placeholder:text-[var(--color-subtle)]',
          'hover:border-[var(--color-border-strong)]',
          'focus:border-[var(--color-accent)] focus:ring-3 focus:ring-[var(--color-accent)]/15 focus:outline-none',
          'disabled:cursor-not-allowed disabled:bg-[var(--color-canvas-subtle)] disabled:text-[var(--color-subtle)]',
          error
            ? 'border-[var(--color-error)] focus:border-[var(--color-error)] focus:ring-[var(--color-error)]/15'
            : 'border-[var(--color-border)]',
          textareaClassName
        )}
        {...props}
      />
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

export default Textarea;

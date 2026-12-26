import { forwardRef, useId } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/utils/cn';

export const Checkbox = forwardRef(function Checkbox(
  { id, label, description, error, disabled = false, checked, className, ...props },
  ref
) {
  const generatedId = useId();
  const inputId = id || generatedId;

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <label
        htmlFor={inputId}
        className={cn(
          'group inline-flex cursor-pointer items-start gap-2.5 select-none',
          disabled && 'cursor-not-allowed opacity-60'
        )}
      >
        <span className="relative mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center">
          <input
            ref={ref}
            id={inputId}
            type="checkbox"
            checked={checked}
            disabled={disabled}
            aria-invalid={Boolean(error) || undefined}
            className="peer sr-only"
            {...props}
          />
          <span
            aria-hidden="true"
            className={cn(
              'flex h-4.5 w-4.5 items-center justify-center rounded-[5px] border bg-[var(--color-surface)] transition-colors duration-150',
              'group-hover:border-[var(--color-border-strong)]',
              'peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--color-accent)]/50 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-[var(--color-canvas)]',
              'peer-checked:border-[var(--color-primary)] peer-checked:bg-[var(--color-primary)] peer-checked:text-white',
              error ? 'border-[var(--color-error)]' : 'border-[var(--color-border-strong)]'
            )}
          >
            {checked && <Check className="h-3 w-3 stroke-[2.75]" />}
          </span>
        </span>
        {(label || description) && (
          <span className="flex flex-col gap-0.5">
            {label && <span className="text-sm font-medium text-[var(--color-ink)]">{label}</span>}
            {description && (
              <span className="text-xs leading-relaxed text-[var(--color-muted)]">
                {description}
              </span>
            )}
          </span>
        )}
      </label>
      {error && (
        <p role="alert" className="pl-7 text-xs text-[var(--color-error)]">
          {error}
        </p>
      )}
    </div>
  );
});

export default Checkbox;

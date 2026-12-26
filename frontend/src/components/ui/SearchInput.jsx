import { forwardRef } from 'react';
import { Search, X } from 'lucide-react';
import { cn } from '@/utils/cn';

export const SearchInput = forwardRef(function SearchInput(
  {
    value = '',
    onChange,
    onClear,
    placeholder = 'Search...',
    shortcutHint,
    className,
    inputClassName,
    'aria-label': ariaLabel,
    ...props
  },
  ref
) {
  const handleKeyDown = (event) => {
    if (event.key === 'Escape' && value) {
      event.preventDefault();
      if (onClear) {
        onClear();
      } else {
        onChange?.({ target: { value: '' } });
      }
    }
    props.onKeyDown?.(event);
  };

  return (
    <div className={cn('relative flex items-center', className)}>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--color-subtle)]"
      />
      <input
        ref={ref}
        type="search"
        value={value}
        onChange={onChange}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        aria-label={ariaLabel || placeholder}
        className={cn(
          'h-10 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] pr-10 pl-9 text-sm text-[var(--color-ink)] transition-colors duration-150',
          'placeholder:text-[var(--color-subtle)]',
          'hover:border-[var(--color-border-strong)]',
          'focus:border-[var(--color-accent)] focus:ring-3 focus:ring-[var(--color-accent)]/15 focus:outline-none',
          '[&::-webkit-search-cancel-button]:hidden',
          inputClassName
        )}
        {...props}
      />
      {value ? (
        <button
          type="button"
          onClick={() => (onClear ? onClear() : onChange?.({ target: { value: '' } }))}
          aria-label="Clear search"
          className="vc-focus-ring absolute right-2 inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-[var(--color-subtle)] transition hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-ink)]"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      ) : (
        shortcutHint && (
          <kbd className="pointer-events-none absolute right-2.5 hidden rounded border border-[var(--color-border)] bg-[var(--color-canvas)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--color-subtle)] sm:inline-block">
            {shortcutHint}
          </kbd>
        )
      )}
    </div>
  );
});

export default SearchInput;

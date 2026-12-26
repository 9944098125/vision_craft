import {
  Children,
  forwardRef,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/utils/cn';

function extractOptionsFromChildren(children) {
  const result = [];
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    if (child.type === 'option') {
      result.push({
        value: child.props.value ?? '',
        label: child.props.children ?? String(child.props.value ?? ''),
        disabled: Boolean(child.props.disabled),
      });
    } else if (child.props?.children) {
      result.push(...extractOptionsFromChildren(child.props.children));
    }
  });
  return result;
}

export const Select = forwardRef(function Select(
  {
    id,
    name,
    label,
    helperText,
    error,
    options = [],
    placeholder,
    value,
    defaultValue,
    onChange,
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
  const labelId = `${selectId}-label`;
  const listboxId = `${selectId}-listbox`;
  const messageId = error || helperText ? `${selectId}-desc` : undefined;

  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const optionRefs = useRef([]);

  const normalizedOptions = useMemo(() => {
    if (options.length > 0) return options;
    return extractOptionsFromChildren(children);
  }, [options, children]);

  const optionsRef = useRef(normalizedOptions);
  optionsRef.current = normalizedOptions;

  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(
    defaultValue ?? (placeholder ? '' : (normalizedOptions[0]?.value ?? ''))
  );
  const currentValue = isControlled ? value : internalValue;
  const currentValueRef = useRef(currentValue);
  currentValueRef.current = currentValue;

  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [menuStyle, setMenuStyle] = useState({ top: 0, left: 0, width: 0, placement: 'bottom' });

  const selectedOption = normalizedOptions.find(
    (opt) => String(opt.value) === String(currentValue)
  );
  const displayText = selectedOption ? selectedOption.label : placeholder || 'Select an option';

  const updateMenuPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const opts = optionsRef.current;
    const rect = trigger.getBoundingClientRect();
    const estimatedHeight = Math.min(248, Math.max(48, opts.length * 38 + 12));
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const shouldFlip = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
    const minWidth = Math.max(rect.width, 160);
    const maxLeft = Math.max(8, window.innerWidth - minWidth - 8);
    const left = Math.min(Math.max(8, rect.left), maxLeft);

    setMenuStyle({
      top: shouldFlip ? undefined : rect.bottom + 6,
      bottom: shouldFlip ? window.innerHeight - rect.top + 6 : undefined,
      left,
      width: minWidth,
      placement: shouldFlip ? 'top' : 'bottom',
      maxHeight: Math.max(140, Math.min(256, (shouldFlip ? spaceAbove : spaceBelow) - 16)),
    });
  }, []);

  useLayoutEffect(() => {
    if (!open) return undefined;
    updateMenuPosition();
    const opts = optionsRef.current;
    const selectedIdx = opts.findIndex(
      (opt) => String(opt.value) === String(currentValueRef.current) && !opt.disabled
    );
    const firstEnabled = opts.findIndex((opt) => !opt.disabled);
    setActiveIndex(selectedIdx >= 0 ? selectedIdx : firstEnabled);

    const handleScrollOrResize = () => updateMenuPosition();
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);
    return () => {
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [open, updateMenuPosition]);

  useEffect(() => {
    if (!open) return undefined;
    const handlePointerDown = (e) => {
      if (triggerRef.current?.contains(e.target) || menuRef.current?.contains(e.target)) {
        return;
      }
      setOpen(false);
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleEscape, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleEscape, true);
    };
  }, [open]);

  useEffect(() => {
    if (open && activeIndex >= 0) {
      optionRefs.current[activeIndex]?.scrollIntoView?.({ block: 'nearest' });
    }
  }, [open, activeIndex]);

  const emitSelection = (nextVal) => {
    if (!isControlled) setInternalValue(nextVal);
    onChange?.({
      target: { value: nextVal, name: name || '', id: selectId },
      currentTarget: { value: nextVal, name: name || '', id: selectId },
    });
    setOpen(false);
    triggerRef.current?.focus();
  };

  const moveActive = (delta) => {
    const len = normalizedOptions.length;
    if (len === 0) return;
    let next = activeIndex;
    for (let i = 0; i < len; i += 1) {
      next = (next + delta + len) % len;
      if (!normalizedOptions[next]?.disabled) {
        setActiveIndex(next);
        return;
      }
    }
  };

  const handleKeyDown = (e) => {
    if (disabled) return;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      moveActive(1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      moveActive(-1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      setActiveIndex(normalizedOptions.findIndex((o) => !o.disabled));
    } else if (e.key === 'End') {
      e.preventDefault();
      for (let i = normalizedOptions.length - 1; i >= 0; i -= 1) {
        if (!normalizedOptions[i]?.disabled) {
          setActiveIndex(i);
          break;
        }
      }
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const target = normalizedOptions[activeIndex];
      if (target && !target.disabled) emitSelection(target.value);
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  return (
    <div className={cn('relative flex flex-col gap-1.5', className)}>
      {label && (
        <label
          id={labelId}
          htmlFor={selectId}
          onClick={(e) => {
            e.preventDefault();
            if (!disabled) {
              triggerRef.current?.focus();
              setOpen((prev) => !prev);
            }
          }}
          className="cursor-pointer text-xs font-medium tracking-wide text-[var(--color-ink-secondary)]"
        >
          {label}
          {required && <span className="ml-0.5 text-[var(--color-error)]">*</span>}
        </label>
      )}

      {/* Hidden native select keeps FormData, required validation, and label-based tests compatible */}
      <select
        ref={ref}
        id={selectId}
        name={name}
        value={currentValue ?? ''}
        onChange={onChange || (() => {})}
        disabled={disabled}
        required={required}
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only pointer-events-none"
        {...props}
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {normalizedOptions.map((opt) => (
          <option key={String(opt.value)} value={opt.value} disabled={opt.disabled}>
            {opt.label}
          </option>
        ))}
      </select>

      {/* Themed Custom Trigger Button */}
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-labelledby={label ? labelId : undefined}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={messageId}
        disabled={disabled}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
        className={cn(
          'vc-focus-ring flex h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-[var(--radius-md)] border bg-[var(--color-surface)] px-3 text-left text-sm transition-colors duration-150',
          'hover:border-[var(--color-border-strong)]',
          open && 'border-[var(--color-accent)] ring-3 ring-[var(--color-accent)]/15',
          'disabled:cursor-not-allowed disabled:bg-[var(--color-canvas-subtle)] disabled:text-[var(--color-subtle)]',
          error
            ? 'border-[var(--color-error)] focus:border-[var(--color-error)] focus:ring-[var(--color-error)]/15'
            : !open && 'border-[var(--color-border)]',
          selectedOption ? 'text-[var(--color-ink)]' : 'text-[var(--color-subtle)]',
          selectClassName
        )}
      >
        <span className="min-w-0 flex-1 truncate">{displayText}</span>
        <ChevronDown
          className={cn(
            'h-4 w-4 shrink-0 text-[var(--color-muted)] transition-transform duration-150',
            open && 'rotate-180 text-[var(--color-accent)]'
          )}
          aria-hidden="true"
        />
      </button>

      {/* Portal-rendered Themed Popover Listbox (never clipped by modals/sidebars) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && (
              <motion.ul
                ref={menuRef}
                id={listboxId}
                role="listbox"
                aria-labelledby={label ? labelId : undefined}
                initial={{ opacity: 0, y: menuStyle.placement === 'top' ? 6 : -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: menuStyle.placement === 'top' ? 4 : -4, scale: 0.98 }}
                transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                style={{
                  position: 'fixed',
                  top: menuStyle.top !== undefined ? `${menuStyle.top}px` : undefined,
                  bottom: menuStyle.bottom !== undefined ? `${menuStyle.bottom}px` : undefined,
                  left: `${menuStyle.left}px`,
                  width: `${menuStyle.width}px`,
                  maxHeight: `${menuStyle.maxHeight}px`,
                }}
                className="z-[100] overflow-y-auto rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-1.5 shadow-[var(--shadow-lg)]"
              >
                {normalizedOptions.length === 0 ? (
                  <li className="px-3 py-2 text-xs text-[var(--color-muted)]">No options</li>
                ) : (
                  normalizedOptions.map((opt, idx) => {
                    const isSelected = String(opt.value) === String(currentValue);
                    const isActive = idx === activeIndex;
                    return (
                      <li
                        key={`${String(opt.value)}-${idx}`}
                        ref={(el) => {
                          optionRefs.current[idx] = el;
                        }}
                        role="option"
                        aria-selected={isSelected}
                        aria-disabled={opt.disabled || undefined}
                        onMouseEnter={() => !opt.disabled && setActiveIndex(idx)}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => !opt.disabled && emitSelection(opt.value)}
                        className={cn(
                          'flex cursor-pointer items-center justify-between gap-2 rounded-[var(--radius-md)] px-2.5 py-2 text-sm transition-colors duration-100',
                          opt.disabled && 'cursor-not-allowed opacity-45',
                          isSelected
                            ? 'bg-[var(--color-accent-soft)] font-semibold text-[var(--color-accent)]'
                            : isActive
                              ? 'bg-[var(--color-primary-soft)] text-[var(--color-ink)]'
                              : 'text-[var(--color-ink)] hover:bg-[var(--color-primary-soft)]'
                        )}
                      >
                        <span className="min-w-0 flex-1 truncate">{opt.label}</span>
                        {isSelected && (
                          <Check
                            className="h-3.5 w-3.5 shrink-0 text-[var(--color-accent)]"
                            aria-hidden="true"
                          />
                        )}
                      </li>
                    );
                  })
                )}
              </motion.ul>
            )}
          </AnimatePresence>,
          document.body
        )}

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

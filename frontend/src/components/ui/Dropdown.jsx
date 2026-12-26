import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { DROPDOWN_TRANSITION } from '@/constants/motion';
import { cn } from '@/utils/cn';

export function Dropdown({
  trigger,
  items = [],
  align = 'right',
  widthClass = 'w-52',
  className,
  children,
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleTriggerClick = (event) => {
    event.stopPropagation();
    setOpen((prev) => !prev);
  };

  return (
    <div ref={containerRef} className={cn('relative inline-flex', className)}>
      <div onClick={handleTriggerClick} className="inline-flex">
        {typeof trigger === 'function' ? trigger({ open }) : trigger}
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            {...DROPDOWN_TRANSITION}
            className={cn(
              'absolute top-full z-40 mt-1.5 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-1.5 shadow-[var(--shadow-lg)]',
              align === 'left' ? 'left-0' : 'right-0',
              widthClass
            )}
          >
            {children
              ? typeof children === 'function'
                ? children({ close: () => setOpen(false) })
                : children
              : items.map((item, index) => {
                  if (item.divider) {
                    return (
                      <div
                        key={`divider-${index}`}
                        role="separator"
                        className="my-1 h-px bg-[var(--color-border)]"
                      />
                    );
                  }

                  return (
                    <button
                      key={item.id || item.label}
                      type="button"
                      role="menuitem"
                      disabled={item.disabled}
                      onClick={(event) => {
                        event.stopPropagation();
                        setOpen(false);
                        item.onClick?.();
                      }}
                      className={cn(
                        'vc-focus-ring flex w-full cursor-pointer items-center gap-2.5 rounded-[var(--radius-md)] px-2.5 py-2 text-left text-sm transition-colors duration-150',
                        'disabled:cursor-not-allowed disabled:opacity-45',
                        item.danger
                          ? 'text-[var(--color-error)] hover:bg-[var(--color-error-bg)]'
                          : 'text-[var(--color-ink-secondary)] hover:bg-[var(--color-canvas-subtle)] hover:text-[var(--color-ink)]'
                      )}
                    >
                      {item.icon && (
                        <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center opacity-80">
                          {item.icon}
                        </span>
                      )}
                      <span className="flex-1 truncate">{item.label}</span>
                      {item.shortcut && (
                        <kbd className="text-[10px] text-[var(--color-subtle)]">
                          {item.shortcut}
                        </kbd>
                      )}
                    </button>
                  );
                })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default Dropdown;

import { useId } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/utils/cn';

export function Tabs({
  tabs = [],
  activeTab,
  onChange,
  variant = 'pill',
  ariaLabel = 'Tabs',
  className,
}) {
  const groupId = useId();

  const handleKeyDown = (event, index) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const delta = event.key === 'ArrowRight' ? 1 : -1;
    const nextIndex = (index + delta + tabs.length) % tabs.length;
    onChange?.(tabs[nextIndex].id);
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        variant === 'pill'
          ? 'inline-flex flex-wrap items-center gap-1 rounded-[var(--radius-lg)] bg-[var(--color-canvas-subtle)] p-1'
          : 'flex items-center gap-5 border-b border-[var(--color-border)]',
        className
      )}
    >
      {tabs.map((tab, index) => {
        const isActive = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange?.(tab.id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cn(
              'vc-focus-ring relative inline-flex cursor-pointer items-center gap-1.5 font-medium whitespace-nowrap transition-colors duration-150',
              variant === 'pill'
                ? cn(
                    'rounded-[var(--radius-md)] px-3 py-1.5 text-xs sm:text-sm',
                    isActive
                      ? 'text-[var(--color-ink)]'
                      : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                  )
                : cn(
                    'pb-3 text-sm',
                    isActive
                      ? 'text-[var(--color-ink)]'
                      : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                  )
            )}
          >
            {isActive && variant === 'pill' && (
              <motion.span
                layoutId={`tab-pill-${groupId}`}
                transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                className="absolute inset-0 rounded-[var(--radius-md)] bg-[var(--color-surface)] shadow-[var(--shadow-xs)]"
              />
            )}
            {isActive && variant === 'underline' && (
              <motion.span
                layoutId={`tab-line-${groupId}`}
                transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                className="absolute right-0 bottom-0 left-0 h-0.5 rounded-full bg-[var(--color-accent)]"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {tab.icon}
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span className="rounded-full bg-[var(--color-primary-soft)] px-1.5 py-0.5 text-[10px] text-[var(--color-muted)] tabular-nums">
                  {tab.count}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export default Tabs;

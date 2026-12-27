import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { MOTION_EASE, OVERLAY_TRANSITION } from '@/constants/motion';
import { cn } from '@/utils/cn';
import { IconButton } from './IconButton';

const DRAWER_VARIANTS = {
  left: {
    container: 'inset-y-0 left-0 w-full max-w-xs border-r',
    initial: { x: '-100%' },
    animate: { x: 0 },
    exit: { x: '-100%' },
  },
  right: {
    container: 'inset-y-0 right-0 w-full max-w-sm border-l',
    initial: { x: '100%' },
    animate: { x: 0 },
    exit: { x: '100%' },
  },
  bottom: {
    container: 'inset-x-0 bottom-0 max-h-[82vh] rounded-t-[var(--radius-2xl)] border-t',
    initial: { y: '100%' },
    animate: { y: 0 },
    exit: { y: '100%' },
  },
};

export function Drawer({
  open = false,
  onClose,
  side = 'right',
  title,
  showCloseButton = true,
  className,
  children,
}) {
  const titleId = useId();
  const variant = DRAWER_VARIANTS[side] || DRAWER_VARIANTS.right;
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onCloseRef.current?.();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const portalTarget = typeof document !== 'undefined' ? document.body : null;
  if (!portalTarget) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50">
          <motion.div
            aria-hidden="true"
            onClick={onClose}
            {...OVERLAY_TRANSITION}
            className="fixed inset-0 bg-[var(--color-ink)]/35 backdrop-blur-[2px]"
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? titleId : undefined}
            initial={variant.initial}
            animate={variant.animate}
            exit={variant.exit}
            transition={{ duration: 0.24, ease: MOTION_EASE }}
            className={cn(
              'fixed z-10 flex flex-col border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-lg)]',
              variant.container,
              className
            )}
          >
            {(title || showCloseButton) && (
              <div className="flex items-center justify-between gap-3 border-b border-[var(--color-border)] px-5 py-4">
                {title ? (
                  <h2 id={titleId} className="text-base font-semibold text-[var(--color-ink)]">
                    {title}
                  </h2>
                ) : (
                  <span />
                )}
                {showCloseButton && (
                  <IconButton label="Close panel" size="sm" onClick={onClose}>
                    <X className="h-4 w-4" aria-hidden="true" />
                  </IconButton>
                )}
              </div>
            )}
            <div className="flex-1 overflow-y-auto">{children}</div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>,
    portalTarget
  );
}

export default Drawer;

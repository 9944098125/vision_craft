import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';
import { NOTIFICATION_TYPES } from '@/constants/app';
import { cn } from '@/utils/cn';

const TYPE_STYLES = {
  [NOTIFICATION_TYPES.INFO]: {
    icon: Info,
    wrapper: 'border-[var(--color-info-border)] bg-[var(--color-surface)]',
    iconColor: 'text-[var(--color-info)]',
  },
  [NOTIFICATION_TYPES.SUCCESS]: {
    icon: CheckCircle2,
    wrapper: 'border-[var(--color-success-border)] bg-[var(--color-surface)]',
    iconColor: 'text-[var(--color-success)]',
  },
  [NOTIFICATION_TYPES.WARNING]: {
    icon: TriangleAlert,
    wrapper: 'border-[var(--color-warning-border)] bg-[var(--color-surface)]',
    iconColor: 'text-[var(--color-warning)]',
  },
  [NOTIFICATION_TYPES.ERROR]: {
    icon: AlertCircle,
    wrapper: 'border-[var(--color-error-border)] bg-[var(--color-surface)]',
    iconColor: 'text-[var(--color-error)]',
  },
};

export function Toast({
  id,
  type = NOTIFICATION_TYPES.INFO,
  title,
  message,
  duration,
  actionLabel,
  onAction,
  onDismiss,
}) {
  const config = TYPE_STYLES[type] || TYPE_STYLES[NOTIFICATION_TYPES.INFO];
  const Icon = config.icon;

  useEffect(() => {
    if (!duration || !onDismiss) return undefined;
    const timer = setTimeout(() => onDismiss(id), duration);
    return () => clearTimeout(timer);
  }, [id, duration, onDismiss]);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.98 }}
      transition={{ duration: 0.18 }}
      role={type === NOTIFICATION_TYPES.ERROR ? 'alert' : 'status'}
      aria-live={type === NOTIFICATION_TYPES.ERROR ? 'assertive' : 'polite'}
      className={cn(
        'pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-[var(--radius-xl)] border p-3.5 shadow-[var(--shadow-lg)]',
        config.wrapper
      )}
    >
      <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', config.iconColor)} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title && <p className="text-sm font-semibold text-[var(--color-ink)]">{title}</p>}
        <p className="text-xs leading-relaxed text-[var(--color-muted)]">{message}</p>
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={() => onAction(id)}
            className="vc-focus-ring mt-2 cursor-pointer rounded text-xs font-semibold text-[var(--color-accent)] underline-offset-2 transition hover:underline"
          >
            {actionLabel}
          </button>
        )}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={() => onDismiss(id)}
          aria-label="Dismiss notification"
          className="vc-focus-ring cursor-pointer rounded-[var(--radius-sm)] p-1 text-[var(--color-subtle)] transition hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-ink)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </motion.div>
  );
}

export default Toast;

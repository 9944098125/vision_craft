import { AlertTriangle, CheckCircle2, CloudOff, Loader2, RefreshCw } from 'lucide-react';
import { cn } from '@/utils/cn';

const STATUS_CONFIG = Object.freeze({
  saved: {
    label: 'All changes saved',
    icon: CheckCircle2,
    className:
      'text-[var(--color-success)] bg-[var(--color-success-bg)] border-[var(--color-success-border)]',
  },
  unsaved: {
    label: 'Unsaved changes',
    icon: RefreshCw,
    className:
      'text-[var(--color-warning)] bg-[var(--color-warning-bg)] border-[var(--color-warning-border)]',
  },
  saving: {
    label: 'Saving...',
    icon: Loader2,
    spin: true,
    className:
      'text-[var(--color-info)] bg-[var(--color-info-bg)] border-[var(--color-info-border)]',
  },
  error: {
    label: 'Save failed',
    icon: AlertTriangle,
    className:
      'text-[var(--color-error)] bg-[var(--color-error-bg)] border-[var(--color-error-border)]',
  },
  offline: {
    label: "You're offline",
    icon: CloudOff,
    className:
      'text-[var(--color-warning)] bg-[var(--color-warning-bg)] border-[var(--color-warning-border)]',
  },
  conflict: {
    label: 'Changes need attention',
    icon: AlertTriangle,
    className:
      'text-[var(--color-error)] bg-[var(--color-error-bg)] border-[var(--color-error-border)]',
  },
  recovering: {
    label: 'Recovering changes...',
    icon: Loader2,
    spin: true,
    className:
      'text-[var(--color-info)] bg-[var(--color-info-bg)] border-[var(--color-info-border)]',
  },
});

export function SaveStatusIndicator({
  status = 'saved',
  lastSavedAt,
  onRetry,
  onResolveConflict,
  className = '',
}) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.saved;
  const Icon = cfg.icon;
  const timeLabel = lastSavedAt
    ? new Date(lastSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null;

  const clickable = status === 'error' || status === 'conflict';
  const handleClick = () => {
    if (status === 'error') onRetry?.();
    else if (status === 'conflict') onResolveConflict?.();
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn('inline-flex shrink-0 items-center gap-1.5', className)}
    >
      {clickable ? (
        <button
          type="button"
          onClick={handleClick}
          aria-label={`${cfg.label}. Click to resolve.`}
          title={`${cfg.label} — click to resolve`}
          className={cn(
            'vc-focus-ring inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap transition hover:opacity-85 md:px-2.5',
            cfg.className
          )}
        >
          <Icon className={cn('h-3 w-3 shrink-0', cfg.spin && 'animate-spin')} aria-hidden="true" />
          <span className="hidden md:inline">{cfg.label}</span>
          <span className="hidden underline md:inline">
            {status === 'error' ? 'Retry' : 'Review'}
          </span>
        </button>
      ) : (
        <span
          title={timeLabel && status === 'saved' ? `Last saved at ${timeLabel}` : cfg.label}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap md:px-2.5',
            cfg.className
          )}
        >
          <Icon className={cn('h-3 w-3 shrink-0', cfg.spin && 'animate-spin')} aria-hidden="true" />
          <span className="sr-only md:not-sr-only">{cfg.label}</span>
          {status === 'saved' && timeLabel && (
            <span className="hidden opacity-75 tabular-nums xl:inline">&middot; {timeLabel}</span>
          )}
        </span>
      )}
    </div>
  );
}

export default SaveStatusIndicator;

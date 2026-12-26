import { History, RotateCcw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui';

export function DraftRecoveryBanner({ draft, onRecover, onDiscard }) {
  if (!draft) return null;
  const savedTime = draft.updatedAt
    ? new Date(draft.updatedAt).toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'a previous session';

  return (
    <div
      role="region"
      aria-label="Draft recovery"
      className="z-20 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] px-4 py-2 text-xs text-[var(--color-ink)]"
    >
      <div className="flex items-center gap-2">
        <History className="h-4 w-4 shrink-0 text-[var(--color-warning)]" aria-hidden="true" />
        <span>
          <strong>Unsaved changes from your previous session were found</strong> (saved locally{' '}
          {savedTime}, {draft.document?.elements?.length || 0} elements).
        </span>
      </div>

      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          leftIcon={<Trash2 className="h-3.5 w-3.5" />}
          onClick={onDiscard}
        >
          Discard draft
        </Button>
        <Button
          type="button"
          variant="primary"
          size="sm"
          leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
          onClick={onRecover}
        >
          Recover changes
        </Button>
      </div>
    </div>
  );
}

export default DraftRecoveryBanner;

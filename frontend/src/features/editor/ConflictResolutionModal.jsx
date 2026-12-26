import { AlertTriangle, Download, History, Save } from 'lucide-react';
import { Button, Modal } from '@/components/ui';

export function ConflictResolutionModal({
  open,
  conflictInfo,
  localVersion,
  loading = false,
  onClose,
  onLoadServerVersion,
  onKeepLocalChanges,
  onReviewRevisions,
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title="This board changed elsewhere"
      description="Another tab, session, or offline edit advanced the server version before your changes could be saved."
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            leftIcon={<History className="h-3.5 w-3.5" />}
            onClick={onReviewRevisions}
          >
            Review versions
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={loading}
              leftIcon={<Download className="h-3.5 w-3.5" />}
              onClick={onLoadServerVersion}
            >
              Load latest server
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              loading={loading}
              leftIcon={<Save className="h-3.5 w-3.5" />}
              onClick={onKeepLocalChanges}
            >
              Keep my local changes
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-3 text-sm text-[var(--color-muted)]">
        <div className="flex items-start gap-2.5 rounded-[var(--radius-lg)] border border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] p-3 text-xs text-[var(--color-ink)]">
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-warning)]"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold">Manual conflict resolution required</p>
            <p className="mt-1 opacity-85">
              Your local changes are based on version <strong>v{localVersion}</strong>
              {conflictInfo?.serverVersion
                ? `, while the server is now at v${conflictInfo.serverVersion}.`
                : '.'}{' '}
              Automatic merging is disabled so no element IDs, ordering, or image links are lost.
            </p>
          </div>
        </div>

        <ul className="space-y-1.5 text-xs leading-relaxed">
          <li>
            <strong className="text-[var(--color-ink)]">Load latest server:</strong> Discards your
            conflicting local edits and loads the latest saved board.
          </li>
          <li>
            <strong className="text-[var(--color-ink)]">Keep my local changes:</strong> Creates a
            safety checkpoint of the current server board first, then saves your local version.
          </li>
        </ul>
      </div>
    </Modal>
  );
}

export default ConflictResolutionModal;

import { useState } from 'react';
import { Clock, Eye, RotateCcw } from 'lucide-react';
import {
  Badge,
  Button,
  ConfirmDialog,
  Drawer,
  EmptyState,
  ErrorState,
  Modal,
  Spinner,
} from '@/components/ui';
import { TemplatePreviewCanvas } from '@/features/templates/TemplatePreviewCanvas';

const SOURCE_LABELS = Object.freeze({
  autosave: 'Autosave',
  manual_save: 'Manual save',
  template_apply: 'Template applied',
  conflict_resolution: 'Conflict resolved',
  restore: 'Restored',
  checkpoint: 'Checkpoint',
});

export function RevisionHistoryDrawer({
  open,
  revisions = [],
  meta,
  currentVersion = 1,
  loading = false,
  error = null,
  previewData = null,
  loadingPreview = false,
  restoring = false,
  onClose,
  onLoadMore,
  onRetry,
  onPreviewRevision,
  onClearPreview,
  onRestoreRevision,
}) {
  const [restoreTarget, setRestoreTarget] = useState(null);

  const buildPreviewElements = (snapshot) =>
    (snapshot?.elements || []).map((el) => ({
      id: el.id,
      type: el.type,
      x: el.x,
      y: el.y,
      width: el.width,
      height: el.height,
      rotation: el.rotation || 0,
      zIndex: el.zIndex || 0,
      backgroundColor: el.styles?.backgroundColor || 'transparent',
      borderRadius: el.styles?.borderRadius || 0,
      color: el.styles?.color || '#1C1917',
      text: el.type === 'text' ? String(el.content?.text || '').slice(0, 36) : '',
      fontSize: el.styles?.fontSize || 24,
      stickerKey: el.content?.stickerKey || null,
      shapeKind: el.content?.shapeKind || null,
    }));

  return (
    <>
      <Drawer open={open} onClose={onClose} side="right" title="Revision history">
        <div className="flex h-full flex-col gap-4 p-4">
          <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2.5 text-xs">
            <p className="font-semibold text-[var(--color-ink)]">
              Current version: <span className="tabular-nums">v{currentVersion}</span>
            </p>
            <p className="mt-0.5 text-[var(--color-muted)]">
              Up to the latest 50 checkpoints are stored per board. Restoring creates a safety
              checkpoint first.
            </p>
          </div>

          {error ? (
            <ErrorState title="Could not load history" message={error} onRetry={onRetry} />
          ) : loading && revisions.length === 0 ? (
            <div className="flex flex-1 items-center justify-center py-12">
              <Spinner size="md" tone="accent" label="Loading revisions" />
            </div>
          ) : revisions.length === 0 ? (
            <EmptyState
              icon={<Clock className="h-6 w-6" />}
              title="No revisions saved yet"
              description="Make a change and save (or wait for autosave) to create your first checkpoint."
            />
          ) : (
            <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
              {revisions.map((rev) => {
                const isCurrent = rev.documentVersion === currentVersion;
                const formattedTime = new Date(rev.createdAt).toLocaleString([], {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                });

                return (
                  <div
                    key={rev._id}
                    className="space-y-2 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-bold text-[var(--color-ink)] tabular-nums">
                            #{rev.revisionNumber} &middot; v{rev.documentVersion}
                          </span>
                          <Badge variant={isCurrent ? 'success' : 'neutral'} size="sm">
                            {isCurrent ? 'Current' : SOURCE_LABELS[rev.source] || rev.source}
                          </Badge>
                        </div>
                        <p className="mt-1 text-[11px] text-[var(--color-muted)]">
                          {formattedTime}
                        </p>
                      </div>
                    </div>

                    {rev.summary && (
                      <p className="text-xs text-[var(--color-ink-secondary)]">{rev.summary}</p>
                    )}

                    <div className="flex items-center gap-2 pt-1">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        className="flex-1"
                        leftIcon={<Eye className="h-3.5 w-3.5" />}
                        onClick={() => onPreviewRevision?.(rev._id)}
                      >
                        Preview
                      </Button>
                      {!isCurrent && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                          onClick={() => setRestoreTarget(rev)}
                        >
                          Restore
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}

              {meta?.hasNextPage && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="w-full"
                  loading={loading}
                  onClick={onLoadMore}
                >
                  Load older revisions
                </Button>
              )}
            </div>
          )}
        </div>
      </Drawer>

      {/* Read-only Historical Revision Preview Modal */}
      <Modal
        open={Boolean(previewData || loadingPreview)}
        onClose={onClearPreview}
        size="xl"
        title={
          previewData?.revision
            ? `Historical Revision #${previewData.revision.revisionNumber} (v${previewData.revision.documentVersion})`
            : 'Loading revision preview...'
        }
        description={
          previewData?.revision
            ? `Read-only historical snapshot from ${new Date(previewData.revision.createdAt).toLocaleString()}. Opening this preview does not alter your current board.`
            : undefined
        }
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClearPreview}>
              Close
            </Button>
            {previewData?.revision && previewData.revision.documentVersion !== currentVersion && (
              <Button
                type="button"
                variant="primary"
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                onClick={() => setRestoreTarget(previewData.revision)}
              >
                Restore this revision
              </Button>
            )}
          </div>
        }
      >
        {loadingPreview || !previewData?.snapshot ? (
          <div className="flex min-h-[260px] items-center justify-center">
            <Spinner size="lg" tone="accent" label="Loading snapshot" />
          </div>
        ) : (
          <div className="space-y-3">
            {previewData.removedAssetCount > 0 && (
              <p className="rounded-[var(--radius-md)] border border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] px-3 py-2 text-xs text-[var(--color-ink)]">
                {previewData.removedAssetCount}{' '}
                {previewData.removedAssetCount === 1 ? 'image asset' : 'image assets'} from this
                revision are no longer in your Media Library and will display as placeholders if
                restored.
              </p>
            )}
            <div className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)] shadow-[var(--shadow-sm)]">
              <TemplatePreviewCanvas
                canvasSize={{
                  width: previewData.snapshot.canvasSettings?.width || 1600,
                  height: previewData.snapshot.canvasSettings?.height || 1200,
                  backgroundColor:
                    previewData.snapshot.canvasSettings?.backgroundColor || '#F7F5F0',
                }}
                previewElements={buildPreviewElements(previewData.snapshot)}
              />
            </div>
          </div>
        )}
      </Modal>

      {/* Restore Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(restoreTarget)}
        onClose={() => setRestoreTarget(null)}
        onConfirm={async () => {
          if (!restoreTarget) return;
          const id = restoreTarget._id;
          setRestoreTarget(null);
          await onRestoreRevision?.(id);
        }}
        loading={restoring}
        variant="default"
        title="Restore this revision?"
        description="Your current board will be saved as a checkpoint before this revision becomes the current version."
        confirmLabel="Restore revision"
      />
    </>
  );
}

export default RevisionHistoryDrawer;

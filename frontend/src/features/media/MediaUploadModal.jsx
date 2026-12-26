import { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, RotateCw, Trash2, UploadCloud, X } from 'lucide-react';
import { Badge, Button, IconButton, Modal, Progress } from '@/components/ui';
import { uploadMediaRequest } from '@/services/mediaService';
import { cn } from '@/utils/cn';
import {
  MAX_UPLOAD_FILES,
  MAX_UPLOAD_SIZE_MB,
  formatBytes,
  validateUploadFile,
} from './mediaUtils';

const STATUS_BADGE = {
  pending: { label: 'Pending', variant: 'neutral' },
  uploading: { label: 'Uploading', variant: 'info' },
  completed: { label: 'Completed', variant: 'success' },
  failed: { label: 'Failed', variant: 'error' },
  cancelled: { label: 'Cancelled', variant: 'warning' },
};

export function MediaUploadModal({ open, onClose, onUploaded }) {
  const [queue, setQueue] = useState([]);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [batchProgress, setBatchProgress] = useState(0);
  const [globalError, setGlobalError] = useState('');
  const fileInputRef = useRef(null);
  const abortRef = useRef(null);
  const queueRef = useRef([]);

  useEffect(() => {
    queueRef.current = queue;
  }, [queue]);

  // Clean up object URLs on unmount to avoid memory leaks
  useEffect(() => {
    return () => {
      for (const entry of queueRef.current) {
        if (entry.previewUrl) URL.revokeObjectURL(entry.previewUrl);
      }
    };
  }, []);

  const clearQueue = () => {
    for (const entry of queueRef.current) {
      if (entry.previewUrl) URL.revokeObjectURL(entry.previewUrl);
    }
    setQueue([]);
    setBatchProgress(0);
    setGlobalError('');
  };

  const handleClose = () => {
    if (uploading) {
      abortRef.current?.abort();
    }
    clearQueue();
    onClose?.();
  };

  const addFiles = (fileList) => {
    const incoming = Array.from(fileList || []);
    if (!incoming.length) return;
    setGlobalError('');

    const availableSlots = Math.max(0, MAX_UPLOAD_FILES - queue.length);
    if (incoming.length > availableSlots) {
      setGlobalError(`You can upload at most ${MAX_UPLOAD_FILES} images per batch.`);
    }

    const toAdd = incoming.slice(0, availableSlots).map((file) => {
      const validationError = validateUploadFile(file);
      return {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        name: file.name,
        size: file.size,
        previewUrl: validationError ? null : URL.createObjectURL(file),
        status: validationError ? 'failed' : 'pending',
        error: validationError || '',
      };
    });

    setQueue((prev) => [...prev, ...toAdd]);
  };

  const removeEntry = (id) => {
    setQueue((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  };

  const runUpload = async (targetStatuses = ['pending', 'failed', 'cancelled']) => {
    const eligible = queue.filter(
      (item) => targetStatuses.includes(item.status) && !validateUploadFile(item.file)
    );
    if (!eligible.length || uploading) return;

    setUploading(true);
    setBatchProgress(0);
    setGlobalError('');

    const eligibleIds = new Set(eligible.map((item) => item.id));
    setQueue((prev) =>
      prev.map((item) =>
        eligibleIds.has(item.id) ? { ...item, status: 'uploading', error: '' } : item
      )
    );

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await uploadMediaRequest(
        eligible.map((item) => item.file),
        {
          signal: controller.signal,
          onUploadProgress: (progressEvent) => {
            if (progressEvent.total) {
              const pct = Math.min(
                100,
                Math.round((progressEvent.loaded / progressEvent.total) * 100)
              );
              setBatchProgress(pct);
            }
          },
        }
      );

      setBatchProgress(100);
      setQueue((prev) =>
        prev.map((item) =>
          eligibleIds.has(item.id) ? { ...item, status: 'completed', error: '' } : item
        )
      );
      onUploaded?.(response.data);
    } catch (error) {
      const isCancelled =
        controller.signal.aborted ||
        error?.code === 'ERR_CANCELED' ||
        error?.name === 'CanceledError';

      if (isCancelled) {
        setQueue((prev) =>
          prev.map((item) =>
            eligibleIds.has(item.id)
              ? { ...item, status: 'cancelled', error: 'Upload cancelled' }
              : item
          )
        );
      } else {
        const message = error?.message || 'Upload failed. Please try again.';
        setGlobalError(message);
        setQueue((prev) =>
          prev.map((item) =>
            eligibleIds.has(item.id) ? { ...item, status: 'failed', error: message } : item
          )
        );
      }
    } finally {
      abortRef.current = null;
      setUploading(false);
    }
  };

  const pendingValidCount = queue.filter(
    (item) =>
      (item.status === 'pending' || item.status === 'cancelled') && !validateUploadFile(item.file)
  ).length;
  const retryableCount = queue.filter(
    (item) => item.status === 'failed' && !validateUploadFile(item.file)
  ).length;
  const allDone = queue.length > 0 && queue.every((item) => item.status === 'completed');

  return (
    <Modal
      open={open}
      onClose={handleClose}
      size="lg"
      title="Upload images"
      description={`JPEG, PNG, WebP, or AVIF up to ${MAX_UPLOAD_SIZE_MB} MB each (max ${MAX_UPLOAD_FILES} files per batch).`}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            {uploading && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                leftIcon={<X className="h-3.5 w-3.5" />}
                onClick={() => abortRef.current?.abort()}
              >
                Cancel upload
              </Button>
            )}
            {!uploading && retryableCount > 0 && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                leftIcon={<RotateCw className="h-3.5 w-3.5" />}
                onClick={() => runUpload(['failed'])}
              >
                Retry failed ({retryableCount})
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" onClick={handleClose}>
              {allDone ? 'Done' : 'Close'}
            </Button>
            {pendingValidCount > 0 && (
              <Button
                type="button"
                variant="primary"
                loading={uploading}
                leftIcon={<UploadCloud className="h-4 w-4" />}
                onClick={() => runUpload(['pending', 'cancelled'])}
              >
                Upload {pendingValidCount} {pendingValidCount === 1 ? 'image' : 'images'}
              </Button>
            )}
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        {globalError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[var(--radius-md)] border border-[var(--color-danger)]/30 bg-[var(--color-danger-soft)] px-3 py-2.5 text-xs font-medium text-[var(--color-danger)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{globalError}</span>
          </div>
        )}

        {/* Dropzone */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            addFiles(e.dataTransfer.files);
          }}
          className={cn(
            'vc-focus-ring flex cursor-pointer flex-col items-center justify-center rounded-[var(--radius-xl)] border-2 border-dashed px-6 py-8 text-center transition',
            dragging
              ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]/50'
              : 'border-[var(--color-border-strong)] bg-[var(--color-canvas)] hover:border-[var(--color-accent)]/60'
          )}
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-surface)] text-[var(--color-accent)] shadow-[var(--shadow-sm)]">
            <UploadCloud className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="mt-3 text-sm font-semibold text-[var(--color-ink)]">
            Drop images here, or click to browse
          </p>
          <p className="mt-1 text-xs text-[var(--color-muted)]">
            Files are validated and uploaded securely to Cloudinary.
          </p>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,image/avif"
            aria-label="Choose images to upload"
            className="sr-only"
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = '';
            }}
          />
        </div>

        {/* Honest batch progress indicator */}
        {uploading && (
          <Progress
            value={batchProgress}
            label="Batch upload transfer progress"
            showValue
            tone="accent"
          />
        )}

        {/* Queue list */}
        {queue.length > 0 && (
          <ul className="max-h-64 space-y-2.5 overflow-y-auto pr-1" aria-label="Selected files">
            {queue.map((entry) => {
              const badge = STATUS_BADGE[entry.status] || STATUS_BADGE.pending;
              return (
                <li
                  key={entry.id}
                  className="flex items-center gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5"
                >
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)]">
                    {entry.previewUrl ? (
                      <img
                        src={entry.previewUrl}
                        alt={entry.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[var(--color-danger)]">
                        <AlertCircle className="h-4 w-4" aria-hidden="true" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-xs font-semibold text-[var(--color-ink)]">
                        {entry.name}
                      </p>
                      <Badge variant={badge.variant} size="sm">
                        {badge.label}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[var(--color-muted)]">
                      {formatBytes(entry.size)}
                      {entry.error && (
                        <span className="ml-2 text-[var(--color-danger)]">{entry.error}</span>
                      )}
                    </p>
                  </div>

                  {entry.status === 'completed' ? (
                    <CheckCircle2
                      className="h-4.5 w-4.5 shrink-0 text-[var(--color-success)]"
                      aria-hidden="true"
                    />
                  ) : (
                    !uploading && (
                      <IconButton
                        label={`Remove ${entry.name}`}
                        size="sm"
                        onClick={() => removeEntry(entry.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </IconButton>
                    )
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Modal>
  );
}

export default MediaUploadModal;

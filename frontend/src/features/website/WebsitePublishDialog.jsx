import { Globe } from 'lucide-react';
import { Button, Modal } from '@/components/ui';

export function WebsitePublishDialog({ open, publicUrl, publishing, onClose, onConfirm }) {
  return (
    <Modal
      open={open}
      onClose={publishing ? () => {} : onClose}
      size="md"
      title="Publish this mini-website?"
      description="Confirm that you want to make this website publicly accessible."
      footer={
        <div className="flex items-center justify-end gap-2">
          <Button type="button" variant="ghost" size="sm" disabled={publishing} onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            loading={publishing}
            leftIcon={<Globe className="h-3.5 w-3.5" />}
            onClick={onConfirm}
          >
            Publish website
          </Button>
        </div>
      }
    >
      <div className="space-y-3 text-xs leading-relaxed text-[var(--color-muted)]">
        <ul className="space-y-1.5 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3.5 text-[var(--color-ink-secondary)]">
          <li>
            &bull; This website will be <strong>publicly accessible</strong>.
          </li>
          <li>&bull; Anyone with the URL can view it (read-only).</li>
          <li>&bull; Only enabled sections and visible image notes appear.</li>
          <li>&bull; Unpublishing disables public access immediately.</li>
          <li>
            &bull; Your original vision board stays <strong>private</strong> unless shared
            separately.
          </li>
        </ul>
        {publicUrl && (
          <p className="truncate text-[11px] text-[var(--color-subtle)]">
            URL: <strong className="text-[var(--color-ink)]">{publicUrl}</strong>
          </p>
        )}
      </div>
    </Modal>
  );
}

export default WebsitePublishDialog;

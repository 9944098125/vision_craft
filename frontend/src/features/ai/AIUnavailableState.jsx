import { Sparkles } from 'lucide-react';
import { Button } from '@/components/ui';

export function AIUnavailableState({
  title = 'AI assistance is currently unavailable',
  message = 'AI features are optional and disabled on this server. You can continue writing and designing your vision board manually with full functionality.',
  onClose,
}) {
  return (
    <div
      role="status"
      className="flex flex-col items-center gap-3 rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-6 py-8 text-center"
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--color-surface)] text-[var(--color-muted)] shadow-xs">
        <Sparkles className="h-5 w-5" aria-hidden="true" />
      </div>
      <div className="max-w-md space-y-1.5">
        <p className="text-sm font-bold text-[var(--color-ink)]">{title}</p>
        <p className="text-xs leading-relaxed text-[var(--color-muted)]">{message}</p>
      </div>
      {onClose && (
        <Button type="button" variant="secondary" size="sm" onClick={onClose}>
          Continue manually
        </Button>
      )}
    </div>
  );
}

export default AIUnavailableState;

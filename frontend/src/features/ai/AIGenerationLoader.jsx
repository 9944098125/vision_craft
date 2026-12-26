import { X } from 'lucide-react';
import { Button, Spinner } from '@/components/ui';

export function AIGenerationLoader({ label = 'Generating suggestions...', onCancel }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center gap-3 rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-6 py-10 text-center"
    >
      <Spinner size="md" tone="accent" label={label} />
      <div className="space-y-1">
        <p className="text-sm font-semibold text-[var(--color-ink)]">{label}</p>
        <p className="text-xs text-[var(--color-muted)]">
          Suggestions are generated on demand and will never overwrite your content automatically.
        </p>
      </div>
      {onCancel && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          leftIcon={<X className="h-3.5 w-3.5" />}
          onClick={onCancel}
        >
          Cancel
        </Button>
      )}
    </div>
  );
}

export default AIGenerationLoader;

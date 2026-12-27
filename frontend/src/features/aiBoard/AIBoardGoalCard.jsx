import { Trash2 } from 'lucide-react';
import { Badge, Input } from '@/components/ui';
import { cn } from '@/utils/cn';

const PRIORITY_TONES = {
  high: 'warning',
  medium: 'accent',
  low: 'neutral',
};

export function AIBoardGoalCard({ goal, index, onChange, onRemove }) {
  return (
    <div className="space-y-2.5 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Badge variant="neutral" size="sm">
            Goal {index + 1}
          </Badge>
          <Badge variant={PRIORITY_TONES[goal.priority] || 'accent'} size="sm">
            {goal.priority}
          </Badge>
        </div>
        <button
          type="button"
          aria-label={`Remove goal ${index + 1}`}
          onClick={onRemove}
          className="vc-focus-ring cursor-pointer rounded-[var(--radius-sm)] p-1 text-[var(--color-muted)] hover:bg-[var(--color-error-bg)] hover:text-[var(--color-error)]"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <Input
        aria-label={`Goal ${index + 1} title`}
        maxLength={120}
        value={goal.title}
        onChange={(e) => onChange({ ...goal, title: e.target.value })}
      />

      <textarea
        aria-label={`Goal ${index + 1} description`}
        rows={2}
        maxLength={360}
        value={goal.description}
        onChange={(e) => onChange({ ...goal, description: e.target.value })}
        className="vc-focus-ring w-full resize-none rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-2.5 py-1.5 text-xs text-[var(--color-ink)]"
      />

      <div className="grid gap-2 sm:grid-cols-2">
        <Input
          aria-label={`Goal ${index + 1} timeframe`}
          placeholder="Timeframe (e.g., 90 days)"
          maxLength={80}
          value={goal.timeframe}
          onChange={(e) => onChange({ ...goal, timeframe: e.target.value })}
        />
        <div className="flex items-center gap-1">
          {['low', 'medium', 'high'].map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={goal.priority === p}
              onClick={() => onChange({ ...goal, priority: p })}
              className={cn(
                'vc-focus-ring flex-1 cursor-pointer rounded-[var(--radius-sm)] border py-1.5 text-[11px] font-semibold capitalize transition',
                goal.priority === p
                  ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                  : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-muted)]'
              )}
            >
              {p}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default AIBoardGoalCard;

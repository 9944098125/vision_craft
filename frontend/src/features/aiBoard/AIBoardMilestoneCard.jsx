import { Trash2 } from 'lucide-react';
import { Input } from '@/components/ui';

export function AIBoardMilestoneCard({ milestone, index, onChange, onRemove }) {
  return (
    <div className="flex flex-col gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 sm:flex-row sm:items-start">
      <div className="flex-1 space-y-1.5">
        <Input
          aria-label={`Milestone ${index + 1} title`}
          maxLength={140}
          value={milestone.title}
          onChange={(e) => onChange({ ...milestone, title: e.target.value })}
        />
        <Input
          aria-label={`Milestone ${index + 1} description`}
          placeholder="Short description"
          maxLength={280}
          value={milestone.description}
          onChange={(e) => onChange({ ...milestone, description: e.target.value })}
        />
      </div>
      <button
        type="button"
        aria-label={`Remove milestone ${index + 1}`}
        onClick={onRemove}
        className="vc-focus-ring shrink-0 cursor-pointer self-end rounded-[var(--radius-sm)] p-1.5 text-[var(--color-muted)] hover:bg-[var(--color-error-bg)] hover:text-[var(--color-error)] sm:self-start"
      >
        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

export default AIBoardMilestoneCard;

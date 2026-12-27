import { Plus, X } from 'lucide-react';
import { Button, Input } from '@/components/ui';
import { cn } from '@/utils/cn';
import { AI_BOARD_TIMEFRAMES } from './aiBoardConstants';

export function AIBoardGoalsStep({ form, onChange }) {
  const outcomes = form.desiredOutcomes || [''];
  const milestones = form.milestones || [];

  const updateOutcome = (idx, value) => {
    const next = [...outcomes];
    next[idx] = value;
    onChange({ desiredOutcomes: next });
  };

  const addOutcome = () => {
    if (outcomes.length >= 5) return;
    onChange({ desiredOutcomes: [...outcomes, ''] });
  };

  const removeOutcome = (idx) => {
    onChange({ desiredOutcomes: outcomes.filter((_, i) => i !== idx) });
  };

  const updateMilestone = (idx, value) => {
    const next = [...milestones];
    next[idx] = value;
    onChange({ milestones: next });
  };

  const addMilestone = () => {
    if (milestones.length >= 5) return;
    onChange({ milestones: [...milestones, ''] });
  };

  const removeMilestone = (idx) => {
    onChange({ milestones: milestones.filter((_, i) => i !== idx) });
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <span className="text-xs font-bold tracking-wide text-[var(--color-ink)] uppercase">
          Target timeframe
        </span>
        <div className="flex flex-wrap gap-1.5">
          {AI_BOARD_TIMEFRAMES.map((tf) => {
            const active = form.timeframe === tf.id;
            return (
              <button
                key={tf.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ timeframe: tf.id })}
                className={cn(
                  'vc-focus-ring cursor-pointer rounded-[var(--radius-md)] border px-3 py-1.5 text-xs font-semibold transition',
                  active
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                    : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-muted)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-ink)]'
                )}
              >
                {tf.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {form.timeframe === 'custom' && (
          <Input
            label="Custom timeframe"
            maxLength={80}
            placeholder="e.g., Q1–Q2 next year"
            value={form.customTimeframe}
            onChange={(e) => onChange({ customTimeframe: e.target.value })}
          />
        )}
        <Input
          label="Target completion date (optional)"
          type="date"
          value={form.targetDate || ''}
          onChange={(e) => onChange({ targetDate: e.target.value })}
        />
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold tracking-wide text-[var(--color-ink)] uppercase">
            Desired outcomes (optional, up to 5)
          </span>
          {outcomes.length < 5 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              leftIcon={<Plus className="h-3 w-3" />}
              onClick={addOutcome}
            >
              Add outcome
            </Button>
          )}
        </div>
        <div className="space-y-2">
          {outcomes.map((val, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <div className="flex-1">
                <Input
                  aria-label={`Desired outcome ${idx + 1}`}
                  maxLength={200}
                  placeholder={`Outcome ${idx + 1} (e.g., Ship 2 portfolio projects)`}
                  value={val}
                  onChange={(e) => updateOutcome(idx, e.target.value)}
                />
              </div>
              {outcomes.length > 1 && (
                <button
                  type="button"
                  aria-label={`Remove outcome ${idx + 1}`}
                  onClick={() => removeOutcome(idx)}
                  className="vc-focus-ring cursor-pointer rounded-[var(--radius-sm)] p-2 text-[var(--color-muted)] hover:bg-[var(--color-canvas)] hover:text-[var(--color-error)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold tracking-wide text-[var(--color-ink)] uppercase">
            Measurable milestones (optional)
          </span>
          {milestones.length < 5 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              leftIcon={<Plus className="h-3 w-3" />}
              onClick={addMilestone}
            >
              Add milestone
            </Button>
          )}
        </div>
        {milestones.length > 0 && (
          <div className="space-y-2">
            {milestones.map((val, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <div className="flex-1">
                  <Input
                    aria-label={`Milestone ${idx + 1}`}
                    maxLength={200}
                    placeholder={`Milestone ${idx + 1}`}
                    value={val}
                    onChange={(e) => updateMilestone(idx, e.target.value)}
                  />
                </div>
                <button
                  type="button"
                  aria-label={`Remove milestone ${idx + 1}`}
                  onClick={() => removeMilestone(idx)}
                  className="vc-focus-ring cursor-pointer rounded-[var(--radius-sm)] p-2 text-[var(--color-muted)] hover:bg-[var(--color-canvas)] hover:text-[var(--color-error)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <Input
        label="First practical action you want to take (optional)"
        maxLength={240}
        placeholder="e.g., Outline my weekly study block on Sunday evening"
        value={form.firstAction}
        onChange={(e) => onChange({ firstAction: e.target.value })}
      />
    </div>
  );
}

export default AIBoardGoalsStep;

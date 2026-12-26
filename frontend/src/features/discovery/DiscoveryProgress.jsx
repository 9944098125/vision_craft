import { Check } from 'lucide-react';
import { Progress } from '@/components/ui';
import { cn } from '@/utils/cn';

export const DISCOVERY_STEPS = Object.freeze([
  { id: 0, short: 'Start', title: 'Set your intention' },
  { id: 1, short: 'Chapters', title: 'Choose life categories' },
  { id: 2, short: 'Goals', title: 'Define personal goals' },
  { id: 3, short: 'Outcomes', title: 'Describe desired outcomes' },
  { id: 4, short: 'Scenes', title: 'Turn goals into visual scenes' },
  { id: 5, short: 'Captions', title: 'Write captions & affirmations' },
  { id: 6, short: 'Review', title: 'Review selected themes' },
  { id: 7, short: 'Save', title: 'Save & continue to board' },
]);

export function DiscoveryProgress({ currentStep, maxReachedStep, onStepClick }) {
  const totalSteps = DISCOVERY_STEPS.length;
  const percent = Math.round(((currentStep + 1) / totalSteps) * 100);
  const current = DISCOVERY_STEPS[currentStep] || DISCOVERY_STEPS[0];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--color-accent)]">
          Step {currentStep + 1} of {totalSteps} &middot; {current.title}
        </p>
        <p className="text-xs text-[var(--color-muted)]">{percent}% complete</p>
      </div>

      <Progress value={percent} label="Vision discovery progress" tone="accent" />

      <ol className="hidden gap-1.5 lg:grid lg:grid-cols-8" aria-label="Discovery steps">
        {DISCOVERY_STEPS.map((step) => {
          const isCurrent = step.id === currentStep;
          const isCompleted = step.id < currentStep || step.id <= maxReachedStep;
          const canJump = step.id <= Math.max(currentStep, maxReachedStep);

          return (
            <li key={step.id}>
              <button
                type="button"
                disabled={!canJump}
                onClick={() => canJump && onStepClick?.(step.id)}
                aria-current={isCurrent ? 'step' : undefined}
                className={cn(
                  'vc-focus-ring flex w-full flex-col items-center gap-1 rounded-[var(--radius-md)] border px-1.5 py-2 text-center text-[11px] font-medium transition xl:flex-row xl:justify-start xl:gap-1.5 xl:px-2 xl:text-left',
                  isCurrent
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                    : isCompleted
                      ? 'cursor-pointer border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:border-[var(--color-border-strong)]'
                      : 'cursor-not-allowed border-transparent bg-[var(--color-canvas)] text-[var(--color-subtle)] opacity-70'
                )}
              >
                <span
                  className={cn(
                    'flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold',
                    isCurrent
                      ? 'bg-[var(--color-accent)] text-white'
                      : isCompleted
                        ? 'bg-[var(--color-secondary)] text-white'
                        : 'bg-[var(--color-border)] text-[var(--color-subtle)]'
                  )}
                >
                  {isCompleted && !isCurrent ? <Check className="h-2.5 w-2.5" /> : step.id + 1}
                </span>
                <span className="truncate">{step.short}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export default DiscoveryProgress;

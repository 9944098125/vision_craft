import {
  Compass,
  Image as ImageIcon,
  LayoutGrid,
  Plus,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import { Badge, Button, Input, Textarea } from '@/components/ui';
import { AIBoardGoalCard } from './AIBoardGoalCard';
import { AIBoardMilestoneCard } from './AIBoardMilestoneCard';

export function AIBoardGenerationPreview({
  draft,
  onUpdateDraft,
  onRegenerate,
  regenerating = false,
}) {
  const goals = draft.goals || [];
  const milestones = draft.milestones || [];
  const affirmations = draft.affirmations || [];
  const visualSuggestions = draft.visualSuggestions || [];
  const firstStep = draft.firstStepSection;

  const updateGoal = (idx, next) => {
    const copy = [...goals];
    copy[idx] = next;
    onUpdateDraft({ ...draft, goals: copy });
  };

  const addGoal = () => {
    if (goals.length >= 6) return;
    onUpdateDraft({
      ...draft,
      goals: [
        ...goals,
        {
          title: 'New goal',
          description: '',
          priority: 'medium',
          timeframe: '',
          measurableOutcome: '',
        },
      ],
    });
  };

  const removeGoal = (idx) => {
    onUpdateDraft({ ...draft, goals: goals.filter((_, i) => i !== idx) });
  };

  const updateMilestone = (idx, next) => {
    const copy = [...milestones];
    copy[idx] = next;
    onUpdateDraft({ ...draft, milestones: copy });
  };

  const removeMilestone = (idx) => {
    onUpdateDraft({ ...draft, milestones: milestones.filter((_, i) => i !== idx) });
  };

  const removeAffirmation = (idx) => {
    onUpdateDraft({ ...draft, affirmations: affirmations.filter((_, i) => i !== idx) });
  };

  return (
    <div className="space-y-5">
      {/* Header summary & palette */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="accent" size="sm">
            {draft.category === 'Custom' && draft.customCategoryName
              ? draft.customCategoryName
              : draft.category}
          </Badge>
          <Badge variant="neutral" size="sm">
            {draft.visualStyle}
          </Badge>
          {draft.colorPalette && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-ink)]">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: draft.colorPalette.accent }}
              />
              {draft.colorPalette.name}
            </span>
          )}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          loading={regenerating}
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          onClick={onRegenerate}
        >
          Regenerate
        </Button>
      </div>

      {/* Editable board title & description */}
      <div className="space-y-3">
        <Input
          label="Board title"
          maxLength={120}
          value={draft.title}
          onChange={(e) => onUpdateDraft({ ...draft, title: e.target.value })}
        />
        <Textarea
          label="Theme description"
          rows={2}
          maxLength={500}
          value={draft.description}
          onChange={(e) => onUpdateDraft({ ...draft, description: e.target.value })}
        />
      </div>

      {/* Dedicated First Step Planning section */}
      {firstStep?.primaryAction && (
        <section
          aria-label={firstStep.title || 'My First Step'}
          className="space-y-2 rounded-[var(--radius-xl)] border border-[var(--color-accent)]/35 bg-[var(--color-accent-soft)]/35 p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-[var(--color-ink)]">
              <Compass className="h-4 w-4 text-[var(--color-accent)]" aria-hidden="true" />
              {firstStep.title || 'My First Step'}
            </h3>
            {firstStep.timeframe && (
              <Badge variant="accent" size="sm">
                {firstStep.timeframe}
              </Badge>
            )}
          </div>
          <p className="text-sm font-semibold text-[var(--color-ink)]">{firstStep.primaryAction}</p>
          {firstStep.supportingActions?.length > 0 && (
            <ul className="space-y-1 text-xs text-[var(--color-ink-secondary)]">
              {firstStep.supportingActions.map((act, i) => (
                <li key={i}>&bull; {act}</li>
              ))}
            </ul>
          )}
          {firstStep.completionCriteria && (
            <p className="pt-1 text-[11px] text-[var(--color-muted)]">
              <strong>Done looks like:</strong> {firstStep.completionCriteria}
            </p>
          )}
        </section>
      )}

      {/* Goals */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold tracking-wide text-[var(--color-ink)] uppercase">
            Goals ({goals.length})
          </h3>
          {goals.length < 6 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={addGoal}
            >
              Add goal
            </Button>
          )}
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {goals.map((goal, idx) => (
            <AIBoardGoalCard
              key={idx}
              goal={goal}
              index={idx}
              onChange={(next) => updateGoal(idx, next)}
              onRemove={() => removeGoal(idx)}
            />
          ))}
        </div>
      </section>

      {/* Milestones */}
      {milestones.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-xs font-bold tracking-wide text-[var(--color-ink)] uppercase">
            Milestones ({milestones.length})
          </h3>
          <div className="space-y-2">
            {milestones.map((ms, idx) => (
              <AIBoardMilestoneCard
                key={idx}
                milestone={ms}
                index={idx}
                onChange={(next) => updateMilestone(idx, next)}
                onRemove={() => removeMilestone(idx)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Affirmations */}
      {affirmations.length > 0 && (
        <section className="space-y-2">
          <h3 className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-[var(--color-ink)] uppercase">
            <Sparkles className="h-3.5 w-3.5 text-[var(--color-accent)]" aria-hidden="true" />
            Affirmations
          </h3>
          <div className="flex flex-wrap gap-2">
            {affirmations.map((text, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1 text-xs text-[var(--color-ink)]"
              >
                <span>&ldquo;{text}&rdquo;</span>
                <button
                  type="button"
                  aria-label={`Remove affirmation ${idx + 1}`}
                  onClick={() => removeAffirmation(idx)}
                  className="cursor-pointer text-[var(--color-subtle)] hover:text-[var(--color-error)]"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Visual suggestions (search terms only — zero fabricated URLs) */}
      {visualSuggestions.length > 0 && (
        <section className="space-y-2">
          <h3 className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-[var(--color-ink)] uppercase">
            <ImageIcon className="h-3.5 w-3.5 text-[var(--color-accent)]" aria-hidden="true" />
            Suggested imagery &amp; search terms
          </h3>
          <p className="text-[11px] text-[var(--color-subtle)]">
            No external images are auto-added. Use these search terms to upload your own photos in
            the Media Library.
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {visualSuggestions.map((vis, idx) => (
              <div
                key={idx}
                className="space-y-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-2.5 text-xs"
              >
                <p className="font-semibold text-[var(--color-ink)]">{vis.description}</p>
                <div className="flex flex-wrap gap-1">
                  {(vis.searchTerms || []).map((term) => (
                    <span
                      key={term}
                      className="rounded bg-[var(--color-surface)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--color-accent)]"
                    >
                      {term}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Layout suggestion */}
      {draft.layoutSuggestion && (
        <div className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3 text-xs">
          <LayoutGrid
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-accent)]"
            aria-hidden="true"
          />
          <div>
            <p className="font-bold text-[var(--color-ink)]">
              Recommended layout: {draft.layoutSuggestion.type}
            </p>
            <p className="text-[var(--color-muted)]">{draft.layoutSuggestion.description}</p>
          </div>
        </div>
      )}
    </div>
  );
}

export default AIBoardGenerationPreview;

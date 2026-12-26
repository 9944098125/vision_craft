import { Pencil, Trash2 } from 'lucide-react';
import { Badge, Button, Card, IconButton } from '@/components/ui';
import {
  PRIORITY_BADGE_VARIANT,
  STATUS_BADGE_VARIANT,
  getCategoryDisplayLabel,
  getCategoryMeta,
} from './categoryIcons';

export function DiscoveryReview({
  selectedCategories = [],
  drafts = [],
  categories = [],
  onEditGoal,
  onRemoveGoal,
  onJumpToStep,
}) {
  const grouped = drafts.reduce((acc, goal) => {
    const label = getCategoryDisplayLabel(goal, categories);
    if (!acc[label]) {
      acc[label] = {
        label,
        category: goal.category,
        items: [],
      };
    }
    acc[label].items.push(goal);
    return acc;
  }, {});

  const groups = Object.values(grouped);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[var(--color-ink)]">Review your vision themes</h2>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            Check your selected chapters, goals, scenes, and captions before saving them to your
            board.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => onJumpToStep(1)}>
            Edit categories
          </Button>
          <Button variant="secondary" size="sm" onClick={() => onJumpToStep(2)}>
            Add or reorder goals
          </Button>
        </div>
      </div>

      <Card padded className="flex flex-wrap items-center gap-2 bg-[var(--color-canvas)]/60">
        <span className="mr-1 text-xs font-semibold text-[var(--color-ink-secondary)]">
          Selected chapters ({selectedCategories.length}):
        </span>
        {selectedCategories.map((cat) => (
          <Badge key={cat.key} variant="accent" size="sm">
            {cat.category === 'Custom' ? cat.customName : cat.category}
          </Badge>
        ))}
      </Card>

      {groups.length === 0 ? (
        <Card padded className="text-center text-sm text-[var(--color-muted)]">
          No goals added yet. Return to Step 3 to add at least one goal, or save your selected
          categories as an in-progress discovery.
        </Card>
      ) : (
        <div className="space-y-5">
          {groups.map((group) => {
            const meta = getCategoryMeta(categories, group.category);
            return (
              <section key={group.label} className="space-y-3">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: meta.accent }}
                    aria-hidden="true"
                  />
                  <h3 className="text-sm font-bold text-[var(--color-ink)]">{group.label}</h3>
                  <Badge variant="neutral" size="sm">
                    {group.items.length}
                  </Badge>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  {group.items.map((goal) => (
                    <Card key={goal.clientId} padded className="flex flex-col gap-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h4 className="text-sm font-bold text-[var(--color-ink)]">{goal.name}</h4>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            <Badge variant={PRIORITY_BADGE_VARIANT[goal.priority]} size="sm">
                              {goal.priority}
                            </Badge>
                            <Badge variant={STATUS_BADGE_VARIANT[goal.status]} size="sm">
                              {goal.status}
                            </Badge>
                            <Badge variant="neutral" size="sm">
                              {goal.targetYear}
                            </Badge>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <IconButton
                            label={`Edit ${goal.name}`}
                            size="sm"
                            onClick={() => onEditGoal(goal)}
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </IconButton>
                          <IconButton
                            label={`Remove ${goal.name}`}
                            size="sm"
                            onClick={() => onRemoveGoal(goal.clientId)}
                          >
                            <Trash2
                              className="h-3.5 w-3.5 text-[var(--color-danger)]"
                              aria-hidden="true"
                            />
                          </IconButton>
                        </div>
                      </div>

                      {goal.goalDescription && (
                        <p className="text-xs leading-relaxed text-[var(--color-muted)]">
                          {goal.goalDescription}
                        </p>
                      )}

                      {(goal.motivation || goal.measurableOutcome) && (
                        <div className="space-y-1 border-t border-[var(--color-border)] pt-2 text-xs text-[var(--color-ink-secondary)]">
                          {goal.motivation && (
                            <p>
                              <span className="font-semibold">Why:</span> {goal.motivation}
                            </p>
                          )}
                          {goal.measurableOutcome && (
                            <p>
                              <span className="font-semibold">Outcome:</span>{' '}
                              {goal.measurableOutcome}
                            </p>
                          )}
                        </div>
                      )}

                      {goal.sceneDescription && (
                        <div className="rounded-[var(--radius-md)] bg-[var(--color-canvas)] p-2.5 text-xs text-[var(--color-ink-secondary)]">
                          <span className="font-semibold text-[var(--color-ink)]">Scene: </span>
                          {goal.sceneDescription}
                        </div>
                      )}

                      {(goal.caption || goal.affirmation) && (
                        <div className="space-y-1 text-xs italic text-[var(--color-muted)]">
                          {goal.caption && <p>&ldquo;{goal.caption}&rdquo;</p>}
                          {goal.affirmation && (
                            <p className="text-[var(--color-accent)]">{goal.affirmation}</p>
                          )}
                        </div>
                      )}
                    </Card>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default DiscoveryReview;

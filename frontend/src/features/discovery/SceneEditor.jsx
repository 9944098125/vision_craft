import { Eye, Lightbulb } from 'lucide-react';
import { Badge, Card, Textarea } from '@/components/ui';
import { AIAssistButton } from '@/features/ai/AIAssistButton';
import { getCategoryDisplayLabel } from './categoryIcons';

const SCENE_TIPS = [
  'Describe a concrete moment you could actually photograph.',
  'Include setting, atmosphere, lighting, and how the moment feels.',
  'Write in positive, present-tense imagery rather than what you want to avoid.',
];

export function SceneEditor({
  drafts = [],
  categories = [],
  onUpdateDraft,
  onOpenAiScenes,
  onOpenImagePrompt,
}) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[var(--color-ink)]">
          Turn goals into vivid visual scenes
        </h2>
        <p className="mt-1 text-sm text-[var(--color-muted)]">
          Translate each abstract goal into a specific scene you want to see on your board. Your
          exact wording is always preserved.
        </p>
      </div>

      <Card padded className="border-[var(--color-accent)]/20 bg-[var(--color-accent-soft)]/45">
        <div className="flex items-start gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-accent)] text-white">
            <Lightbulb className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <p className="text-xs font-bold uppercase tracking-[0.06em] text-[var(--color-accent)]">
              What makes a strong visual scene?
            </p>
            <ul className="space-y-1 text-xs leading-relaxed text-[var(--color-ink-secondary)]">
              {SCENE_TIPS.map((tip) => (
                <li key={tip}>&bull; {tip}</li>
              ))}
            </ul>
          </div>
        </div>
      </Card>

      <div className="space-y-4">
        {drafts.map((goal) => (
          <Card key={goal.clientId} padded className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] pb-3">
              <div className="flex items-center gap-2">
                <Eye className="h-4 w-4 text-[var(--color-accent)]" aria-hidden="true" />
                <h3 className="text-sm font-bold text-[var(--color-ink)]">{goal.name}</h3>
              </div>
              <Badge variant="neutral" size="sm">
                {getCategoryDisplayLabel(goal, categories)}
              </Badge>
            </div>

            {goal.measurableOutcome && (
              <p className="text-xs text-[var(--color-muted)]">
                <span className="font-semibold text-[var(--color-ink-secondary)]">Outcome:</span>{' '}
                {goal.measurableOutcome}
              </p>
            )}

            <Textarea
              label="Visual scene description (optional)"
              placeholder="e.g., Crossing a sunny city 10K finish line beneath the banner, smiling and full of energy..."
              value={goal.sceneDescription}
              maxLength={1500}
              rows={3}
              helperText="Free-form description — skip for now if you prefer to revisit later."
              onChange={(e) => onUpdateDraft(goal.clientId, { sceneDescription: e.target.value })}
            />

            {(onOpenAiScenes || onOpenImagePrompt) && (
              <div className="flex flex-wrap items-center justify-end gap-2">
                {onOpenAiScenes && (
                  <AIAssistButton
                    label="Suggest scenes"
                    ariaLabel={`Suggest visual scenes for ${goal.name}`}
                    onClick={() => onOpenAiScenes(goal)}
                  />
                )}
                {onOpenImagePrompt && (
                  <AIAssistButton
                    label="Image prompt"
                    variant="ghost"
                    ariaLabel={`Generate image prompt for ${goal.name}`}
                    disabled={(goal.sceneDescription || '').trim().length < 5}
                    onClick={() => onOpenImagePrompt(goal)}
                  />
                )}
              </div>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}

export default SceneEditor;

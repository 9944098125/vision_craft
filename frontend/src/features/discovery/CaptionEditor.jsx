import { Quote } from 'lucide-react';
import { Badge, Card, Input } from '@/components/ui';
import { AIAssistButton } from '@/features/ai/AIAssistButton';
import { getCategoryDisplayLabel } from './categoryIcons';

export function CaptionEditor({
  drafts = [],
  categories = [],
  onUpdateDraft,
  onOpenAiCaptions,
  onOpenAiAffirmations,
}) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[var(--color-ink)]">
          Add meaningful captions &amp; affirmations
        </h2>
        <p className="mt-1 text-sm text-[var(--color-muted)]">
          Pair each visual scene with a short caption or personal reminder. All fields on this step
          are optional, and your exact phrasing is preserved.
        </p>
      </div>

      <div className="space-y-4">
        {drafts.map((goal) => (
          <Card key={goal.clientId} padded className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] pb-3">
              <div className="flex items-center gap-2">
                <Quote className="h-4 w-4 text-[var(--color-accent)]" aria-hidden="true" />
                <h3 className="text-sm font-bold text-[var(--color-ink)]">{goal.name}</h3>
              </div>
              <Badge variant="neutral" size="sm">
                {getCategoryDisplayLabel(goal, categories)}
              </Badge>
            </div>

            {goal.sceneDescription && (
              <p className="rounded-[var(--radius-md)] bg-[var(--color-canvas)] px-3 py-2 text-xs italic text-[var(--color-muted)]">
                &ldquo;{goal.sceneDescription}&rdquo;
              </p>
            )}

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1">
                <Input
                  label="Caption (optional)"
                  placeholder="e.g., I build my future with consistency."
                  value={goal.caption}
                  maxLength={240}
                  onChange={(e) => onUpdateDraft(goal.clientId, { caption: e.target.value })}
                />
                <div className="flex items-center justify-between gap-2">
                  {onOpenAiCaptions ? (
                    <AIAssistButton
                      label="Suggest captions"
                      variant="ghost"
                      ariaLabel={`Suggest captions for ${goal.name}`}
                      onClick={() => onOpenAiCaptions(goal)}
                    />
                  ) : (
                    <span />
                  )}
                  <p className="text-right text-[11px] text-[var(--color-subtle)]">
                    {goal.caption.length}/240
                  </p>
                </div>
              </div>

              <div className="space-y-1">
                <Input
                  label="Affirmation (optional)"
                  placeholder="e.g., Strong, calm, and deeply focused."
                  value={goal.affirmation}
                  maxLength={240}
                  onChange={(e) => onUpdateDraft(goal.clientId, { affirmation: e.target.value })}
                />
                <div className="flex items-center justify-between gap-2">
                  {onOpenAiAffirmations ? (
                    <AIAssistButton
                      label="Suggest affirmations"
                      variant="ghost"
                      ariaLabel={`Suggest affirmations for ${goal.name}`}
                      onClick={() => onOpenAiAffirmations(goal)}
                    />
                  ) : (
                    <span />
                  )}
                  <p className="text-right text-[11px] text-[var(--color-subtle)]">
                    {goal.affirmation.length}/240
                  </p>
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

export default CaptionEditor;

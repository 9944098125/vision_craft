import { Input, Textarea } from '@/components/ui';
import { cn } from '@/utils/cn';
import { AI_BOARD_CATEGORIES } from './aiBoardConstants';

export function AIBoardThemeStep({ form, errors, onChange }) {
  return (
    <div className="space-y-4">
      <Input
        label="Board theme or title"
        required
        placeholder="e.g., Career Growth 2027, Fitness Consistency, Financial Independence"
        maxLength={120}
        value={form.theme}
        error={errors.theme}
        onChange={(e) => onChange({ theme: e.target.value })}
      />

      <Textarea
        label="What do you want to achieve?"
        required
        rows={3}
        maxLength={1000}
        placeholder="Describe your vision, priorities, and the direction you want this board to capture..."
        value={form.description}
        error={errors.description}
        onChange={(e) => onChange({ description: e.target.value })}
      />

      <div className="space-y-1.5">
        <span className="text-xs font-bold tracking-wide text-[var(--color-ink)] uppercase">
          Life category
        </span>
        <div className="flex flex-wrap gap-1.5">
          {AI_BOARD_CATEGORIES.map((cat) => {
            const active = form.category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ category: cat.id })}
                className={cn(
                  'vc-focus-ring cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition',
                  active
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                    : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-muted)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-ink)]'
                )}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {form.category === 'Custom' && (
        <Input
          label="Custom category name"
          required
          maxLength={60}
          placeholder="e.g., Creative Sabbatical"
          value={form.customCategoryName}
          error={errors.customCategoryName}
          onChange={(e) => onChange({ customCategoryName: e.target.value })}
        />
      )}

      <Textarea
        label="Personal context (optional)"
        rows={2}
        maxLength={600}
        placeholder="Share constraints, current habits, or preferences so suggestions stay realistic..."
        value={form.context}
        onChange={(e) => onChange({ context: e.target.value })}
      />
    </div>
  );
}

export default AIBoardThemeStep;

import { useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { Badge, Button, Card, Input } from '@/components/ui';
import { cn } from '@/utils/cn';
import { buildSelectedCategoryKey, getCategoryIcon } from './categoryIcons';

export function CategorySelector({ categories = [], selectedCategories = [], onChange, error }) {
  const [customDraft, setCustomDraft] = useState('');
  const [customError, setCustomError] = useState('');

  const standardCategories = categories.filter((c) => c.category !== 'Custom');
  const customCategories = selectedCategories.filter((c) => c.category === 'Custom');
  const selectedKeys = new Set(selectedCategories.map((c) => c.key.toLowerCase()));

  const toggleCategory = (item) => {
    const key = buildSelectedCategoryKey(item.category);
    if (selectedKeys.has(key.toLowerCase())) {
      onChange(selectedCategories.filter((c) => c.key.toLowerCase() !== key.toLowerCase()));
    } else {
      onChange([...selectedCategories, { key, category: item.category, customName: '' }]);
    }
  };

  const handleAddCustom = () => {
    const trimmed = customDraft.trim();
    if (!trimmed) {
      setCustomError('Enter a name for your custom category.');
      return;
    }
    if (trimmed.length > 60) {
      setCustomError('Custom category name must be 60 characters or fewer.');
      return;
    }
    const key = buildSelectedCategoryKey('Custom', trimmed);
    const duplicate = selectedCategories.some(
      (item) =>
        item.key.toLowerCase() === key.toLowerCase() ||
        (item.category === 'Custom' && item.customName.toLowerCase() === trimmed.toLowerCase())
    );
    if (duplicate) {
      setCustomError(`"${trimmed}" is already selected.`);
      return;
    }

    setCustomError('');
    setCustomDraft('');
    onChange([...selectedCategories, { key, category: 'Custom', customName: trimmed }]);
  };

  const handleRemoveCustom = (key) => {
    onChange(selectedCategories.filter((c) => c.key !== key));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[var(--color-ink)]">
            Choose the chapters you want to shape
          </h2>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            Select one or more life categories, or add your own custom theme below.
          </p>
        </div>
        <Badge variant={selectedCategories.length > 0 ? 'accent' : 'neutral'} size="md">
          {selectedCategories.length} {selectedCategories.length === 1 ? 'category' : 'categories'}{' '}
          selected
        </Badge>
      </div>

      {error && (
        <p role="alert" className="text-sm font-medium text-[var(--color-danger)]">
          {error}
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {standardCategories.map((item) => {
          const Icon = getCategoryIcon(item.icon);
          const key = buildSelectedCategoryKey(item.category);
          const selected = selectedKeys.has(key.toLowerCase());

          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={selected}
              onClick={() => toggleCategory(item)}
              className={cn(
                'vc-focus-ring group flex min-h-[112px] cursor-pointer flex-col items-start rounded-[var(--radius-xl)] border p-4 text-left transition',
                selected
                  ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]/55 shadow-[var(--shadow-sm)]'
                  : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-canvas)]/60'
              )}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span
                  className="flex h-9 w-9 items-center justify-center rounded-[var(--radius-md)] text-white"
                  style={{ backgroundColor: item.accent || '#9a5b32' }}
                >
                  <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <span
                  className={cn(
                    'flex h-5 w-5 items-center justify-center rounded-full border transition',
                    selected
                      ? 'border-[var(--color-accent)] bg-[var(--color-accent)] text-white'
                      : 'border-[var(--color-border-strong)] bg-white text-transparent'
                  )}
                >
                  <Check className="h-3 w-3" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-3 text-sm font-bold text-[var(--color-ink)]">{item.name}</p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--color-muted)]">
                {item.description}
              </p>
            </button>
          );
        })}
      </div>

      {/* Custom Category Adder */}
      <Card padded className="space-y-4 bg-[var(--color-canvas)]/60">
        <div>
          <h3 className="text-sm font-bold text-[var(--color-ink)]">Add a custom category</h3>
          <p className="mt-0.5 text-xs text-[var(--color-muted)]">
            Want a personal chapter like &ldquo;Mindfulness&rdquo;, &ldquo;Music&rdquo;, or
            &ldquo;Community&rdquo;? Add it here.
          </p>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start">
          <div className="flex-1">
            <Input
              aria-label="Custom category name"
              placeholder="e.g., Craftsmanship, Philanthropy, Languages"
              value={customDraft}
              maxLength={60}
              error={customError}
              onChange={(e) => {
                setCustomDraft(e.target.value);
                if (customError) setCustomError('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddCustom();
                }
              }}
            />
          </div>
          <Button
            type="button"
            variant="secondary"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={handleAddCustom}
            className="min-h-[42px] shrink-0"
          >
            Add custom
          </Button>
        </div>

        {customCategories.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {customCategories.map((item) => (
              <span
                key={item.key}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-accent)]/30 bg-[var(--color-accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--color-accent)]"
              >
                {item.customName}
                <button
                  type="button"
                  aria-label={`Remove custom category ${item.customName}`}
                  onClick={() => handleRemoveCustom(item.key)}
                  className="vc-focus-ring cursor-pointer rounded-full p-0.5 hover:bg-[var(--color-accent)]/15"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

export default CategorySelector;

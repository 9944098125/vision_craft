import { ArrowDown, ArrowUp, Calendar, Eye, ImagePlus, Pencil, Trash2, X } from 'lucide-react';
import { Badge, Card, IconButton } from '@/components/ui';
import {
  PRIORITY_BADGE_VARIANT,
  STATUS_BADGE_VARIANT,
  getCategoryDisplayLabel,
  getCategoryIcon,
  getCategoryMeta,
} from './categoryIcons';

export function ThemeCard({
  theme,
  categories = [],
  index = 0,
  total = 1,
  reordering = false,
  onMoveUp,
  onMoveDown,
  onEdit,
  onDelete,
  onAttachMedia,
  onDetachMedia,
}) {
  const meta = getCategoryMeta(categories, theme.category);
  const Icon = getCategoryIcon(meta.icon);
  const categoryLabel = getCategoryDisplayLabel(theme, categories);

  const formattedDate = theme.targetDate
    ? new Date(theme.targetDate).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : null;

  return (
    <Card
      padded
      className="flex h-full flex-col gap-3.5 transition hover:border-[var(--color-border-strong)]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] text-white"
            style={{ backgroundColor: meta.accent || '#67605a' }}
          >
            <Icon className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--color-muted)]">
              {categoryLabel}
            </p>
            <h3 className="mt-0.5 text-base font-bold leading-snug text-[var(--color-ink)]">
              {theme.name}
            </h3>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <IconButton
            label={`Move ${theme.name} up`}
            size="sm"
            disabled={reordering || index === 0}
            onClick={() => onMoveUp?.(index)}
          >
            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
          </IconButton>
          <IconButton
            label={`Move ${theme.name} down`}
            size="sm"
            disabled={reordering || index >= total - 1}
            onClick={() => onMoveDown?.(index)}
          >
            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
          </IconButton>
          <IconButton label={`Edit ${theme.name}`} size="sm" onClick={() => onEdit?.(theme)}>
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          </IconButton>
          <IconButton label={`Delete ${theme.name}`} size="sm" onClick={() => onDelete?.(theme)}>
            <Trash2 className="h-3.5 w-3.5 text-[var(--color-danger)]" aria-hidden="true" />
          </IconButton>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <Badge variant={PRIORITY_BADGE_VARIANT[theme.priority] || 'neutral'} size="sm">
          {theme.priority}
        </Badge>
        <Badge variant={STATUS_BADGE_VARIANT[theme.status] || 'neutral'} size="sm">
          {theme.status}
        </Badge>
        <Badge variant="neutral" size="sm">
          <Calendar className="h-3 w-3" aria-hidden="true" />
          {formattedDate || theme.targetYear}
        </Badge>
      </div>

      {(theme.goalDescription || theme.description) && (
        <p className="text-xs leading-relaxed text-[var(--color-muted)]">
          {theme.goalDescription || theme.description}
        </p>
      )}

      {(theme.motivation || theme.measurableOutcome) && (
        <div className="space-y-1 text-xs text-[var(--color-ink-secondary)]">
          {theme.motivation && (
            <p>
              <span className="font-semibold">Why:</span> {theme.motivation}
            </p>
          )}
          {theme.measurableOutcome && (
            <p>
              <span className="font-semibold">Outcome:</span> {theme.measurableOutcome}
            </p>
          )}
        </div>
      )}

      {theme.sceneDescription && (
        <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3">
          <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.06em] text-[var(--color-accent)]">
            <Eye className="h-3 w-3" aria-hidden="true" />
            Visual scene
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[var(--color-ink-secondary)]">
            {theme.sceneDescription}
          </p>
        </div>
      )}

      {(theme.caption || theme.affirmation) && (
        <div className="border-t border-[var(--color-border)] pt-2.5 text-xs italic">
          {theme.caption && (
            <p className="text-[var(--color-muted)]">&ldquo;{theme.caption}&rdquo;</p>
          )}
          {theme.affirmation && (
            <p className="mt-0.5 font-medium text-[var(--color-accent)]">{theme.affirmation}</p>
          )}
        </div>
      )}

      {/* Attached reusable media assets */}
      <div className="mt-auto space-y-2 border-t border-[var(--color-border)] pt-2.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-semibold text-[var(--color-muted)]">
            Visual references ({Array.isArray(theme.imageAssets) ? theme.imageAssets.length : 0})
          </p>
          {onAttachMedia && (
            <button
              type="button"
              onClick={() => onAttachMedia(theme)}
              className="vc-focus-ring inline-flex cursor-pointer items-center gap-1 rounded text-[11px] font-semibold text-[var(--color-accent)] hover:underline"
            >
              <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
              Add image
            </button>
          )}
        </div>

        {Array.isArray(theme.imageAssets) &&
          theme.imageAssets.some((a) => typeof a === 'object' && a?.secureUrl) && (
            <div className="flex flex-wrap gap-2">
              {theme.imageAssets
                .filter((a) => typeof a === 'object' && a?.secureUrl)
                .map((asset) => (
                  <div
                    key={asset._id}
                    className="group/thumb relative h-14 w-14 overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)]"
                  >
                    <img
                      src={asset.thumbnailUrl || asset.secureUrl}
                      alt={asset.altText || asset.displayName || asset.originalName || 'Reference'}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    {onDetachMedia && (
                      <button
                        type="button"
                        aria-label={`Remove ${asset.displayName || asset.originalName || 'image'} from ${theme.name}`}
                        onClick={() => onDetachMedia(theme, asset._id)}
                        className="vc-focus-ring absolute top-0.5 right-0.5 flex h-4.5 w-4.5 cursor-pointer items-center justify-center rounded-full bg-black/65 text-white opacity-100 transition hover:bg-[var(--color-danger)] sm:opacity-0 sm:group-hover/thumb:opacity-100 sm:focus-visible:opacity-100"
                      >
                        <X className="h-2.5 w-2.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                ))}
            </div>
          )}
      </div>
    </Card>
  );
}

export default ThemeCard;

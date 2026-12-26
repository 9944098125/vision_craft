import { useState } from 'react';
import { Check, Eye, Heart, ImageOff, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { Badge, Card, Dropdown, IconButton } from '@/components/ui';
import { formatRelativeTime } from '@/utils/formatters';
import { cn } from '@/utils/cn';
import { formatBytes, getAssetLabel } from './mediaUtils';

export function MediaCard({
  asset,
  selected = false,
  onToggleSelect,
  onPreview,
  onEdit,
  onToggleFavorite,
  onDelete,
  timeZone,
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const label = getAssetLabel(asset);
  const src = asset.thumbnailUrl || asset.secureUrl;

  const menuItems = [
    {
      id: 'preview',
      label: 'Preview & details',
      icon: <Eye className="h-4 w-4" />,
      onClick: () => onPreview?.(asset),
    },
    {
      id: 'edit',
      label: 'Edit metadata',
      icon: <Pencil className="h-4 w-4" />,
      onClick: () => onEdit?.(asset),
    },
    {
      id: 'favorite',
      label: asset.isFavorite ? 'Remove favorite' : 'Add to favorites',
      icon: <Heart className={cn('h-4 w-4', asset.isFavorite && 'fill-current')} />,
      onClick: () => onToggleFavorite?.(asset),
    },
    { divider: true },
    {
      id: 'delete',
      label: 'Delete image',
      danger: true,
      icon: <Trash2 className="h-4 w-4" />,
      onClick: () => onDelete?.(asset),
    },
  ];

  return (
    <Card
      interactive
      className={cn(
        'group flex flex-col transition',
        selected && 'border-[var(--color-accent)] ring-2 ring-[var(--color-accent)]/20'
      )}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-t-[var(--radius-xl)] border-b border-[var(--color-border)] bg-[var(--color-canvas)]">
        <button
          type="button"
          onClick={() => onPreview?.(asset)}
          aria-label={`Preview ${label}`}
          className="vc-focus-ring block h-full w-full cursor-pointer"
        >
          {src && !imgFailed ? (
            <img
              src={src}
              alt={asset.altText || label}
              loading="lazy"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-[var(--color-subtle)]">
              <ImageOff className="h-6 w-6" aria-hidden="true" />
              <span className="text-[11px]">Preview unavailable</span>
            </div>
          )}
        </button>

        {/* Selection checkbox */}
        <button
          type="button"
          role="checkbox"
          aria-checked={selected}
          aria-label={`Select ${label}`}
          onClick={() => onToggleSelect?.(asset._id)}
          className={cn(
            'vc-focus-ring absolute top-2.5 left-2.5 flex h-6 w-6 cursor-pointer items-center justify-center rounded-[var(--radius-sm)] border transition',
            selected
              ? 'border-[var(--color-accent)] bg-[var(--color-accent)] text-white'
              : 'border-white/80 bg-white/85 text-transparent opacity-100 hover:border-[var(--color-accent)] sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100'
          )}
        >
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        {/* Favorite toggle */}
        <button
          type="button"
          aria-label={asset.isFavorite ? `Unfavorite ${label}` : `Favorite ${label}`}
          aria-pressed={Boolean(asset.isFavorite)}
          onClick={() => onToggleFavorite?.(asset)}
          className={cn(
            'vc-focus-ring absolute top-2.5 right-2.5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white/80 bg-white/90 backdrop-blur-xs transition',
            asset.isFavorite ? 'text-[#b54747]' : 'text-[var(--color-muted)] hover:text-[#b54747]'
          )}
        >
          <Heart
            className={cn('h-3.5 w-3.5', asset.isFavorite && 'fill-current')}
            aria-hidden="true"
          />
        </button>

        {/* Format badge */}
        <div className="pointer-events-none absolute bottom-2 left-2">
          <Badge variant="neutral" size="sm" className="bg-white/92 uppercase backdrop-blur-xs">
            {asset.format}
          </Badge>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => onPreview?.(asset)}
              className="vc-focus-ring block max-w-full cursor-pointer truncate rounded text-left text-sm font-semibold text-[var(--color-ink)] hover:text-[var(--color-accent)]"
            >
              {label}
            </button>
            <p className="mt-0.5 text-[11px] text-[var(--color-muted)] tabular-nums">
              {asset.dimensions?.width}&times;{asset.dimensions?.height} &middot;{' '}
              {formatBytes(asset.size)}
            </p>
          </div>

          <Dropdown
            items={menuItems}
            trigger={
              <IconButton label={`Actions for ${label}`} size="sm">
                <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
              </IconButton>
            }
          />
        </div>

        <div className="mt-auto flex items-center justify-between border-t border-[var(--color-border)] pt-2 text-[11px] text-[var(--color-subtle)]">
          <span>{formatRelativeTime(asset.createdAt, timeZone)}</span>
          {asset.tags?.length > 0 && (
            <span className="max-w-[55%] truncate text-[var(--color-muted)]">
              #{asset.tags.slice(0, 2).join(' #')}
            </span>
          )}
        </div>
      </div>
    </Card>
  );
}

export default MediaCard;

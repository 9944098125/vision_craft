import { useEffect, useState } from 'react';
import { Check, Heart, ImagePlus, UploadCloud } from 'lucide-react';
import { Button, EmptyState, Modal, Pagination, SearchInput, Skeleton } from '@/components/ui';
import { listMediaRequest } from '@/services/mediaService';
import { cn } from '@/utils/cn';
import { MediaUploadModal } from './MediaUploadModal';
import { getAssetLabel } from './mediaUtils';

/**
 * Reusable Media Library asset picker for VisionTheme goals and the upcoming canvas editor.
 */
export function MediaPickerModal({
  open,
  multiple = true,
  title = 'Choose from Media Library',
  description = 'Select one or more images to reuse without duplicating uploads.',
  confirmLabel = 'Attach selected',
  existingIds = [],
  onClose,
  onConfirm,
}) {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState([]);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!open) return undefined;
    const controller = new AbortController();
    setLoading(true);
    listMediaRequest(
      {
        page,
        limit: 12,
        search: search.trim() || undefined,
        isFavorite: favoritesOnly ? 'true' : undefined,
        sort: 'created_desc',
      },
      controller.signal
    )
      .then((res) => {
        setItems(res.data?.items || []);
        setPagination(res.meta || { page: 1, totalPages: 1 });
      })
      .catch(() => {})
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [open, page, search, favoritesOnly, reloadKey]);

  useEffect(() => {
    if (open) {
      setSelected([]);
      setPage(1);
    }
  }, [open]);

  const toggleSelect = (asset) => {
    if (existingIds.includes(asset._id)) return;
    if (!multiple) {
      setSelected([asset]);
      return;
    }
    setSelected((prev) =>
      prev.some((i) => i._id === asset._id)
        ? prev.filter((i) => i._id !== asset._id)
        : [...prev, asset]
    );
  };

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        size="xl"
        title={title}
        description={description}
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<UploadCloud className="h-4 w-4" />}
              onClick={() => setUploadOpen(true)}
            >
              Upload new
            </Button>

            <div className="flex items-center gap-2">
              <Button type="button" variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                disabled={selected.length === 0}
                onClick={() => onConfirm?.(selected)}
              >
                {confirmLabel} {selected.length > 0 ? `(${selected.length})` : ''}
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <SearchInput
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              onClear={() => setSearch('')}
              placeholder="Search filename, alt text, or tag..."
              className="w-full sm:max-w-xs"
            />

            <Button
              type="button"
              variant={favoritesOnly ? 'accent' : 'secondary'}
              size="sm"
              leftIcon={<Heart className={cn('h-3.5 w-3.5', favoritesOnly && 'fill-current')} />}
              onClick={() => {
                setFavoritesOnly((prev) => !prev);
                setPage(1);
              }}
            >
              Favorites
            </Button>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {[0, 1, 2, 3, 4, 5, 6, 7].map((idx) => (
                <Skeleton key={idx} className="aspect-[4/3] w-full rounded-[var(--radius-lg)]" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              icon={<ImagePlus className="h-6 w-6" />}
              title="No images found"
              description="Upload an image to your Media Library or clear your search filter."
              actionLabel="Upload images"
              onAction={() => setUploadOpen(true)}
            />
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {items.map((asset) => {
                const alreadyLinked = existingIds.includes(asset._id);
                const isSelected = selected.some((i) => i._id === asset._id);
                const label = getAssetLabel(asset);

                return (
                  <button
                    key={asset._id}
                    type="button"
                    disabled={alreadyLinked}
                    onClick={() => toggleSelect(asset)}
                    aria-pressed={isSelected}
                    className={cn(
                      'vc-focus-ring group relative aspect-[4/3] overflow-hidden rounded-[var(--radius-lg)] border text-left transition',
                      alreadyLinked
                        ? 'cursor-not-allowed border-[var(--color-border)] opacity-55'
                        : isSelected
                          ? 'cursor-pointer border-[var(--color-accent)] ring-2 ring-[var(--color-accent)]/30'
                          : 'cursor-pointer border-[var(--color-border)] hover:border-[var(--color-border-strong)]'
                    )}
                  >
                    <img
                      src={asset.thumbnailUrl || asset.secureUrl}
                      alt={asset.altText || label}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 to-transparent px-2.5 pt-5 pb-2">
                      <p className="truncate text-[11px] font-medium text-white">{label}</p>
                    </div>
                    {(isSelected || alreadyLinked) && (
                      <span
                        className={cn(
                          'absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full text-white',
                          alreadyLinked ? 'bg-[var(--color-secondary)]' : 'bg-[var(--color-accent)]'
                        )}
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {pagination.totalPages > 1 && (
            <div className="flex justify-center pt-1">
              <Pagination
                page={pagination.page}
                totalPages={pagination.totalPages}
                onPageChange={setPage}
              />
            </div>
          )}
        </div>
      </Modal>

      <MediaUploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUploaded={() => {
          setUploadOpen(false);
          setReloadKey((k) => k + 1);
        }}
      />
    </>
  );
}

export default MediaPickerModal;

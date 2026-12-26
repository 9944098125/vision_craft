import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import { HardDrive, Heart, Image as ImageIcon, ImagePlus, Trash2, UploadCloud } from 'lucide-react';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Pagination,
  SearchInput,
  Select,
  Skeleton,
} from '@/components/ui';
import { MediaCard } from '@/features/media/MediaCard';
import { MediaDetailModal } from '@/features/media/MediaDetailModal';
import { MediaUploadModal } from '@/features/media/MediaUploadModal';
import { FeatureOnboardingTip } from '@/features/onboarding/FeatureOnboardingTip';
import { formatBytes, getAssetLabel } from '@/features/media/mediaUtils';
import {
  bulkDeleteMediaAssets,
  clearMediaSelection,
  deleteMediaAsset,
  fetchMediaAssets,
  fetchMediaStats,
  toggleMediaSelection,
  updateMediaAsset,
} from '@/store/slices/mediaSlice';
import { useNotification } from '@/hooks/useNotification';
import { PAGE_TRANSITION } from '@/constants/motion';
import { cn } from '@/utils/cn';

const SORT_OPTIONS = [
  { value: 'created_desc', label: 'Recently uploaded' },
  { value: 'created_asc', label: 'Oldest uploaded' },
  { value: 'name_asc', label: 'Filename (A–Z)' },
  { value: 'name_desc', label: 'Filename (Z–A)' },
  { value: 'size_desc', label: 'Largest file' },
  { value: 'size_asc', label: 'Smallest file' },
];

const FORMAT_OPTIONS = [
  { value: '', label: 'All formats' },
  { value: 'jpg', label: 'JPEG' },
  { value: 'png', label: 'PNG' },
  { value: 'webp', label: 'WebP' },
  { value: 'avif', label: 'AVIF' },
];

const SOURCE_OPTIONS = [
  { value: '', label: 'All sources' },
  { value: 'upload', label: 'Uploaded' },
  { value: 'generated', label: 'AI generated' },
  { value: 'external', label: 'External' },
];

export function MediaLibraryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const dispatch = useDispatch();
  const notification = useNotification();

  const { items, stats, pagination, selectedIds, loadingList, loadingStats, error, mutating } =
    useSelector((state) => state.media);
  const timeZone = useSelector((state) => state.auth.user?.preferences?.timezone);

  const urlSearch = searchParams.get('search') || '';
  const format = searchParams.get('format') || '';
  const source = searchParams.get('source') || '';
  const isFavorite = searchParams.get('isFavorite') || '';
  const sort = searchParams.get('sort') || 'created_desc';
  const page = Number.parseInt(searchParams.get('page') || '1', 10) || 1;

  const [searchDraft, setSearchDraft] = useState(urlSearch);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [activeAsset, setActiveAsset] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null); // { asset, forceRequired, usage }
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setSearchDraft(urlSearch);
  }, [urlSearch]);

  useEffect(() => {
    const trimmed = searchDraft.trim();
    if (trimmed === urlSearch) return undefined;
    const timer = setTimeout(() => {
      const next = new URLSearchParams(searchParams);
      if (trimmed) next.set('search', trimmed);
      else next.delete('search');
      next.set('page', '1');
      setSearchParams(next, { replace: true });
    }, 300);
    return () => clearTimeout(timer);
  }, [searchDraft, urlSearch, searchParams, setSearchParams]);

  useEffect(() => {
    const statsPromise = dispatch(fetchMediaStats());
    return () => statsPromise.abort();
  }, [dispatch]);

  useEffect(() => {
    const listPromise = dispatch(
      fetchMediaAssets({
        page,
        limit: 12,
        search: urlSearch || undefined,
        format: format || undefined,
        source: source || undefined,
        isFavorite: isFavorite || undefined,
        sort,
      })
    );
    return () => listPromise.abort();
  }, [dispatch, page, urlSearch, format, source, isFavorite, sort]);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, String(value));
    else next.delete(key);
    if (key !== 'page') next.set('page', '1');
    setSearchParams(next, { replace: true });
  };

  const clearFilters = () => {
    setSearchDraft('');
    setSearchParams({}, { replace: true });
  };

  const refreshAll = () => {
    dispatch(fetchMediaStats());
    dispatch(
      fetchMediaAssets({
        page,
        limit: 12,
        search: urlSearch || undefined,
        format: format || undefined,
        source: source || undefined,
        isFavorite: isFavorite || undefined,
        sort,
      })
    );
  };

  const handleUploaded = (data) => {
    const created = data?.createdCount || 0;
    const dupes = data?.duplicateCount || 0;
    if (created > 0) {
      notification.success(
        dupes > 0
          ? `Uploaded ${created} new ${created === 1 ? 'image' : 'images'} (${dupes} duplicate skipped).`
          : `Uploaded ${created} ${created === 1 ? 'image' : 'images'} to Cloudinary.`,
        'Upload complete'
      );
    } else if (dupes > 0) {
      notification.info('Image already exists in your Media Library.', 'Duplicate skipped');
    }
    refreshAll();
  };

  const handleToggleFavorite = async (asset) => {
    const result = await dispatch(
      updateMediaAsset({
        assetId: asset._id,
        payload: { isFavorite: !asset.isFavorite },
      })
    );
    if (updateMediaAsset.fulfilled.match(result)) {
      if (activeAsset?._id === asset._id) {
        setActiveAsset(result.payload);
      }
      dispatch(fetchMediaStats());
    } else {
      notification.error(result.payload?.message || 'Could not update favorite status.');
    }
  };

  const handleSaveMetadata = async (assetId, payload) => {
    const result = await dispatch(updateMediaAsset({ assetId, payload }));
    if (updateMediaAsset.fulfilled.match(result)) {
      setActiveAsset(result.payload);
      notification.success('Image metadata saved.', 'Saved');
      return {};
    }
    return { error: result.payload?.message || 'Could not update metadata.' };
  };

  const requestDelete = (asset, usage = null) => {
    const hasRefs = Boolean(usage && usage.totalReferences > 0);
    setDeleteTarget({ asset, forceRequired: hasRefs, usage });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const { asset, forceRequired } = deleteTarget;
    const result = await dispatch(deleteMediaAsset({ assetId: asset._id, force: forceRequired }));
    setDeleting(false);

    if (deleteMediaAsset.fulfilled.match(result)) {
      notification.info(`Deleted "${getAssetLabel(asset)}".`, 'Image deleted');
      if (activeAsset?._id === asset._id) setActiveAsset(null);
      setDeleteTarget(null);
      refreshAll();
    } else if (result.payload?.status === 409) {
      // Asset is referenced — switch dialog into explicit force-delete confirmation
      setDeleteTarget({
        asset,
        forceRequired: true,
        usage: result.payload?.errors?.[0]?.usage || null,
      });
    } else {
      notification.error(result.payload?.message || 'Failed to delete image.');
      setDeleteTarget(null);
    }
  };

  const handleConfirmBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    setDeleting(true);
    const result = await dispatch(bulkDeleteMediaAssets({ assetIds: selectedIds, force: false }));
    setDeleting(false);
    setBulkDeleteOpen(false);

    if (bulkDeleteMediaAssets.fulfilled.match(result)) {
      const { deletedCount, blockedCount, failedCount } = result.payload.summary;
      if (blockedCount > 0 || failedCount > 0) {
        notification.info(
          `Deleted ${deletedCount}. ${blockedCount} in use (remove references first). ${failedCount > 0 ? `${failedCount} failed.` : ''}`,
          'Bulk delete completed'
        );
      } else {
        notification.success(`Deleted ${deletedCount} selected images.`, 'Deleted');
      }
      refreshAll();
    } else {
      notification.error(result.payload?.message || 'Bulk delete failed.');
    }
  };

  const activeIndex = activeAsset ? items.findIndex((item) => item._id === activeAsset._id) : -1;
  const hasFilters = Boolean(urlSearch || format || source || isFavorite);

  return (
    <motion.div {...PAGE_TRANSITION} className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="vc-font-display text-4xl leading-tight text-[var(--color-ink)] sm:text-5xl">
            Media Library
          </h1>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            Upload, organize, and reuse your personal imagery across vision boards.
          </p>
        </div>

        <Button
          variant="primary"
          size="md"
          data-onboarding-target="media-upload"
          leftIcon={<UploadCloud className="h-4 w-4" />}
          onClick={() => setUploadOpen(true)}
        >
          Upload Images
        </Button>
      </div>

      <FeatureOnboardingTip
        onboardingKey="media"
        target="media-upload"
        title="Upload your photos"
        description="Add personal images once and reuse them across every vision board. You can also analyze them with AI."
        icon={UploadCloud}
        actionLabel="Upload"
        onAction={() => setUploadOpen(true)}
      />

      {/* Real DB stats */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'Total images', value: stats?.totalImages ?? 0, icon: ImageIcon },
          {
            label: 'Storage used',
            value: stats ? formatBytes(stats.totalStorageBytes) : '0 B',
            icon: HardDrive,
          },
          { label: 'Favorites', value: stats?.favoriteCount ?? 0, icon: Heart },
          { label: 'Uploaded', value: stats?.uploadedCount ?? 0, icon: UploadCloud },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label} className="p-4">
              <div className="flex items-center justify-between gap-2 text-xs text-[var(--color-muted)]">
                <span>{card.label}</span>
                <Icon className="h-4 w-4 text-[var(--color-subtle)]" aria-hidden="true" />
              </div>
              {loadingStats && !stats ? (
                <Skeleton className="mt-2.5 h-7 w-16" />
              ) : (
                <p className="mt-2 text-2xl font-extrabold text-[var(--color-ink)] tabular-nums">
                  {card.value}
                </p>
              )}
            </Card>
          );
        })}
      </div>

      {/* Controls */}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <SearchInput
          value={searchDraft}
          onChange={(e) => setSearchDraft(e.target.value)}
          onClear={() => setSearchDraft('')}
          placeholder="Search filename, alt text, or tags..."
          className="w-full xl:max-w-xs"
        />

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="w-36">
            <Select
              aria-label="Filter by format"
              value={format}
              onChange={(e) => updateParam('format', e.target.value)}
              options={FORMAT_OPTIONS}
            />
          </div>
          <div className="w-36">
            <Select
              aria-label="Filter by source"
              value={source}
              onChange={(e) => updateParam('source', e.target.value)}
              options={SOURCE_OPTIONS}
            />
          </div>
          <Button
            type="button"
            variant={isFavorite === 'true' ? 'accent' : 'secondary'}
            size="sm"
            leftIcon={
              <Heart className={cn('h-3.5 w-3.5', isFavorite === 'true' && 'fill-current')} />
            }
            onClick={() => updateParam('isFavorite', isFavorite === 'true' ? '' : 'true')}
          >
            Favorites
          </Button>
          <div className="w-48">
            <Select
              aria-label="Sort images"
              value={sort}
              onChange={(e) => updateParam('sort', e.target.value)}
              options={SORT_OPTIONS}
            />
          </div>
          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              Clear
            </Button>
          )}
        </div>
      </div>

      {/* Bulk action bar */}
      {selectedIds.length > 0 && (
        <Card
          padded
          className="flex flex-wrap items-center justify-between gap-3 border-[var(--color-accent)]/30 bg-[var(--color-accent-soft)]/50"
        >
          <p className="text-sm font-semibold text-[var(--color-ink)]">
            {selectedIds.length} {selectedIds.length === 1 ? 'image' : 'images'} selected
          </p>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => dispatch(clearMediaSelection())}>
              Clear selection
            </Button>
            <Button
              variant="danger"
              size="sm"
              leftIcon={<Trash2 className="h-3.5 w-3.5" />}
              onClick={() => setBulkDeleteOpen(true)}
            >
              Delete selected
            </Button>
          </div>
        </Card>
      )}

      {/* Grid / Empty / Error */}
      {error ? (
        <ErrorState title="Could not load media library" message={error} onRetry={refreshAll} />
      ) : loadingList && items.length === 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((idx) => (
            <Card key={idx} className="overflow-hidden">
              <Skeleton className="aspect-[4/3] w-full rounded-none" />
              <div className="space-y-2 p-3.5">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </Card>
          ))}
        </div>
      ) : items.length === 0 ? (
        hasFilters ? (
          <EmptyState
            icon={<ImagePlus className="h-6 w-6" />}
            title="No images match your filters"
            description="Try adjusting your search query or clearing your active filters."
            actionLabel="Clear filters"
            onAction={clearFilters}
          />
        ) : (
          <EmptyState
            icon={<ImagePlus className="h-6 w-6" />}
            title="Your Media Library is empty"
            description="Upload personal photos, inspiration shots, and visual references once — then reuse them across any vision board."
            actionLabel="Upload Images"
            onAction={() => setUploadOpen(true)}
          />
        )
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {items.map((asset) => (
            <MediaCard
              key={asset._id}
              asset={asset}
              timeZone={timeZone}
              selected={selectedIds.includes(asset._id)}
              onToggleSelect={(id) => dispatch(toggleMediaSelection(id))}
              onPreview={(item) => setActiveAsset(item)}
              onEdit={(item) => setActiveAsset(item)}
              onToggleFavorite={handleToggleFavorite}
              onDelete={(item) => requestDelete(item)}
            />
          ))}
        </div>
      )}

      {pagination.totalPages > 1 && (
        <div className="flex flex-col items-center justify-between gap-3 pt-2 sm:flex-row">
          <p className="text-xs text-[var(--color-muted)]">
            Showing page {pagination.page} of {pagination.totalPages} ({pagination.totalItems}{' '}
            total)
          </p>
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            onPageChange={(nextPage) => updateParam('page', nextPage)}
          />
        </div>
      )}

      <MediaUploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUploaded={handleUploaded}
      />

      <MediaDetailModal
        open={Boolean(activeAsset)}
        asset={activeAsset}
        hasPrev={activeIndex > 0}
        hasNext={activeIndex >= 0 && activeIndex < items.length - 1}
        saving={mutating}
        onPrev={() => activeIndex > 0 && setActiveAsset(items[activeIndex - 1])}
        onNext={() =>
          activeIndex >= 0 &&
          activeIndex < items.length - 1 &&
          setActiveAsset(items[activeIndex + 1])
        }
        onClose={() => setActiveAsset(null)}
        onSaveMetadata={handleSaveMetadata}
        onToggleFavorite={handleToggleFavorite}
        onDelete={requestDelete}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title={
          deleteTarget?.forceRequired ? 'Image is currently in use' : 'Delete image permanently?'
        }
        description={
          deleteTarget?.forceRequired
            ? `"${getAssetLabel(deleteTarget?.asset)}" is currently attached to ${deleteTarget?.usage?.boardCount || 0} board(s) and ${deleteTarget?.usage?.themeCount || 0} goal(s). Confirming force delete will remove those references and delete the file from Cloudinary.`
            : `"${getAssetLabel(deleteTarget?.asset)}" will be removed from Cloudinary and your Media Library.`
        }
        confirmLabel={deleteTarget?.forceRequired ? 'Remove refs & delete' : 'Delete image'}
      />

      <ConfirmDialog
        open={bulkDeleteOpen}
        onClose={() => setBulkDeleteOpen(false)}
        onConfirm={handleConfirmBulkDelete}
        loading={deleting}
        title={`Delete ${selectedIds.length} selected images?`}
        description="Unused images will be deleted from Cloudinary and MongoDB. Images currently referenced by boards or goals will be safely skipped."
        confirmLabel="Delete unused"
      />
    </motion.div>
  );
}

export default MediaLibraryPage;

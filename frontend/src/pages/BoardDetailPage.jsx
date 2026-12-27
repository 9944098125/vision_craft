import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import {
  Compass,
  Globe,
  LayoutTemplate,
  Lock,
  MessageSquareText,
  Palette,
  Pencil,
  Plus,
  Scaling,
  Share2,
  Target,
} from 'lucide-react';
import {
  Badge,
  BoardCardSkeleton,
  Breadcrumb,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Select,
  Spinner,
} from '@/components/ui';
import { BoardFormModal } from '@/features/boards/BoardFormModal';
import { GoalFormModal } from '@/features/discovery/GoalFormModal';
import { ThemeCard } from '@/features/discovery/ThemeCard';
import { MediaPickerModal } from '@/features/media/MediaPickerModal';
import { getCategoryDisplayLabel } from '@/features/discovery/categoryIcons';
import { attachThemeAssets, detachThemeAsset } from '@/store/slices/mediaSlice';
import { fetchBoardById, fetchBoardStats, updateBoard } from '@/store/slices/boardsSlice';
import {
  createTheme,
  deleteTheme,
  fetchBoardThemes,
  fetchVisionCategories,
  reorderThemes,
  updateTheme,
} from '@/store/slices/themesSlice';
import { useNotification } from '@/hooks/useNotification';
import { formatRelativeTime } from '@/utils/formatters';
import { PAGE_TRANSITION } from '@/constants/motion';
import { ShareBoardModal } from '@/features/sharing/ShareBoardModal';
import { SocialMediaResizer } from '@/features/resizer/SocialMediaResizer';
import { CaptionGenerator } from '@/features/captions/CaptionGenerator';
import { BoardWebsiteBuilder } from '@/features/website/BoardWebsiteBuilder';
import { getEditorDocumentRequest } from '@/services/editorService';
import { fetchAiStatus } from '@/store/slices/aiSlice';

export function BoardDetailPage() {
  const { boardId } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const notification = useNotification();

  const user = useSelector((state) => state.auth.user);
  const {
    currentBoard,
    loadingCurrent,
    currentError,
    mutating: boardMutating,
  } = useSelector((state) => state.boards);
  const {
    categories,
    categoriesLoaded,
    loadingCategories,
    items: themes,
    loadingThemes,
    themesError,
    mutating: themeMutating,
  } = useSelector((state) => state.themes);

  const [editBoardOpen, setEditBoardOpen] = useState(false);
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingTheme, setEditingTheme] = useState(null);
  const [themeToDelete, setThemeToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [reordering, setReordering] = useState(false);
  const [pickerTheme, setPickerTheme] = useState(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [resizerOpen, setResizerOpen] = useState(false);
  const [resizerDoc, setResizerDoc] = useState(null);
  const [loadingResizerDoc, setLoadingResizerDoc] = useState(false);
  const [captionOpen, setCaptionOpen] = useState(false);
  const [websiteOpen, setWebsiteOpen] = useState(false);

  const defaultTargetYear =
    currentBoard?.targetYear || user?.preferences?.defaultTargetYear || 2027;

  useEffect(() => {
    const boardPromise = dispatch(fetchBoardById(boardId));
    const themesPromise = dispatch(fetchBoardThemes(boardId));
    if (!categoriesLoaded && !loadingCategories) {
      dispatch(fetchVisionCategories());
    }
    return () => {
      boardPromise.abort();
      themesPromise.abort();
    };
  }, [dispatch, boardId, categoriesLoaded, loadingCategories]);

  const statusCounts = useMemo(() => {
    const counts = { total: themes.length, active: 0, completed: 0, draft: 0 };
    for (const item of themes) {
      if (item.status === 'active') counts.active += 1;
      else if (item.status === 'completed') counts.completed += 1;
      else if (item.status === 'draft') counts.draft += 1;
    }
    return counts;
  }, [themes]);

  const categoryLabels = useMemo(() => {
    const seen = new Set();
    const list = [];
    for (const t of themes) {
      const label = getCategoryDisplayLabel(t, categories);
      if (!seen.has(label)) {
        seen.add(label);
        list.push(label);
      }
    }
    return list;
  }, [themes, categories]);

  const filteredThemes = useMemo(() => {
    if (!categoryFilter) return themes;
    return themes.filter((t) => getCategoryDisplayLabel(t, categories) === categoryFilter);
  }, [themes, categoryFilter, categories]);

  const handleBoardEditSubmit = async (payload) => {
    const result = await dispatch(updateBoard({ boardId, payload }));
    if (updateBoard.fulfilled.match(result)) {
      setEditBoardOpen(false);
      notification.success('Board details updated.', 'Saved');
      dispatch(fetchBoardStats());
      return {};
    }
    return {
      error: result.payload?.message || 'Unable to update board.',
      errors: result.payload?.errors || [],
    };
  };

  const handleGoalSubmit = async (payload) => {
    if (editingTheme) {
      const result = await dispatch(updateTheme({ boardId, themeId: editingTheme._id, payload }));
      if (updateTheme.fulfilled.match(result)) {
        setGoalModalOpen(false);
        setEditingTheme(null);
        notification.success('Goal updated.', 'Saved');
        dispatch(fetchBoardStats());
        return {};
      }
      return {
        error: result.payload?.message || 'Unable to update goal.',
        errors: result.payload?.errors || [],
      };
    }

    const result = await dispatch(createTheme({ boardId, payload }));
    if (createTheme.fulfilled.match(result)) {
      setGoalModalOpen(false);
      notification.success(`Added "${result.payload.name}".`, 'Goal added');
      dispatch(fetchBoardStats());
      return {};
    }
    return {
      error: result.payload?.message || 'Unable to add goal.',
      errors: result.payload?.errors || [],
    };
  };

  const handleConfirmDeleteTheme = async () => {
    if (!themeToDelete) return;
    setDeleting(true);
    const title = themeToDelete.name;
    const result = await dispatch(deleteTheme({ boardId, themeId: themeToDelete._id }));
    setDeleting(false);
    setThemeToDelete(null);

    if (deleteTheme.fulfilled.match(result)) {
      notification.info(`Removed "${title}".`, 'Goal deleted');
      dispatch(fetchBoardStats());
    } else {
      notification.error(result.payload?.message || 'Failed to delete goal.');
    }
  };

  const handleAttachMedia = async (selectedAssets) => {
    if (!pickerTheme || !selectedAssets.length) return;
    const result = await dispatch(
      attachThemeAssets({
        boardId,
        themeId: pickerTheme._id,
        assetIds: selectedAssets.map((a) => a._id),
      })
    );
    setPickerTheme(null);
    if (attachThemeAssets.fulfilled.match(result)) {
      notification.success(
        `Attached ${selectedAssets.length} ${selectedAssets.length === 1 ? 'image' : 'images'} to "${pickerTheme.name}".`,
        'Images attached'
      );
    } else {
      notification.error(result.payload?.message || 'Could not attach images.');
    }
  };

  const handleDetachMedia = async (theme, assetId) => {
    const result = await dispatch(detachThemeAsset({ boardId, themeId: theme._id, assetId }));
    if (detachThemeAsset.fulfilled.match(result)) {
      notification.info('Image removed from goal (kept in Media Library).', 'Detached');
    } else {
      notification.error(result.payload?.message || 'Could not remove image.');
    }
  };

  const handleMove = async (fromIdx, toIdx) => {
    if (toIdx < 0 || toIdx >= themes.length) return;
    const nextOrder = [...themes];
    const [moved] = nextOrder.splice(fromIdx, 1);
    nextOrder.splice(toIdx, 0, moved);

    setReordering(true);
    const result = await dispatch(
      reorderThemes({
        boardId,
        orderedThemeIds: nextOrder.map((t) => t._id),
      })
    );
    setReordering(false);

    if (!reorderThemes.fulfilled.match(result)) {
      notification.error(result.payload?.message || 'Could not reorder goals.');
    }
  };

  const handleOpenResizer = async () => {
    setLoadingResizerDoc(true);
    try {
      dispatch(fetchAiStatus());
      const res = await getEditorDocumentRequest(boardId);
      const doc = res?.data;
      setResizerDoc({
        canvasSettings: doc?.canvasSettings || currentBoard?.canvasSettings,
        elements: Array.isArray(doc?.elements) ? doc.elements : [],
      });
      setResizerOpen(true);
    } catch (err) {
      notification.error(
        err?.message || 'Could not load board layout for resizing.',
        'Resizer unavailable'
      );
    } finally {
      setLoadingResizerDoc(false);
    }
  };

  if (loadingCurrent && currentBoard?._id !== boardId) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" tone="accent" label="Loading vision board" />
      </div>
    );
  }

  if (currentError || (!loadingCurrent && !currentBoard)) {
    return (
      <ErrorState
        title="Vision board unavailable"
        message={currentError || 'This vision board could not be found or you do not have access.'}
        retryLabel="Back to My Boards"
        onRetry={() => navigate('/boards')}
      />
    );
  }

  const discoveryStatus = currentBoard.discovery?.completionStatus || 'not_started';
  const discoveryLabel =
    discoveryStatus === 'completed'
      ? 'Refine Discovery'
      : discoveryStatus === 'in_progress'
        ? 'Resume Discovery'
        : 'Start Vision Discovery';

  return (
    <motion.div {...PAGE_TRANSITION} className="space-y-7">
      <Breadcrumb
        items={[
          { label: 'Dashboard', to: '/dashboard' },
          { label: 'My Boards', to: '/boards' },
          { label: currentBoard.title },
        ]}
      />

      {/* Board Header */}
      <Card padded className="flex flex-col justify-between gap-5 lg:flex-row lg:items-start">
        <div className="min-w-0 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={currentBoard.visibility === 'public' ? 'success' : 'neutral'} size="sm">
              {currentBoard.visibility === 'public' ? (
                <Globe className="h-3 w-3" aria-hidden="true" />
              ) : (
                <Lock className="h-3 w-3" aria-hidden="true" />
              )}
              {currentBoard.visibility === 'public' ? 'Public' : 'Private'}
            </Badge>
            <Badge variant="accent" size="sm">
              Target {currentBoard.targetYear}
            </Badge>
            {currentBoard.status === 'archived' && (
              <Badge variant="warning" size="sm">
                Archived
              </Badge>
            )}
            <span className="text-xs text-[var(--color-subtle)]">
              Updated{' '}
              {formatRelativeTime(
                currentBoard.lastEditedAt || currentBoard.updatedAt,
                user?.preferences?.timezone
              )}
            </span>
          </div>

          <h1 className="vc-font-display text-4xl leading-tight text-[var(--color-ink)] sm:text-5xl">
            {currentBoard.title}
          </h1>

          {currentBoard.description && (
            <p className="max-w-2xl text-sm leading-relaxed text-[var(--color-muted)]">
              {currentBoard.description}
            </p>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<LayoutTemplate className="h-3.5 w-3.5" />}
            onClick={() => setWebsiteOpen(true)}
          >
            Convert to Website
          </Button>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<MessageSquareText className="h-3.5 w-3.5" />}
            onClick={() => {
              dispatch(fetchAiStatus());
              setCaptionOpen(true);
            }}
          >
            Generate Caption
          </Button>
          <Button
            variant="secondary"
            size="sm"
            loading={loadingResizerDoc}
            leftIcon={<Scaling className="h-3.5 w-3.5" />}
            onClick={handleOpenResizer}
          >
            Resize for Social Media
          </Button>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Share2 className="h-3.5 w-3.5" />}
            onClick={() => setShareModalOpen(true)}
          >
            Share
          </Button>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Pencil className="h-3.5 w-3.5" />}
            onClick={() => setEditBoardOpen(true)}
          >
            Edit details
          </Button>
          <Link to={`/boards/${boardId}/discover`}>
            <Button variant="secondary" size="sm" leftIcon={<Compass className="h-3.5 w-3.5" />}>
              {discoveryLabel}
            </Button>
          </Link>
          <Link to={`/boards/${boardId}/editor`}>
            <Button variant="primary" size="sm" leftIcon={<Palette className="h-3.5 w-3.5" />}>
              Open Editor
            </Button>
          </Link>
        </div>
      </Card>

      {/* Summary metrics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Goals & Themes', value: statusCounts.total },
          { label: 'Active Goals', value: statusCounts.active },
          { label: 'Completed', value: statusCounts.completed },
          { label: 'Life Categories', value: categoryLabels.length },
        ].map((stat) => (
          <Card key={stat.label} padded className="space-y-1">
            <p className="text-xs font-medium text-[var(--color-muted)]">{stat.label}</p>
            <p className="text-2xl font-bold text-[var(--color-ink)] tabular-nums">{stat.value}</p>
          </Card>
        ))}
      </div>

      {/* Category Pills & Controls */}
      <section className="space-y-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-lg font-bold text-[var(--color-ink)]">Goals &amp; visual scenes</h2>
            <p className="text-xs text-[var(--color-muted)]">
              Organize your aspirations, refine visual scenes, and reorder priorities for this
              board.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {categoryLabels.length > 0 && (
              <div className="w-48">
                <Select
                  aria-label="Filter goals by category"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  options={[
                    { value: '', label: 'All categories' },
                    ...categoryLabels.map((label) => ({ value: label, label })),
                  ]}
                />
              </div>
            )}

            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => {
                setEditingTheme(null);
                setGoalModalOpen(true);
              }}
            >
              Add goal
            </Button>
          </div>
        </div>

        {categoryLabels.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {categoryLabels.map((label) => (
              <button
                key={label}
                type="button"
                onClick={() => setCategoryFilter((prev) => (prev === label ? '' : label))}
                className="vc-focus-ring cursor-pointer rounded-full"
              >
                <Badge variant={categoryFilter === label ? 'accent' : 'neutral'} size="sm">
                  {label}
                </Badge>
              </button>
            ))}
          </div>
        )}

        {themesError ? (
          <ErrorState
            title="Could not load goals"
            message={themesError}
            onRetry={() => dispatch(fetchBoardThemes(boardId))}
          />
        ) : loadingThemes && themes.length === 0 ? (
          <div className="grid gap-4 md:grid-cols-2">
            {[0, 1].map((idx) => (
              <BoardCardSkeleton key={idx} />
            ))}
          </div>
        ) : filteredThemes.length === 0 ? (
          <EmptyState
            icon={<Target className="h-6 w-6" />}
            title={categoryFilter ? 'No goals in this category' : 'No goals added yet'}
            description={
              categoryFilter
                ? 'Try clearing the category filter or add a new goal.'
                : 'Start guided Vision Discovery to turn your aspirations into structured goals, visual scenes, and affirmations.'
            }
            actionLabel={categoryFilter ? 'Show all categories' : discoveryLabel}
            onAction={() =>
              categoryFilter ? setCategoryFilter('') : navigate(`/boards/${boardId}/discover`)
            }
            secondaryLabel={categoryFilter ? undefined : 'Add a goal directly'}
            onSecondaryAction={
              categoryFilter
                ? undefined
                : () => {
                    setEditingTheme(null);
                    setGoalModalOpen(true);
                  }
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filteredThemes.map((theme) => {
              const globalIndex = themes.findIndex((t) => t._id === theme._id);
              return (
                <ThemeCard
                  key={theme._id}
                  theme={theme}
                  categories={categories}
                  index={globalIndex}
                  total={themes.length}
                  reordering={reordering || Boolean(categoryFilter)}
                  onMoveUp={(idx) => handleMove(idx, idx - 1)}
                  onMoveDown={(idx) => handleMove(idx, idx + 1)}
                  onEdit={(item) => {
                    setEditingTheme(item);
                    setGoalModalOpen(true);
                  }}
                  onDelete={(item) => setThemeToDelete(item)}
                  onAttachMedia={(item) => setPickerTheme(item)}
                  onDetachMedia={handleDetachMedia}
                />
              );
            })}
          </div>
        )}
      </section>

      <BoardFormModal
        open={editBoardOpen}
        mode="edit"
        initialBoard={currentBoard}
        defaultTargetYear={defaultTargetYear}
        loading={boardMutating}
        onClose={() => setEditBoardOpen(false)}
        onSubmit={handleBoardEditSubmit}
      />

      <ShareBoardModal
        open={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        board={currentBoard}
        onBoardChanged={() => dispatch(fetchBoardById(boardId))}
      />

      {resizerOpen && resizerDoc && (
        <SocialMediaResizer
          open={resizerOpen}
          boardId={boardId}
          boardTitle={currentBoard.title}
          targetYear={currentBoard.targetYear}
          canvasSettings={resizerDoc.canvasSettings}
          elements={resizerDoc.elements}
          onClose={() => setResizerOpen(false)}
          onExportSuccess={(res) =>
            notification.success(`Exported ${res.filename}.`, 'Social export complete')
          }
          onSavedAsNewBoard={(created) => {
            dispatch(fetchBoardStats());
            notification.success(
              `Saved resized copy "${created?.title || 'New board'}". Your original board is untouched.`,
              'New board created'
            );
          }}
        />
      )}

      {captionOpen && (
        <CaptionGenerator
          open={captionOpen}
          boardId={boardId}
          boardTitle={currentBoard.title}
          onClose={() => setCaptionOpen(false)}
          onNotify={(msg, isErr) => (isErr ? notification.error(msg) : notification.success(msg))}
        />
      )}

      {websiteOpen && (
        <BoardWebsiteBuilder
          open={websiteOpen}
          boardId={boardId}
          boardTitle={currentBoard.title}
          onClose={() => setWebsiteOpen(false)}
          onNotify={(msg, isErr) => (isErr ? notification.error(msg) : notification.success(msg))}
        />
      )}

      <GoalFormModal
        open={goalModalOpen}
        mode={editingTheme ? 'edit' : 'create'}
        initialGoal={editingTheme}
        categories={categories}
        defaultTargetYear={defaultTargetYear}
        loading={themeMutating}
        onClose={() => {
          setGoalModalOpen(false);
          setEditingTheme(null);
        }}
        onSubmit={handleGoalSubmit}
      />

      <ConfirmDialog
        open={Boolean(themeToDelete)}
        onClose={() => setThemeToDelete(null)}
        onConfirm={handleConfirmDeleteTheme}
        loading={deleting}
        title="Delete goal?"
        description={`"${themeToDelete?.name}" will be removed from this board and unlinked from any canvas elements.`}
        confirmLabel="Delete goal"
      />

      <MediaPickerModal
        open={Boolean(pickerTheme)}
        multiple
        title={`Attach images to "${pickerTheme?.name || ''}"`}
        description="Reuse images from your Media Library without duplicating uploads."
        confirmLabel="Attach selected"
        existingIds={
          Array.isArray(pickerTheme?.imageAssets)
            ? pickerTheme.imageAssets.map((a) => (typeof a === 'object' ? a._id : a))
            : []
        }
        onClose={() => setPickerTheme(null)}
        onConfirm={handleAttachMedia}
      />
    </motion.div>
  );
}

export default BoardDetailPage;

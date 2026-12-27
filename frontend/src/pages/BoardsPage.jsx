import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import { Archive, FolderOpen, Grid2x2, List, Plus, Sparkles } from 'lucide-react';
import {
  BoardCardSkeleton,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  IconButton,
  Pagination,
  SearchInput,
  Select,
  Tabs,
} from '@/components/ui';
import { BoardCard } from '@/features/boards/BoardCard';
import { BoardFormModal } from '@/features/boards/BoardFormModal';
import { AIBoardGeneratorModal } from '@/features/aiBoard/AIBoardGeneratorModal';
import { fetchAiStatus } from '@/store/slices/aiSlice';
import {
  archiveBoard,
  createBoard,
  deleteBoard,
  duplicateBoard,
  fetchBoards,
  restoreBoard,
  updateBoard,
} from '@/store/slices/boardsSlice';
import { useNotification } from '@/hooks/useNotification';
import { PAGE_TRANSITION } from '@/constants/motion';

const SORT_OPTIONS = [
  { value: 'updated_desc', label: 'Recently updated' },
  { value: 'created_desc', label: 'Recently created' },
  { value: 'created_asc', label: 'Oldest created' },
  { value: 'title_asc', label: 'Alphabetical (A–Z)' },
  { value: 'title_desc', label: 'Alphabetical (Z–A)' },
  { value: 'year_desc', label: 'Target year (newest)' },
  { value: 'year_asc', label: 'Target year (oldest)' },
];

const VISIBILITY_FILTERS = [
  { value: '', label: 'All visibility' },
  { value: 'private', label: 'Private only' },
  { value: 'public', label: 'Public only' },
];

const YEAR_FILTERS = [
  { value: '', label: 'All years' },
  { value: '2026', label: '2026' },
  { value: '2027', label: '2027' },
  { value: '2028', label: '2028' },
  { value: '2029', label: '2029' },
  { value: '2030', label: '2030' },
];

export function BoardsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const notification = useNotification();

  const user = useSelector((state) => state.auth.user);
  const { items, pagination, loadingList, error, mutating } = useSelector((state) => state.boards);

  const status = searchParams.get('status') || 'active';
  const visibility = searchParams.get('visibility') || '';
  const targetYear = searchParams.get('targetYear') || '';
  const sort = searchParams.get('sort') || 'updated_desc';
  const page = Number.parseInt(searchParams.get('page') || '1', 10) || 1;
  const urlSearch = searchParams.get('search') || '';

  const [searchDraft, setSearchDraft] = useState(urlSearch);
  const [viewMode, setViewMode] = useState('grid');
  const [createOpen, setCreateOpen] = useState(false);
  const [aiCreateOpen, setAiCreateOpen] = useState(false);
  const [editingBoard, setEditingBoard] = useState(null);
  const [boardToArchive, setBoardToArchive] = useState(null);
  const [boardToDelete, setBoardToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const shouldOpenCreate = searchParams.get('create') === '1';

  useEffect(() => {
    if (!shouldOpenCreate) return;
    setCreateOpen(true);
    const next = new URLSearchParams(searchParams);
    next.delete('create');
    setSearchParams(next, { replace: true });
  }, [shouldOpenCreate, searchParams, setSearchParams]);

  const defaultTargetYear = user?.preferences?.defaultTargetYear || 2027;

  useEffect(() => {
    setSearchDraft(urlSearch);
  }, [urlSearch]);

  // Debounce URL-synchronized search input to avoid redundant API calls
  useEffect(() => {
    const trimmed = searchDraft.trim();
    if (trimmed === urlSearch) return undefined;

    const timer = setTimeout(() => {
      const next = new URLSearchParams(searchParams);
      if (trimmed) {
        next.set('search', trimmed);
      } else {
        next.delete('search');
      }
      next.set('page', '1');
      setSearchParams(next, { replace: true });
    }, 300);

    return () => clearTimeout(timer);
  }, [searchDraft, urlSearch, searchParams, setSearchParams]);

  useEffect(() => {
    const promise = dispatch(
      fetchBoards({
        status,
        visibility: visibility || undefined,
        targetYear: targetYear ? Number.parseInt(targetYear, 10) : undefined,
        sort,
        search: urlSearch || undefined,
        page,
        limit: 9,
      })
    );
    return () => promise.abort();
  }, [dispatch, status, visibility, targetYear, sort, urlSearch, page]);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) {
      next.set(key, String(value));
    } else {
      next.delete(key);
    }
    if (key !== 'page') {
      next.set('page', '1');
    }
    setSearchParams(next, { replace: true });
  };

  const clearFilters = () => {
    setSearchDraft('');
    setSearchParams({ status: 'active' }, { replace: true });
  };

  const refetchList = () => {
    dispatch(
      fetchBoards({
        status,
        visibility: visibility || undefined,
        targetYear: targetYear ? Number.parseInt(targetYear, 10) : undefined,
        sort,
        search: urlSearch || undefined,
        page,
        limit: 9,
      })
    );
  };

  const handleCreateSubmit = async (payload) => {
    const result = await dispatch(createBoard(payload));
    if (createBoard.fulfilled.match(result)) {
      setCreateOpen(false);
      notification.success(`Created "${result.payload.title}".`, 'Board created');
      navigate(`/boards/${result.payload._id}/editor`);
      return {};
    }
    return {
      error: result.payload?.message || 'Unable to create board.',
      errors: result.payload?.errors || [],
    };
  };

  const handleEditSubmit = async (payload) => {
    if (!editingBoard) return {};
    const result = await dispatch(updateBoard({ boardId: editingBoard._id, payload }));
    if (updateBoard.fulfilled.match(result)) {
      setEditingBoard(null);
      notification.success('Board details updated.', 'Saved');
      return {};
    }
    return {
      error: result.payload?.message || 'Unable to update board.',
      errors: result.payload?.errors || [],
    };
  };

  const handleDuplicate = async (board) => {
    const result = await dispatch(duplicateBoard(board._id));
    if (duplicateBoard.fulfilled.match(result)) {
      notification.success(`Duplicated as "${result.payload.title}".`, 'Board duplicated');
      refetchList();
    } else {
      notification.error(result.payload?.message || 'Failed to duplicate board.');
    }
  };

  const handleToggleVisibility = async (board) => {
    const nextVisibility = board.visibility === 'public' ? 'private' : 'public';
    const result = await dispatch(
      updateBoard({ boardId: board._id, payload: { visibility: nextVisibility } })
    );
    if (updateBoard.fulfilled.match(result)) {
      notification.success(`Board is now ${nextVisibility}.`, 'Visibility updated');
      if (visibility && visibility !== nextVisibility) {
        refetchList();
      }
    } else {
      notification.error(result.payload?.message || 'Failed to update visibility.');
    }
  };

  const handleConfirmArchive = async () => {
    if (!boardToArchive) return;
    const result = await dispatch(archiveBoard(boardToArchive._id));
    setBoardToArchive(null);
    if (archiveBoard.fulfilled.match(result)) {
      notification.info(`Archived "${result.payload.title}".`, 'Board archived');
      refetchList();
    } else {
      notification.error(result.payload?.message || 'Failed to archive board.');
    }
  };

  const handleRestore = async (board) => {
    const result = await dispatch(restoreBoard(board._id));
    if (restoreBoard.fulfilled.match(result)) {
      notification.success(`Restored "${result.payload.title}".`, 'Board restored');
      refetchList();
    } else {
      notification.error(result.payload?.message || 'Failed to restore board.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!boardToDelete) return;
    setDeleting(true);
    const title = boardToDelete.title;
    const result = await dispatch(deleteBoard(boardToDelete._id));
    setDeleting(false);
    setBoardToDelete(null);

    if (deleteBoard.fulfilled.match(result)) {
      notification.info(`Deleted "${title}".`, 'Board deleted');
      refetchList();
    } else {
      notification.error(result.payload?.message || 'Failed to delete board.');
    }
  };

  const hasFilters = Boolean(urlSearch || visibility || targetYear || status !== 'active');

  return (
    <motion.div {...PAGE_TRANSITION} className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="vc-font-display text-4xl leading-tight text-[var(--color-ink)] sm:text-5xl">
            My Vision Boards
          </h1>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            Organize, filter, duplicate, and archive your boards in one workspace.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            size="md"
            leftIcon={<Sparkles className="h-4 w-4 text-[var(--color-accent)]" />}
            onClick={() => {
              dispatch(fetchAiStatus());
              setAiCreateOpen(true);
            }}
          >
            Create Board with AI
          </Button>
          <Button
            variant="primary"
            size="md"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => setCreateOpen(true)}
          >
            Create Vision Board
          </Button>
        </div>
      </div>

      {/* Tabs + Controls */}
      <div className="space-y-4">
        <Tabs
          ariaLabel="Board status filter"
          activeTab={status}
          onChange={(nextStatus) => updateParam('status', nextStatus)}
          tabs={[
            { id: 'active', label: 'Active' },
            { id: 'archived', label: 'Archived' },
            { id: 'all', label: 'All' },
          ]}
        />

        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <SearchInput
            value={searchDraft}
            onChange={(e) => setSearchDraft(e.target.value)}
            onClear={() => setSearchDraft('')}
            placeholder="Search by title or description..."
            className="w-full xl:max-w-xs"
          />

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="w-40">
              <Select
                aria-label="Filter by visibility"
                value={visibility}
                onChange={(e) => updateParam('visibility', e.target.value)}
                options={VISIBILITY_FILTERS}
              />
            </div>

            <div className="w-36">
              <Select
                aria-label="Filter by target year"
                value={targetYear}
                onChange={(e) => updateParam('targetYear', e.target.value)}
                options={YEAR_FILTERS}
              />
            </div>

            <div className="w-52">
              <Select
                aria-label="Sort boards"
                value={sort}
                onChange={(e) => updateParam('sort', e.target.value)}
                options={SORT_OPTIONS}
              />
            </div>

            <div
              role="group"
              aria-label="View mode"
              className="inline-flex items-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-0.5"
            >
              <IconButton
                label="Grid view"
                size="sm"
                active={viewMode === 'grid'}
                onClick={() => setViewMode('grid')}
              >
                <Grid2x2 className="h-4 w-4" aria-hidden="true" />
              </IconButton>
              <IconButton
                label="List view"
                size="sm"
                active={viewMode === 'list'}
                onClick={() => setViewMode('list')}
              >
                <List className="h-4 w-4" aria-hidden="true" />
              </IconButton>
            </div>

            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Results */}
      {error ? (
        <ErrorState title="Could not load your boards" message={error} onRetry={refetchList} />
      ) : loadingList && items.length === 0 ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((idx) => (
            <BoardCardSkeleton key={idx} />
          ))}
        </div>
      ) : items.length === 0 ? (
        status === 'archived' && !urlSearch && !visibility && !targetYear ? (
          <EmptyState
            icon={<Archive className="h-6 w-6" />}
            title="No archived boards"
            description="When you archive a vision board, it stays safely stored here until you restore it."
            actionLabel="View active boards"
            onAction={() => updateParam('status', 'active')}
          />
        ) : hasFilters ? (
          <EmptyState
            icon={<FolderOpen className="h-6 w-6" />}
            title="No matching vision boards"
            description="Try adjusting your search query or clearing your active filters."
            actionLabel="Clear filters"
            onAction={clearFilters}
          />
        ) : (
          <EmptyState
            icon={<FolderOpen className="h-6 w-6" />}
            title="No vision boards yet"
            description="Start shaping your goals into visual clarity by creating your first vision board."
            actionLabel="Create Your First Vision Board"
            onAction={() => setCreateOpen(true)}
          />
        )
      ) : viewMode === 'grid' ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((board) => (
            <BoardCard
              key={board._id}
              board={board}
              timeZone={user?.preferences?.timezone}
              viewMode="grid"
              onOpen={(b, target) =>
                navigate(target === 'goals' ? `/boards/${b._id}` : `/boards/${b._id}/editor`)
              }
              onEdit={(b) => setEditingBoard(b)}
              onDuplicate={handleDuplicate}
              onToggleVisibility={handleToggleVisibility}
              onArchive={(b) => setBoardToArchive(b)}
              onRestore={handleRestore}
              onDelete={(b) => setBoardToDelete(b)}
            />
          ))}
        </div>
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-[var(--color-border)]">
            {items.map((board) => (
              <BoardCard
                key={board._id}
                board={board}
                timeZone={user?.preferences?.timezone}
                viewMode="list"
                onOpen={(b, target) =>
                  navigate(target === 'goals' ? `/boards/${b._id}` : `/boards/${b._id}/editor`)
                }
                onEdit={(b) => setEditingBoard(b)}
                onDuplicate={handleDuplicate}
                onToggleVisibility={handleToggleVisibility}
                onArchive={(b) => setBoardToArchive(b)}
                onRestore={handleRestore}
                onDelete={(b) => setBoardToDelete(b)}
              />
            ))}
          </ul>
        </Card>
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

      <BoardFormModal
        open={createOpen}
        mode="create"
        defaultTargetYear={defaultTargetYear}
        loading={mutating}
        onClose={() => setCreateOpen(false)}
        onSubmit={handleCreateSubmit}
      />

      {aiCreateOpen && (
        <AIBoardGeneratorModal
          open={aiCreateOpen}
          defaultTargetYear={defaultTargetYear}
          onClose={() => setAiCreateOpen(false)}
          onBoardCreated={(created, meta) => {
            setAiCreateOpen(false);
            refetchList();
            if (meta?.themesWarning) {
              notification.warning(meta.themesWarning, 'Board created with warning');
            } else {
              notification.success(
                `Created "${created?.title || 'AI Vision Board'}".`,
                'Board created'
              );
            }
            if (created?._id) navigate(`/boards/${created._id}/editor`);
          }}
        />
      )}

      <BoardFormModal
        open={Boolean(editingBoard)}
        mode="edit"
        initialBoard={editingBoard}
        defaultTargetYear={defaultTargetYear}
        loading={mutating}
        onClose={() => setEditingBoard(null)}
        onSubmit={handleEditSubmit}
      />

      <ConfirmDialog
        open={Boolean(boardToArchive)}
        onClose={() => setBoardToArchive(null)}
        onConfirm={handleConfirmArchive}
        variant="default"
        title="Archive vision board?"
        description={`"${boardToArchive?.title}" will move out of your active board list. You can restore it anytime.`}
        confirmLabel="Archive"
      />

      <ConfirmDialog
        open={Boolean(boardToDelete)}
        onClose={() => setBoardToDelete(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Delete vision board?"
        description={`"${boardToDelete?.title}" will be removed from listings and active share links will be revoked. Reusable media assets remain safe.`}
        confirmLabel="Delete board"
      />
    </motion.div>
  );
}

export default BoardsPage;

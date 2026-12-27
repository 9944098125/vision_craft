import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import { ArrowRight, Compass, FolderOpen, LayoutTemplate, Plus, Sparkles } from 'lucide-react';
import {
  Badge,
  BoardCardSkeleton,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
} from '@/components/ui';
import { BoardCard } from '@/features/boards/BoardCard';
import { BoardFormModal } from '@/features/boards/BoardFormModal';
import { AIBoardGeneratorModal } from '@/features/aiBoard/AIBoardGeneratorModal';
import { fetchAiStatus } from '@/store/slices/aiSlice';
import { DashboardStats } from '@/features/boards/DashboardStats';
import { OnboardingModal } from '@/features/onboarding/OnboardingModal';
import { isFirstTimeLogin } from '@/features/onboarding/onboardingUtils';
import { persistOnboardingSeen } from '@/store/slices/authSlice';
import {
  archiveBoard,
  createBoard,
  deleteBoard,
  duplicateBoard,
  fetchBoardStats,
  fetchRecentBoards,
  restoreBoard,
  updateBoard,
} from '@/store/slices/boardsSlice';
import { useNotification } from '@/hooks/useNotification';
import { PAGE_TRANSITION } from '@/constants/motion';

export function DashboardPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const notification = useNotification();

  const user = useSelector((state) => state.auth.user);
  const { recent, stats, loadingRecent, loadingStats, statsError, mutating } = useSelector(
    (state) => state.boards
  );

  const [createOpen, setCreateOpen] = useState(false);
  const [aiCreateOpen, setAiCreateOpen] = useState(false);
  const [editingBoard, setEditingBoard] = useState(null);
  const [boardToDelete, setBoardToDelete] = useState(null);
  const [boardToArchive, setBoardToArchive] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const defaultTargetYear = user?.preferences?.defaultTargetYear || 2027;
  const firstName = (user?.name || 'Creator').trim().split(/\s+/)[0];
  const seenWelcome = Array.isArray(user?.seenOnboarding)
    ? user.seenOnboarding.includes('welcome')
    : false;
  const showOnboarding = isFirstTimeLogin(user) && !seenWelcome;

  const completeOnboarding = () => {
    dispatch(persistOnboardingSeen(['welcome']));
  };

  useEffect(() => {
    const statsPromise = dispatch(fetchBoardStats());
    const recentPromise = dispatch(fetchRecentBoards(6));
    return () => {
      statsPromise.abort();
      recentPromise.abort();
    };
  }, [dispatch]);

  const refreshOverview = () => {
    dispatch(fetchBoardStats());
    dispatch(fetchRecentBoards(6));
  };

  const handleCreateSubmit = async (payload) => {
    const result = await dispatch(createBoard(payload));
    if (createBoard.fulfilled.match(result)) {
      setCreateOpen(false);
      notification.success(`Created "${result.payload.title}".`, 'Board created');
      dispatch(fetchBoardStats());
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
      dispatch(fetchBoardStats());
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
      dispatch(fetchBoardStats());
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
      dispatch(fetchBoardStats());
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
      refreshOverview();
    } else {
      notification.error(result.payload?.message || 'Failed to archive board.');
    }
  };

  const handleRestore = async (board) => {
    const result = await dispatch(restoreBoard(board._id));
    if (restoreBoard.fulfilled.match(result)) {
      notification.success(`Restored "${result.payload.title}".`, 'Board restored');
      refreshOverview();
    } else {
      notification.error(result.payload?.message || 'Failed to restore board.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!boardToDelete) return;
    setDeleting(true);
    const result = await dispatch(deleteBoard(boardToDelete._id));
    setDeleting(false);
    const targetTitle = boardToDelete.title;
    setBoardToDelete(null);

    if (deleteBoard.fulfilled.match(result)) {
      notification.info(`Deleted "${targetTitle}".`, 'Board deleted');
      refreshOverview();
    } else {
      notification.error(result.payload?.message || 'Failed to delete board.');
    }
  };

  const hasBoards = (stats?.totalBoards ?? 0) > 0 || recent.length > 0;

  return (
    <motion.div {...PAGE_TRANSITION} className="space-y-8">
      {/* Welcome header */}
      <section className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <Badge variant="accent" size="sm" dot>
            Target year {defaultTargetYear}
          </Badge>
          <h1 className="vc-font-display mt-2.5 text-4xl leading-tight text-[var(--color-ink)] sm:text-5xl">
            Welcome back, {firstName}.
          </h1>
          <p className="mt-1.5 text-sm text-[var(--color-muted)] sm:text-base">
            Shape your goals into visual clarity and keep your next chapter within sight.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            size="lg"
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
            size="lg"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => setCreateOpen(true)}
          >
            Create Vision Board
          </Button>
        </div>
      </section>

      {/* Real DB statistics */}
      <section aria-labelledby="stats-heading" className="space-y-3">
        <h2 id="stats-heading" className="sr-only">
          Dashboard statistics
        </h2>
        {statsError ? (
          <ErrorState
            title="Could not load statistics"
            message={statsError}
            onRetry={() => dispatch(fetchBoardStats())}
          />
        ) : (
          <DashboardStats stats={stats} loading={loadingStats} targetYear={defaultTargetYear} />
        )}
      </section>

      {/* Recent Vision Boards */}
      <section aria-labelledby="recent-boards-heading" className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2
              id="recent-boards-heading"
              className="text-lg font-semibold text-[var(--color-ink)]"
            >
              Recent vision boards
            </h2>
            <p className="text-xs text-[var(--color-muted)]">
              Your latest active boards stored in MongoDB
            </p>
          </div>
          {hasBoards && (
            <Link to="/boards">
              <Button variant="ghost" size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
                View all boards
              </Button>
            </Link>
          )}
        </div>

        {loadingRecent && recent.length === 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((idx) => (
              <BoardCardSkeleton key={idx} />
            ))}
          </div>
        ) : recent.length === 0 ? (
          <EmptyState
            icon={<FolderOpen className="h-6 w-6" />}
            title="Create your first vision board"
            description="A vision board brings your goals, visual scenes, and daily intentions together in one calm space you can revisit and refine."
            actionLabel="Create Your First Vision Board"
            onAction={() => setCreateOpen(true)}
            secondaryLabel="Browse templates"
            onSecondaryAction={() => navigate('/templates')}
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {recent.map((board) => (
              <BoardCard
                key={board._id}
                board={board}
                timeZone={user?.preferences?.timezone}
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
        )}
      </section>

      {/* Getting started cards */}
      <section aria-labelledby="quick-start-heading" className="grid gap-4 md:grid-cols-2">
        <h2 id="quick-start-heading" className="sr-only">
          Getting started
        </h2>
        <Card padded className="flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
              <Compass className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <h3 className="pt-1 text-sm font-bold text-[var(--color-ink)]">Guided Discovery</h3>
            <p className="text-xs leading-relaxed text-[var(--color-muted)]">
              Reflect on your focus areas before turning intentions into goals and scenes.
            </p>
          </div>
          <Link to="/discover" className="shrink-0">
            <Button variant="secondary" size="sm">
              Explore
            </Button>
          </Link>
        </Card>

        <Card padded className="flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-secondary-soft)] text-[var(--color-secondary)]">
              <LayoutTemplate className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <h3 className="pt-1 text-sm font-bold text-[var(--color-ink)]">
              Start from a template
            </h3>
            <p className="text-xs leading-relaxed text-[var(--color-muted)]">
              Pick a curated starting theme and tailor it directly to your target year.
            </p>
          </div>
          <Link to="/templates" className="shrink-0">
            <Button variant="secondary" size="sm">
              Browse
            </Button>
          </Link>
        </Card>
      </section>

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
            refreshOverview();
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

      <OnboardingModal
        open={showOnboarding}
        firstName={firstName}
        targetYear={defaultTargetYear}
        onClose={completeOnboarding}
        onCreateBoard={() => {
          completeOnboarding();
          setCreateOpen(true);
        }}
        onOpenDiscovery={() => {
          completeOnboarding();
          navigate('/discover');
        }}
      />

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
        description={`"${boardToArchive?.title}" will move to Archived boards. You can restore it anytime without losing data.`}
        confirmLabel="Archive"
      />

      <ConfirmDialog
        open={Boolean(boardToDelete)}
        onClose={() => setBoardToDelete(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Delete vision board?"
        description={`"${boardToDelete?.title}" will be removed from your listings and active sharing links will be revoked. Reusable media assets remain safe in your library.`}
        confirmLabel="Delete board"
      />
    </motion.div>
  );
}

export default DashboardPage;

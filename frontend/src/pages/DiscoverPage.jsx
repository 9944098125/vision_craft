import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import { ArrowRight, Compass, FolderOpen, Plus } from 'lucide-react';
import { Badge, BoardCardSkeleton, Button, Card, EmptyState } from '@/components/ui';
import { BoardFormModal } from '@/features/boards/BoardFormModal';
import { FeatureOnboardingTip } from '@/features/onboarding/FeatureOnboardingTip';
import { createBoard, fetchRecentBoards } from '@/store/slices/boardsSlice';
import { useNotification } from '@/hooks/useNotification';
import { PAGE_TRANSITION } from '@/constants/motion';

export function DiscoverPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const notification = useNotification();

  const user = useSelector((state) => state.auth.user);
  const { recent, loadingRecent, mutating } = useSelector((state) => state.boards);
  const [createOpen, setCreateOpen] = useState(false);

  const defaultTargetYear = user?.preferences?.defaultTargetYear || 2027;

  useEffect(() => {
    const promise = dispatch(fetchRecentBoards(12));
    return () => promise.abort();
  }, [dispatch]);

  const handleCreateSubmit = async (payload) => {
    const result = await dispatch(createBoard(payload));
    if (createBoard.fulfilled.match(result)) {
      setCreateOpen(false);
      notification.success(`Created "${result.payload.title}".`, 'Board created');
      navigate(`/boards/${result.payload._id}/discover`);
      return {};
    }
    return {
      error: result.payload?.message || 'Unable to create board.',
      errors: result.payload?.errors || [],
    };
  };

  return (
    <motion.div {...PAGE_TRANSITION} className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <Badge variant="accent" size="sm" dot>
            Guided Vision Discovery
          </Badge>
          <h1 className="vc-font-display mt-2 text-4xl text-[var(--color-ink)] sm:text-5xl">
            Discover your goals
          </h1>
          <p className="mt-1 max-w-xl text-sm text-[var(--color-muted)]">
            Choose a vision board below to start or resume your step-by-step discovery journey —
            from life categories to visual scenes and affirmations.
          </p>
        </div>

        <Button
          variant="primary"
          data-onboarding-target="discover-create"
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => setCreateOpen(true)}
        >
          New board &amp; discover
        </Button>
      </div>

      <FeatureOnboardingTip
        onboardingKey="discover"
        target="discover-create"
        title="Start Guided Discovery"
        description="Create or pick a board to define life chapters, write goals, and turn them into visual scenes."
        icon={Compass}
        actionLabel="Start now"
        onAction={() => setCreateOpen(true)}
      />

      {loadingRecent && recent.length === 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((idx) => (
            <BoardCardSkeleton key={idx} />
          ))}
        </div>
      ) : recent.length === 0 ? (
        <EmptyState
          icon={<FolderOpen className="h-6 w-6" />}
          title="Create a board to begin discovery"
          description="Your life categories, personal goals, visual scenes, and affirmations are saved inside a vision board so you can revisit them anytime."
          actionLabel="Create Your First Vision Board"
          onAction={() => setCreateOpen(true)}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {recent.map((board) => {
            const status = board.discovery?.completionStatus || 'not_started';
            const ctaLabel =
              status === 'completed'
                ? 'Refine discovery'
                : status === 'in_progress'
                  ? 'Resume discovery'
                  : 'Start discovery';

            return (
              <Card key={board._id} padded className="flex flex-col gap-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-lg)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
                    <Compass className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <Badge
                    variant={
                      status === 'completed'
                        ? 'success'
                        : status === 'in_progress'
                          ? 'info'
                          : 'neutral'
                    }
                    size="sm"
                  >
                    {status === 'completed'
                      ? 'Completed'
                      : status === 'in_progress'
                        ? 'In progress'
                        : 'Not started'}
                  </Badge>
                </div>

                <div>
                  <h2 className="text-base font-bold text-[var(--color-ink)]">{board.title}</h2>
                  <p className="mt-1 text-xs text-[var(--color-muted)]">
                    Target {board.targetYear} &middot; {board.themeCount || 0}{' '}
                    {board.themeCount === 1 ? 'goal' : 'goals'}
                  </p>
                </div>

                <div className="mt-auto flex items-center justify-between gap-2 pt-2">
                  <Link
                    to={`/boards/${board._id}`}
                    className="shrink-0 whitespace-nowrap text-xs font-medium text-[var(--color-muted)] hover:text-[var(--color-ink)]"
                  >
                    View goals
                  </Link>
                  <Link to={`/boards/${board._id}/discover`}>
                    <Button
                      variant="primary"
                      size="sm"
                      rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                    >
                      {ctaLabel}
                    </Button>
                  </Link>
                </div>
              </Card>
            );
          })}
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
    </motion.div>
  );
}

export default DiscoverPage;

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  Pencil,
  Plus,
  Save,
  Sparkles,
  Target,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Breadcrumb,
  Button,
  Card,
  EmptyState,
  ErrorState,
  IconButton,
  Spinner,
  Textarea,
} from '@/components/ui';
import { CategorySelector } from '@/features/discovery/CategorySelector';
import { CaptionEditor } from '@/features/discovery/CaptionEditor';
import { DISCOVERY_STEPS, DiscoveryProgress } from '@/features/discovery/DiscoveryProgress';
import { DiscoveryReview } from '@/features/discovery/DiscoveryReview';
import { GoalFormModal } from '@/features/discovery/GoalFormModal';
import { SceneEditor } from '@/features/discovery/SceneEditor';
import { AIAssistButton } from '@/features/ai/AIAssistButton';
import { AIAssistModal } from '@/features/ai/AIAssistModal';
import { fetchAiStatus } from '@/store/slices/aiSlice';
import {
  PRIORITY_BADGE_VARIANT,
  STATUS_BADGE_VARIANT,
  getCategoryDisplayLabel,
} from '@/features/discovery/categoryIcons';
import { fetchBoardById, fetchBoardStats } from '@/store/slices/boardsSlice';
import {
  bulkCreateThemes,
  deleteTheme,
  fetchBoardThemes,
  fetchVisionCategories,
  saveDiscoveryProgress,
  updateTheme,
} from '@/store/slices/themesSlice';
import { useNotification } from '@/hooks/useNotification';
import { PAGE_TRANSITION } from '@/constants/motion';

function themeDocToDraft(theme) {
  return {
    clientId: theme._id,
    _id: theme._id,
    name: theme.name || '',
    category: theme.category || 'Personal Growth',
    customCategoryName: theme.customCategoryName || '',
    goal: theme.goal || theme.name || '',
    goalDescription: theme.goalDescription || theme.description || '',
    description: theme.description || '',
    targetYear: theme.targetYear || 2027,
    targetDate: theme.targetDate ? String(theme.targetDate).slice(0, 10) : null,
    priority: theme.priority || 'medium',
    status: theme.status || 'active',
    motivation: theme.motivation || '',
    measurableOutcome: theme.measurableOutcome || '',
    sceneDescription: theme.sceneDescription || '',
    caption: theme.caption || '',
    affirmation: theme.affirmation || '',
    dirty: false,
  };
}

function draftToPayload(draft) {
  return {
    name: draft.name.trim(),
    goal: (draft.goal || draft.name).trim(),
    category: draft.category,
    customCategoryName: draft.category === 'Custom' ? draft.customCategoryName.trim() : '',
    goalDescription: (draft.goalDescription || '').trim(),
    description: (draft.goalDescription || draft.description || '').trim().slice(0, 1000),
    targetYear: Number(draft.targetYear) || 2027,
    targetDate: draft.targetDate ? draft.targetDate : null,
    priority: draft.priority || 'medium',
    status: draft.status || 'active',
    motivation: (draft.motivation || '').trim(),
    measurableOutcome: (draft.measurableOutcome || '').trim(),
    sceneDescription: (draft.sceneDescription || '').trim(),
    caption: (draft.caption || '').trim(),
    affirmation: (draft.affirmation || '').trim(),
  };
}

export function VisionDiscoveryPage() {
  const { boardId } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const notification = useNotification();

  const { currentBoard, loadingCurrent, currentError } = useSelector((state) => state.boards);
  const {
    categories,
    categoriesLoaded,
    loadingCategories,
    items: serverThemes,
    loadingThemes,
    savingDiscovery,
  } = useSelector((state) => state.themes);

  const [currentStep, setCurrentStep] = useState(0);
  const [maxReachedStep, setMaxReachedStep] = useState(0);
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [drafts, setDrafts] = useState([]);
  const [removedServerIds, setRemovedServerIds] = useState([]);
  const [stepError, setStepError] = useState('');
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingDraft, setEditingDraft] = useState(null);
  const [defaultModalCategory, setDefaultModalCategory] = useState({
    category: 'Career',
    customName: '',
  });
  const [savingFinal, setSavingFinal] = useState(false);
  const [aiModal, setAiModal] = useState({
    open: false,
    feature: null,
    context: {},
    draftId: null,
  });

  const hydratedBoardRef = useRef(null);

  useEffect(() => {
    const boardPromise = dispatch(fetchBoardById(boardId));
    const themesPromise = dispatch(fetchBoardThemes(boardId));
    if (!categoriesLoaded && !loadingCategories) {
      dispatch(fetchVisionCategories());
    }
    dispatch(fetchAiStatus());
    return () => {
      boardPromise.abort();
      themesPromise.abort();
    };
  }, [dispatch, boardId, categoriesLoaded, loadingCategories]);

  // Hydrate wizard state once both the board and its existing themes are loaded
  useEffect(() => {
    if (!currentBoard || currentBoard._id !== boardId || loadingThemes) return;
    if (hydratedBoardRef.current === boardId) return;

    hydratedBoardRef.current = boardId;
    const discovery = currentBoard.discovery || {};
    const initialStep = Math.min(Math.max(discovery.currentStep || 0, 0), 7);
    const initialMax = Math.max(initialStep, discovery.lastCompletedStep ?? -1);

    setCurrentStep(initialStep);
    setMaxReachedStep(initialMax);
    setSelectedCategories(
      Array.isArray(discovery.selectedCategories)
        ? discovery.selectedCategories.map((c) => ({
            key: c.key,
            category: c.category,
            customName: c.customName || '',
          }))
        : []
    );
    setDrafts(serverThemes.map(themeDocToDraft));
    setRemovedServerIds([]);
  }, [currentBoard, boardId, loadingThemes, serverThemes]);

  const targetYear = currentBoard?.targetYear || 2027;

  const groupedDrafts = useMemo(() => {
    return drafts.reduce((acc, goal) => {
      const label = getCategoryDisplayLabel(goal, categories);
      if (!acc[label]) acc[label] = [];
      acc[label].push(goal);
      return acc;
    }, {});
  }, [drafts, categories]);

  const persistProgress = async (
    nextStep,
    nextMaxStep = maxReachedStep,
    nextCategories = selectedCategories,
    statusOverride
  ) => {
    const completionStatus =
      statusOverride ||
      (nextStep >= 7
        ? 'completed'
        : nextStep > 0 || nextCategories.length > 0
          ? 'in_progress'
          : 'not_started');

    const result = await dispatch(
      saveDiscoveryProgress({
        boardId,
        payload: {
          currentStep: nextStep,
          lastCompletedStep: Math.max(nextMaxStep, -1),
          selectedCategories: nextCategories,
          completionStatus,
        },
      })
    );
    return saveDiscoveryProgress.fulfilled.match(result);
  };

  const syncThemesToServer = async () => {
    // 1. Delete any previously persisted themes removed during this discovery session
    for (const id of removedServerIds) {
      const res = await dispatch(deleteTheme({ boardId, themeId: id }));
      if (!deleteTheme.fulfilled.match(res)) {
        throw new Error(res.payload?.message || 'Could not remove a deleted goal.');
      }
    }

    // 2. Update any modified existing server themes
    const dirtyExisting = drafts.filter((d) => d._id && d.dirty);
    for (const item of dirtyExisting) {
      const res = await dispatch(
        updateTheme({ boardId, themeId: item._id, payload: draftToPayload(item) })
      );
      if (!updateTheme.fulfilled.match(res)) {
        throw new Error(res.payload?.message || `Could not update "${item.name}".`);
      }
    }

    // 3. Bulk create any brand-new drafts
    const newDrafts = drafts.filter((d) => !d._id);
    let createdItems = [];
    if (newDrafts.length > 0) {
      const res = await dispatch(
        bulkCreateThemes({
          boardId,
          themes: newDrafts.map(draftToPayload),
        })
      );
      if (!bulkCreateThemes.fulfilled.match(res)) {
        throw new Error(res.payload?.message || 'Could not save your new goals.');
      }
      createdItems = res.payload.items;
    }

    // Refresh local drafts so re-saving never duplicates newly created goals
    setRemovedServerIds([]);
    if (createdItems.length > 0) {
      let createIdx = 0;
      setDrafts((prev) =>
        prev.map((d) => {
          if (!d._id && createdItems[createIdx]) {
            const saved = createdItems[createIdx++];
            return themeDocToDraft(saved);
          }
          return { ...d, dirty: false };
        })
      );
    } else {
      setDrafts((prev) => prev.map((d) => ({ ...d, dirty: false })));
    }
  };

  const handleSaveDraftProgress = async () => {
    setStepError('');
    try {
      await syncThemesToServer();
      const ok = await persistProgress(
        currentStep,
        maxReachedStep,
        selectedCategories,
        'in_progress'
      );
      if (ok) {
        notification.success(
          'Your discovery draft is saved. You can resume anytime.',
          'Progress saved'
        );
      } else {
        notification.error('Could not save progress. Please try again.');
      }
    } catch (err) {
      notification.error(err.message || 'Could not save discovery draft.');
    }
  };

  const validateBeforeNext = () => {
    if (currentStep === 1 && selectedCategories.length === 0) {
      setStepError('Select at least one life category to continue.');
      return false;
    }
    if (currentStep === 2 && drafts.length === 0) {
      setStepError('Add at least one personal goal to continue to outcomes and visual scenes.');
      return false;
    }
    setStepError('');
    return true;
  };

  const handleNext = async () => {
    if (!validateBeforeNext()) return;
    const nextStep = Math.min(currentStep + 1, DISCOVERY_STEPS.length - 1);
    const nextMax = Math.max(maxReachedStep, currentStep);
    setCurrentStep(nextStep);
    setMaxReachedStep(nextMax);
    await persistProgress(nextStep, nextMax, selectedCategories, 'in_progress');
  };

  const handleBack = () => {
    setStepError('');
    setCurrentStep((prev) => Math.max(prev - 1, 0));
  };

  const handleJumpToStep = (stepId) => {
    setStepError('');
    setCurrentStep(stepId);
  };

  const handleGoalModalSubmit = async (payload) => {
    if (editingDraft) {
      setDrafts((prev) =>
        prev.map((d) =>
          d.clientId === editingDraft.clientId ? { ...d, ...payload, dirty: true } : d
        )
      );
    } else {
      const clientId = `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setDrafts((prev) => [...prev, { clientId, _id: null, ...payload, dirty: true }]);
    }
    setGoalModalOpen(false);
    setEditingDraft(null);
    setStepError('');
    return {};
  };

  const handleUpdateDraft = (clientId, patch) => {
    setDrafts((prev) =>
      prev.map((item) => (item.clientId === clientId ? { ...item, ...patch, dirty: true } : item))
    );
  };

  const handleRemoveDraft = (clientId) => {
    const target = drafts.find((item) => item.clientId === clientId);
    if (target?._id) {
      setRemovedServerIds((prev) => [...prev, target._id]);
    }
    setDrafts((prev) => prev.filter((item) => item.clientId !== clientId));
  };

  const handleCompleteDiscovery = async () => {
    setSavingFinal(true);
    setStepError('');
    try {
      await syncThemesToServer();
      const ok = await persistProgress(7, 7, selectedCategories, 'completed');
      if (!ok) {
        throw new Error('Could not mark discovery complete.');
      }
      dispatch(fetchBoardStats());
      notification.success(
        `Saved ${drafts.length} ${drafts.length === 1 ? 'goal' : 'goals'} to "${currentBoard?.title}".`,
        'Vision discovery saved'
      );
      navigate(`/boards/${boardId}`);
    } catch (err) {
      setStepError(err.message || 'Unable to save your vision discovery.');
      notification.error(err.message || 'Unable to save your vision discovery.');
    } finally {
      setSavingFinal(false);
    }
  };

  if (loadingCurrent && !currentBoard) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" tone="accent" label="Loading vision discovery" />
      </div>
    );
  }

  if (currentError || (!loadingCurrent && !currentBoard)) {
    return (
      <ErrorState
        title="Vision board unavailable"
        message={currentError || 'This vision board could not be found or you do not have access.'}
        onRetry={() => navigate('/boards')}
        retryLabel="Back to My Boards"
      />
    );
  }

  const openNewGoalForCategory = (cat) => {
    setEditingDraft(null);
    setDefaultModalCategory({
      category: cat?.category || selectedCategories[0]?.category || 'Career',
      customName: cat?.customName || '',
    });
    setGoalModalOpen(true);
  };

  return (
    <motion.div {...PAGE_TRANSITION} className="mx-auto max-w-5xl space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Breadcrumb
          items={[
            { label: 'My Boards', to: '/boards' },
            { label: currentBoard?.title || 'Board', to: `/boards/${boardId}` },
            { label: 'Vision Discovery' },
          ]}
        />

        <Button
          type="button"
          variant="ghost"
          size="sm"
          loading={savingDiscovery}
          leftIcon={<Save className="h-3.5 w-3.5" />}
          onClick={handleSaveDraftProgress}
        >
          Save progress
        </Button>
      </div>

      <Card padded className="space-y-6">
        <DiscoveryProgress
          currentStep={currentStep}
          maxReachedStep={maxReachedStep}
          onStepClick={handleJumpToStep}
        />

        {stepError && (
          <p
            role="alert"
            className="rounded-[var(--radius-md)] border border-[var(--color-danger)]/30 bg-[var(--color-danger-soft)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-danger)]"
          >
            {stepError}
          </p>
        )}

        {/* Step 0: Welcome */}
        {currentStep === 0 && (
          <div className="space-y-6 py-4 text-center sm:py-8">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
              <Compass className="h-7 w-7" aria-hidden="true" />
            </div>
            <div className="mx-auto max-w-xl space-y-3">
              <Badge variant="accent" size="sm">
                Target year {targetYear}
              </Badge>
              <h1 className="vc-font-display text-4xl leading-tight text-[var(--color-ink)] sm:text-5xl">
                Shape your vision for {currentBoard?.title}
              </h1>
              <p className="text-sm leading-relaxed text-[var(--color-muted)] sm:text-base">
                Take a few calm minutes to choose your life chapters, write clear goals, and turn
                them into vivid visual scenes and personal affirmations.
              </p>
            </div>

            <div className="mx-auto grid max-w-3xl gap-3 pt-2 text-left sm:grid-cols-3">
              {[
                {
                  title: '1. Choose chapters',
                  desc: 'Pick from 11 life categories or define your own custom chapter.',
                },
                {
                  title: '2. Clarify goals',
                  desc: 'Add priorities, target dates, motivations, and measurable outcomes.',
                },
                {
                  title: '3. Picture the scene',
                  desc: 'Translate each goal into a visual scene and short affirmation.',
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-4"
                >
                  <p className="text-sm font-bold text-[var(--color-ink)]">{item.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--color-muted)]">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Step 1: Categories */}
        {currentStep === 1 && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <AIAssistButton
                label="Suggest themes"
                onClick={() =>
                  setAiModal({
                    open: true,
                    feature: 'suggestThemes',
                    draftId: null,
                    context: {
                      boardId,
                      targetYear,
                      goals: drafts.map((d) => d.name).filter(Boolean),
                      existingCategories: selectedCategories.map((c) => c.category),
                    },
                  })
                }
              />
            </div>
            <CategorySelector
              categories={categories}
              selectedCategories={selectedCategories}
              onChange={(next) => {
                setSelectedCategories(next);
                if (stepError && next.length > 0) setStepError('');
              }}
            />
          </div>
        )}

        {/* Step 2: Goals */}
        {currentStep === 2 && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-[var(--color-ink)]">
                  Define your personal goals
                </h2>
                <p className="mt-1 text-sm text-[var(--color-muted)]">
                  Add one or more goals for each selected chapter. You can always edit or reorder
                  later.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  leftIcon={<Sparkles className="h-4 w-4" />}
                  onClick={() =>
                    setAiModal({
                      open: true,
                      feature: 'generateGoals',
                      context: { boardId, targetYear },
                      draftId: null,
                    })
                  }
                >
                  Generate goals
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  leftIcon={<Plus className="h-4 w-4" />}
                  onClick={() => openNewGoalForCategory(selectedCategories[0])}
                >
                  Add goal
                </Button>
              </div>
            </div>

            {selectedCategories.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {selectedCategories.map((cat) => {
                  const label = cat.category === 'Custom' ? cat.customName : cat.category;
                  return (
                    <Button
                      key={cat.key}
                      type="button"
                      variant="secondary"
                      size="sm"
                      leftIcon={<Plus className="h-3.5 w-3.5" />}
                      onClick={() => openNewGoalForCategory(cat)}
                    >
                      {label}
                    </Button>
                  );
                })}
              </div>
            )}

            {drafts.length === 0 ? (
              <EmptyState
                icon={<Target className="h-6 w-6" />}
                title="No goals added yet"
                description="Click any chapter chip above or use the Add goal button to capture your first intention."
                actionLabel="Add your first goal"
                onAction={() => openNewGoalForCategory(selectedCategories[0])}
              />
            ) : (
              <div className="space-y-4">
                {Object.entries(groupedDrafts).map(([label, items]) => (
                  <div key={label} className="space-y-2.5">
                    <h3 className="text-xs font-bold uppercase tracking-[0.06em] text-[var(--color-muted)]">
                      {label} ({items.length})
                    </h3>
                    <div className="grid gap-3 md:grid-cols-2">
                      {items.map((goal) => (
                        <Card key={goal.clientId} padded className="flex flex-col gap-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-[var(--color-ink)]">
                                {goal.name}
                              </p>
                              <div className="mt-1.5 flex flex-wrap gap-1.5">
                                <Badge variant={PRIORITY_BADGE_VARIANT[goal.priority]} size="sm">
                                  {goal.priority}
                                </Badge>
                                <Badge variant={STATUS_BADGE_VARIANT[goal.status]} size="sm">
                                  {goal.status}
                                </Badge>
                                <Badge variant="neutral" size="sm">
                                  {goal.targetYear}
                                </Badge>
                              </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                              <IconButton
                                label={`Action plan for ${goal.name}`}
                                size="sm"
                                onClick={() =>
                                  setAiModal({
                                    open: true,
                                    feature: 'breakdownGoal',
                                    context: {
                                      goal: goal.name,
                                      category: goal.category,
                                      description: goal.goalDescription,
                                      measurableOutcome: goal.measurableOutcome,
                                      targetYear: goal.targetYear || targetYear,
                                      boardId,
                                    },
                                    draftId: goal.clientId,
                                  })
                                }
                              >
                                <Sparkles className="h-3.5 w-3.5 text-[var(--color-accent)]" aria-hidden="true" />
                              </IconButton>
                              <IconButton
                                label={`Edit ${goal.name}`}
                                size="sm"
                                onClick={() => {
                                  setEditingDraft(goal);
                                  setGoalModalOpen(true);
                                }}
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              </IconButton>
                              <IconButton
                                label={`Remove ${goal.name}`}
                                size="sm"
                                onClick={() => handleRemoveDraft(goal.clientId)}
                              >
                                <Trash2
                                  className="h-3.5 w-3.5 text-[var(--color-danger)]"
                                  aria-hidden="true"
                                />
                              </IconButton>
                            </div>
                          </div>
                          {goal.goalDescription && (
                            <p className="text-xs leading-relaxed text-[var(--color-muted)]">
                              {goal.goalDescription}
                            </p>
                          )}
                        </Card>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Step 3: Outcomes & Motivation */}
        {currentStep === 3 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-bold text-[var(--color-ink)]">
                Describe the desired outcome
              </h2>
              <p className="mt-1 text-sm text-[var(--color-muted)]">
                Clarify why each goal matters and what success looks like. Skip any field you want
                to fill in later.
              </p>
            </div>

            <div className="space-y-4">
              {drafts.map((goal) => (
                <Card key={goal.clientId} padded className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] pb-3">
                    <h3 className="text-sm font-bold text-[var(--color-ink)]">{goal.name}</h3>
                    <Badge variant="neutral" size="sm">
                      {getCategoryDisplayLabel(goal, categories)}
                    </Badge>
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
                    <Textarea
                      label="Personal motivation / why (optional)"
                      placeholder="What excites you about achieving this?"
                      value={goal.motivation}
                      maxLength={800}
                      rows={2}
                      onChange={(e) =>
                        handleUpdateDraft(goal.clientId, { motivation: e.target.value })
                      }
                    />
                    <Textarea
                      label="Measurable outcome (optional)"
                      placeholder="e.g., Cross the 10K finish line or reach $15k saved."
                      value={goal.measurableOutcome}
                      maxLength={600}
                      rows={2}
                      onChange={(e) =>
                        handleUpdateDraft(goal.clientId, { measurableOutcome: e.target.value })
                      }
                    />
                  </div>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* Step 4: Visual scenes */}
        {currentStep === 4 && (
          <SceneEditor
            drafts={drafts}
            categories={categories}
            onUpdateDraft={handleUpdateDraft}
            onOpenAiScenes={(goal) =>
              setAiModal({
                open: true,
                feature: 'suggestScenes',
                draftId: goal.clientId,
                context: {
                  boardId,
                  goal: goal.name,
                  category: goal.category,
                  measurableOutcome: goal.measurableOutcome,
                  sceneDescription: goal.sceneDescription,
                },
              })
            }
            onOpenImagePrompt={(goal) =>
              setAiModal({
                open: true,
                feature: 'generateImagePrompt',
                draftId: goal.clientId,
                context: {
                  boardId,
                  goal: goal.name,
                  sceneDescription: goal.sceneDescription,
                },
              })
            }
          />
        )}

        {/* Step 5: Captions & affirmations */}
        {currentStep === 5 && (
          <CaptionEditor
            drafts={drafts}
            categories={categories}
            onUpdateDraft={handleUpdateDraft}
            onOpenAiCaptions={(goal) =>
              setAiModal({
                open: true,
                feature: 'generateCaptions',
                draftId: goal.clientId,
                context: {
                  boardId,
                  goal: goal.name,
                  category: goal.category,
                  sceneDescription: goal.sceneDescription,
                },
              })
            }
            onOpenAiAffirmations={(goal) =>
              setAiModal({
                open: true,
                feature: 'generateAffirmations',
                draftId: goal.clientId,
                context: {
                  boardId,
                  goal: goal.name,
                  category: goal.category,
                  motivation: goal.motivation,
                },
              })
            }
          />
        )}

        {/* Step 6: Review */}
        {currentStep === 6 && (
          <DiscoveryReview
            selectedCategories={selectedCategories}
            drafts={drafts}
            categories={categories}
            onJumpToStep={handleJumpToStep}
            onEditGoal={(goal) => {
              setEditingDraft(goal);
              setGoalModalOpen(true);
            }}
            onRemoveGoal={handleRemoveDraft}
          />
        )}

        {/* Step 7: Save & continue */}
        {currentStep === 7 && (
          <div className="space-y-6 py-4 text-center sm:py-8">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--color-secondary-soft)] text-[var(--color-secondary)]">
              <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
            </div>
            <div className="mx-auto max-w-lg space-y-2.5">
              <h2 className="vc-font-display text-3xl text-[var(--color-ink)] sm:text-4xl">
                Ready to save your vision themes?
              </h2>
              <p className="text-sm text-[var(--color-muted)]">
                You have <strong className="text-[var(--color-ink)]">{drafts.length}</strong>{' '}
                {drafts.length === 1 ? 'goal' : 'goals'} across{' '}
                <strong className="text-[var(--color-ink)]">{selectedCategories.length}</strong>{' '}
                selected {selectedCategories.length === 1 ? 'category' : 'categories'}.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => handleJumpToStep(6)}
                disabled={savingFinal}
              >
                Back to review
              </Button>
              <Button
                type="button"
                variant="primary"
                size="lg"
                loading={savingFinal}
                leftIcon={<Sparkles className="h-4 w-4" />}
                onClick={handleCompleteDiscovery}
              >
                Save &amp; view board
              </Button>
            </div>
          </div>
        )}

        {/* Footer step controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-5">
          <Button
            type="button"
            variant="ghost"
            leftIcon={<ArrowLeft className="h-4 w-4" />}
            disabled={currentStep === 0 || savingFinal}
            onClick={handleBack}
          >
            Back
          </Button>

          <div className="flex items-center gap-2.5">
            <Link to={`/boards/${boardId}`}>
              <Button type="button" variant="ghost" size="sm">
                Exit to board
              </Button>
            </Link>

            {currentStep < DISCOVERY_STEPS.length - 1 && (
              <Button
                type="button"
                variant="primary"
                rightIcon={<ArrowRight className="h-4 w-4" />}
                onClick={handleNext}
              >
                {currentStep === 0
                  ? selectedCategories.length > 0 || drafts.length > 0
                    ? 'Continue discovery'
                    : 'Start discovery'
                  : 'Continue'}
              </Button>
            )}
          </div>
        </div>
      </Card>

      <GoalFormModal
        open={goalModalOpen}
        mode={editingDraft ? 'edit' : 'create'}
        initialGoal={editingDraft}
        categories={categories}
        defaultTargetYear={targetYear}
        defaultCategory={defaultModalCategory.category}
        defaultCustomName={defaultModalCategory.customName}
        showExtendedFields={Boolean(editingDraft)}
        onClose={() => {
          setGoalModalOpen(false);
          setEditingDraft(null);
        }}
        onSubmit={handleGoalModalSubmit}
      />

      {aiModal.open && (
        <AIAssistModal
          open={aiModal.open}
          feature={aiModal.feature || 'suggestThemes'}
          context={aiModal.context}
          onClose={() => setAiModal({ open: false, feature: null, context: {}, draftId: null })}
          onAccept={(accepted) => {
            if (aiModal.feature === 'generateGoals' && accepted?.title) {
              const cat = accepted.category || 'Personal Growth';
              const key = cat.toLowerCase().replace(/[^a-z0-9]+/g, '-');
              setSelectedCategories((prev) =>
                prev.some((c) => c.key === key) ? prev : [...prev, { key, category: cat, customName: '' }]
              );
              const clientId = `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
              setDrafts((prev) => [
                ...prev,
                {
                  clientId,
                  _id: null,
                  name: accepted.title,
                  goal: accepted.title,
                  category: cat,
                  customCategoryName: '',
                  goalDescription: accepted.description || '',
                  measurableOutcome: accepted.reasonOrOutcome || '',
                  priority: accepted.priority || 'medium',
                  status: 'draft',
                  targetYear,
                },
              ]);
              notification.success(`Added "${accepted.title}" to your goals.`, 'Goal added');
            } else if (aiModal.feature === 'breakdownGoal' && aiModal.draftId && accepted?.milestones) {
              const summary = [
                accepted.milestones?.length ? `Milestones: ${accepted.milestones.join('; ')}` : '',
                accepted.weeklyActions?.length ? `Weekly: ${accepted.weeklyActions.join('; ')}` : '',
                accepted.dailyHabits?.length ? `Habits: ${accepted.dailyHabits.join('; ')}` : '',
              ]
                .filter(Boolean)
                .join('\n');
              setDrafts((prev) =>
                prev.map((d) =>
                  d.clientId === aiModal.draftId
                    ? { ...d, goalDescription: [d.goalDescription, summary].filter(Boolean).join('\n\n') }
                    : d
                )
              );
              setAiModal({ open: false, feature: null, context: {}, draftId: null });
              notification.success('Appended action plan to goal notes.', 'Plan added');
            } else if (aiModal.feature === 'suggestThemes' && accepted?.category) {
              const key =
                accepted.category === 'Custom'
                  ? `custom-${(accepted.customCategoryName || 'custom').toLowerCase().replace(/\s+/g, '-')}`
                  : accepted.category.toLowerCase().replace(/[^a-z0-9]+/g, '-');
              setSelectedCategories((prev) =>
                prev.some((c) => c.key === key)
                  ? prev
                  : [
                      ...prev,
                      {
                        key,
                        category: accepted.category,
                        customName:
                          accepted.category === 'Custom'
                            ? accepted.customCategoryName || 'Custom'
                            : '',
                      },
                    ]
              );
              const clientId = `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
              setDrafts((prev) => [
                ...prev,
                {
                  clientId,
                  _id: null,
                  name: accepted.suggestedGoal || accepted.category,
                  goal: accepted.suggestedGoal || accepted.category,
                  category: accepted.category,
                  customCategoryName:
                    accepted.category === 'Custom' ? accepted.customCategoryName || 'Custom' : '',
                  goalDescription: accepted.explanation || '',
                  description: accepted.explanation || '',
                  targetYear,
                  targetDate: null,
                  priority: accepted.suggestedPriority || 'medium',
                  status: 'active',
                  motivation: '',
                  measurableOutcome: accepted.measurableOutcome || '',
                  sceneDescription: '',
                  caption: '',
                  affirmation: '',
                  dirty: true,
                },
              ]);
              notification.success(
                `Added "${accepted.suggestedGoal}" to your draft.`,
                'Theme added'
              );
            } else if (aiModal.feature === 'suggestScenes' && aiModal.draftId) {
              handleUpdateDraft(aiModal.draftId, { sceneDescription: accepted });
              setAiModal({ open: false, feature: null, context: {}, draftId: null });
              notification.success('Scene description updated.', 'Scene applied');
            } else if (aiModal.feature === 'generateCaptions' && aiModal.draftId) {
              handleUpdateDraft(aiModal.draftId, { caption: accepted });
              setAiModal({ open: false, feature: null, context: {}, draftId: null });
              notification.success('Caption updated.', 'Caption applied');
            } else if (aiModal.feature === 'generateAffirmations' && aiModal.draftId) {
              handleUpdateDraft(aiModal.draftId, { affirmation: accepted });
              setAiModal({ open: false, feature: null, context: {}, draftId: null });
              notification.success('Affirmation updated.', 'Affirmation applied');
            }
          }}
        />
      )}
    </motion.div>
  );
}

export default VisionDiscoveryPage;

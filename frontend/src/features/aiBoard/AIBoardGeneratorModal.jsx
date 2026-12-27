import { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { AlertTriangle, ArrowLeft, ArrowRight, Check, Sparkles } from 'lucide-react';
import { Button, Modal, Skeleton, Spinner } from '@/components/ui';
import { generateBoardDraftRequest } from '@/services/aiService';
import { createBoardRequest } from '@/services/boardService';
import { bulkCreateThemesRequest } from '@/services/themeService';
import { cn } from '@/utils/cn';
import { AI_BOARD_STEPS, buildBoardPayloadFromDraft } from './aiBoardConstants';
import { AIBoardGenerationPreview } from './AIBoardGenerationPreview';
import { AIBoardGoalsStep } from './AIBoardGoalsStep';
import { AIBoardStyleStep } from './AIBoardStyleStep';
import { AIBoardThemeStep } from './AIBoardThemeStep';

const INITIAL_FORM = {
  theme: '',
  description: '',
  context: '',
  category: 'Career',
  customCategoryName: '',
  timeframe: '90_days',
  customTimeframe: '',
  targetDate: '',
  desiredOutcomes: [''],
  milestones: [],
  firstAction: '',
  visualStyle: 'Modern',
  paletteId: 'warm-minimal',
};

export function AIBoardGeneratorModal({ open, defaultTargetYear = 2027, onClose, onBoardCreated }) {
  const aiEnabled = useSelector((state) => state.ai?.enabled ?? true);
  const abortRef = useRef(null);

  const [step, setStep] = useState(0); // 0=theme, 1=goals, 2=style, 3=generating, 4=preview
  const [form, setForm] = useState({ ...INITIAL_FORM });
  const [errors, setErrors] = useState({});
  const [draft, setDraft] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  useEffect(() => {
    if (!open) {
      abortRef.current?.abort();
      abortRef.current = null;
      return undefined;
    }
    return () => {
      abortRef.current?.abort();
      abortRef.current = null;
    };
  }, [open]);

  const patchForm = (patch) => {
    setForm((prev) => ({ ...prev, ...patch }));
    setErrors((prev) => {
      const next = { ...prev };
      Object.keys(patch).forEach((k) => delete next[k]);
      return next;
    });
  };

  const validateThemeStep = () => {
    const next = {};
    if (form.theme.trim().length < 2) {
      next.theme = 'Enter a board theme or title (at least 2 characters).';
    }
    if (form.description.trim().length < 5) {
      next.description = 'Briefly describe what you want to achieve (at least 5 characters).';
    }
    if (form.category === 'Custom' && !form.customCategoryName.trim()) {
      next.customCategoryName = 'Please enter a name for your custom category.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const runGeneration = async ({ regenerate = false } = {}) => {
    if (!aiEnabled || generating) return;
    setStep(3);
    setGenerating(true);
    setGenError('');
    setCreateError('');
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const payload = {
        theme: form.theme.trim(),
        description: form.description.trim(),
        ...(form.context.trim() ? { context: form.context.trim() } : {}),
        category: form.category,
        ...(form.category === 'Custom' && form.customCategoryName.trim()
          ? { customCategoryName: form.customCategoryName.trim() }
          : {}),
        timeframe: form.timeframe,
        ...(form.timeframe === 'custom' && form.customTimeframe.trim()
          ? { customTimeframe: form.customTimeframe.trim() }
          : {}),
        ...(form.targetDate ? { targetDate: form.targetDate } : {}),
        desiredOutcomes: (form.desiredOutcomes || []).map((v) => v.trim()).filter(Boolean),
        milestones: (form.milestones || []).map((v) => v.trim()).filter(Boolean),
        ...(form.firstAction.trim() ? { firstAction: form.firstAction.trim() } : {}),
        visualStyle: form.visualStyle,
        paletteId: form.paletteId || 'warm-minimal',
        regenerate,
      };
      const res = await generateBoardDraftRequest(payload, controller.signal);
      setDraft(res?.data?.result || null);
      setStep(4);
    } catch (err) {
      if (err?.name !== 'AbortError' && err?.name !== 'CanceledError') {
        setGenError(err?.message || 'Could not generate your board right now. Please try again.');
      } else {
        setStep(2);
      }
    } finally {
      setGenerating(false);
      abortRef.current = null;
    }
  };

  const handleNext = () => {
    if (step === 0) {
      if (!validateThemeStep()) return;
      setStep(1);
    } else if (step === 1) {
      setStep(2);
    } else if (step === 2) {
      runGeneration({ regenerate: false });
    }
  };

  const handleConfirmCreate = async () => {
    if (!draft || creating) return;
    if (!draft.title?.trim()) {
      setCreateError('Please enter a board title before creating.');
      return;
    }
    setCreating(true);
    setCreateError('');
    try {
      const { boardPayload, themePayloads } = buildBoardPayloadFromDraft(draft, defaultTargetYear);
      const boardRes = await createBoardRequest(boardPayload);
      const created = boardRes?.data?.board;
      let themesWarning = '';
      if (created?._id && themePayloads.length > 0) {
        try {
          await bulkCreateThemesRequest(created._id, themePayloads);
        } catch {
          // Board already exists cleanly with structured canvas elements; surface an honest warning.
          themesWarning =
            'Your board was created, but linked goal cards could not be saved automatically. You can add them on the board page.';
        }
      }
      onBoardCreated?.(created, { themesWarning });
      setForm({ ...INITIAL_FORM });
      setDraft(null);
      setStep(0);
    } catch (err) {
      setCreateError(err?.message || 'Could not create your vision board. Please try again.');
    } finally {
      setCreating(false);
    }
  };

  const footer = (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        {step > 0 && step !== 3 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={creating}
            leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
            onClick={() => setStep(step === 4 ? 2 : step - 1)}
          >
            Back
          </Button>
        )}
      </div>

      <div className="flex items-center gap-2">
        <Button type="button" variant="ghost" size="sm" disabled={creating} onClick={onClose}>
          Cancel
        </Button>

        {step < 2 && (
          <Button
            type="button"
            variant="primary"
            size="sm"
            rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
            onClick={handleNext}
          >
            Next
          </Button>
        )}

        {step === 2 && (
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={!aiEnabled}
            leftIcon={<Sparkles className="h-3.5 w-3.5" />}
            onClick={handleNext}
          >
            Generate board
          </Button>
        )}

        {step === 4 && (
          <Button
            type="button"
            variant="primary"
            size="sm"
            loading={creating}
            leftIcon={<Check className="h-3.5 w-3.5" />}
            onClick={handleConfirmCreate}
          >
            Create Vision Board
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <Modal
      open={open}
      onClose={creating ? () => {} : onClose}
      size="xl"
      title="Create Board with AI"
      description="Turn a theme or goal into an editable vision board. Nothing is saved until you confirm."
      footer={footer}
    >
      <div className="space-y-5">
        {/* Progress stepper */}
        <ol className="flex items-center gap-1.5 overflow-x-auto pb-1" aria-label="Creation steps">
          {AI_BOARD_STEPS.map((s, idx) => (
            <li key={s.id} className="flex shrink-0 items-center gap-1.5">
              <span
                className={cn(
                  'inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-bold transition',
                  idx === step
                    ? 'bg-[var(--color-accent)] text-white'
                    : idx < step
                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                      : 'bg-[var(--color-canvas)] text-[var(--color-subtle)]'
                )}
              >
                <span>{idx + 1}</span>
                <span>{s.label}</span>
              </span>
              {idx < AI_BOARD_STEPS.length - 1 && (
                <span className="h-px w-3 bg-[var(--color-border)]" aria-hidden="true" />
              )}
            </li>
          ))}
        </ol>

        {!aiEnabled && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-[var(--radius-lg)] border border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] p-3 text-xs text-[var(--color-warning)]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              AI board generation is currently disabled on this server. You can close this dialog
              and create a board manually anytime.
            </span>
          </div>
        )}

        {createError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[var(--radius-md)] border border-[var(--color-error-border)] bg-[var(--color-error-bg)] p-3 text-xs text-[var(--color-error)]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{createError}</span>
          </div>
        )}

        <div className="max-h-[55vh] overflow-y-auto pr-1">
          {step === 0 && <AIBoardThemeStep form={form} errors={errors} onChange={patchForm} />}

          {step === 1 && <AIBoardGoalsStep form={form} onChange={patchForm} />}

          {step === 2 && <AIBoardStyleStep form={form} onChange={patchForm} />}

          {step === 3 && (
            <div className="space-y-4 py-4">
              {genError ? (
                <div
                  role="alert"
                  className="space-y-3 rounded-[var(--radius-xl)] border border-[var(--color-error-border)] bg-[var(--color-error-bg)] p-5 text-sm text-[var(--color-error)]"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <div>
                      <p className="font-bold">Generation failed</p>
                      <p className="mt-1 text-xs opacity-90">{genError}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => runGeneration({ regenerate: false })}
                    >
                      Retry
                    </Button>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setStep(2)}>
                      Edit inputs
                    </Button>
                  </div>
                </div>
              ) : (
                <div
                  aria-busy="true"
                  aria-label="Generating vision board draft"
                  className="space-y-4 rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-6 text-center"
                >
                  <Spinner size="md" tone="accent" label="Crafting your vision board plan" />
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-[var(--color-ink)]">
                      Shaping your vision board structure…
                    </p>
                    <p className="text-xs text-[var(--color-muted)]">
                      Drafting goals, milestones, your first step, and visual search ideas.
                    </p>
                  </div>
                  <div className="grid gap-2.5 pt-2 sm:grid-cols-2">
                    <Skeleton className="h-20 w-full" />
                    <Skeleton className="h-20 w-full" />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => abortRef.current?.abort()}
                  >
                    Cancel generation
                  </Button>
                </div>
              )}
            </div>
          )}

          {step === 4 && draft && (
            <AIBoardGenerationPreview
              draft={draft}
              onUpdateDraft={setDraft}
              onRegenerate={() => runGeneration({ regenerate: true })}
              regenerating={generating}
            />
          )}
        </div>
      </div>
    </Modal>
  );
}

export default AIBoardGeneratorModal;

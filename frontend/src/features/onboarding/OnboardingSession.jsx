import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Compass,
  FolderKanban,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  Sparkles,
  X,
} from 'lucide-react';
import { Badge, Button, Modal } from '@/components/ui';

const DIALOG_STEPS = [
  {
    id: 'welcome',
    badge: 'Welcome',
    title: 'Your creative studio is ready',
    icon: Sparkles,
    highlights: [
      { label: 'Discover goals', desc: 'Turn broad aspirations into clear life chapters' },
      { label: 'Design visually', desc: 'Arrange images, text, shapes & templates freely' },
      { label: 'Export & share', desc: 'Save as PNG, JPG, wallpaper, HTML, or share link' },
    ],
  },
  {
    id: 'discovery',
    badge: 'Step 1 · Discover',
    title: 'Shape your goals with clarity',
    icon: Compass,
    description:
      'Use guided Vision Discovery to choose life chapters, write specific goals, and turn them into visual scenes. Optional AI Studio helps refine wording and brainstorm ideas whenever you want.',
    chips: ['12 life chapters', 'Visual scenes', 'AI goal helper', 'Captions & affirmations'],
  },
  {
    id: 'editor',
    badge: 'Step 2 · Create',
    title: 'A calm, tactile board editor',
    icon: Layers,
    description:
      'Drag, resize, rotate, snap to guides, reorder layers with drag-and-drop, and swap color palettes or templates in one click. Every edit saves automatically with full Undo / Redo.',
    chips: ['Drag & drop layers', '18 starter templates', 'Auto-save + revisions', 'Figma-style zoom'],
  },
  {
    id: 'ready',
    badge: 'All set',
    title: 'How would you like to start?',
    icon: Check,
    description:
      'Take a quick 4-tip tooltip tour of your workspace, or jump straight into creating your first vision board.',
  },
];

const TOUR_STEPS = [
  {
    target: 'create-board',
    title: 'Create your first board',
    body: 'Start a fresh vision board for your target year, pick a canvas size, or apply a starter template.',
    icon: Sparkles,
  },
  {
    target: 'sidebar-boards',
    title: 'My Vision Boards',
    body: 'Organize, search, duplicate, archive, and manage privacy for all your boards in one place.',
    icon: FolderKanban,
  },
  {
    target: 'sidebar-templates',
    title: 'Starter & Personal Templates',
    body: 'Browse 18 curated layouts across life categories, or save your own designs to reuse anytime.',
    icon: LayoutTemplate,
  },
  {
    target: 'sidebar-media',
    title: 'Personal Media Library',
    body: 'Upload your own photos securely to Cloudinary and reuse them across every vision board.',
    icon: ImageIcon,
  },
];

function isElementVisible(el) {
  if (!el) return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function getTooltipPosition(rect) {
  const cardWidth = 300;
  const estimatedHeight = 156;
  const margin = 14;
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  // Prefer placing right of sidebar items or below header/hero CTAs
  const isLeftRail = rect.right < 320 && rect.left < 120;
  if (isLeftRail && rect.right + margin + cardWidth < vw - 12) {
    return {
      top: Math.max(12, Math.min(vh - estimatedHeight - 12, rect.top + rect.height / 2 - 44)),
      left: rect.right + margin,
      placement: 'right',
    };
  }

  const belowTop = rect.bottom + margin;
  const fitsBelow = belowTop + estimatedHeight <= vh - 12;
  const top = fitsBelow ? belowTop : Math.max(12, rect.top - estimatedHeight - margin);
  const idealLeft = rect.left + rect.width / 2 - cardWidth / 2;
  const left = Math.max(12, Math.min(vw - cardWidth - 12, idealLeft));

  return { top, left, placement: fitsBelow ? 'bottom' : 'top' };
}

function SpotlightTooltipTour({ steps, onFinish }) {
  const [visibleSteps, setVisibleSteps] = useState([]);
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState(null);

  const measureCurrent = useCallback((list, idx) => {
    const active = list[idx];
    if (!active) return;
    const el = document.querySelector(`[data-onboarding-target="${active.target}"]`);
    if (el && isElementVisible(el)) {
      el.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
      setRect(el.getBoundingClientRect());
    } else {
      setRect(null);
    }
  }, []);

  useEffect(() => {
    const found = steps.filter((s) =>
      isElementVisible(document.querySelector(`[data-onboarding-target="${s.target}"]`))
    );
    if (found.length === 0) {
      onFinish?.();
      return;
    }
    setVisibleSteps(found);
    setStepIdx(0);
  }, [steps, onFinish]);

  useLayoutEffect(() => {
    if (!visibleSteps.length) return;
    measureCurrent(visibleSteps, stepIdx);
    const onReflow = () => measureCurrent(visibleSteps, stepIdx);
    window.addEventListener('resize', onReflow);
    window.addEventListener('scroll', onReflow, true);
    return () => {
      window.removeEventListener('resize', onReflow);
      window.removeEventListener('scroll', onReflow, true);
    };
  }, [visibleSteps, stepIdx, measureCurrent]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onFinish?.();
      if (e.key === 'ArrowRight' && visibleSteps.length) {
        if (stepIdx < visibleSteps.length - 1) setStepIdx((i) => i + 1);
        else onFinish?.();
      }
      if (e.key === 'ArrowLeft' && stepIdx > 0) setStepIdx((i) => i - 1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onFinish, stepIdx, visibleSteps.length]);

  const current = visibleSteps[stepIdx];
  if (!current || !rect) return null;

  const Icon = current.icon || Sparkles;
  const pos = getTooltipPosition(rect);
  const isLast = stepIdx === visibleSteps.length - 1;

  return createPortal(
    <div className="fixed inset-0 z-[120]" role="dialog" aria-modal="false" aria-label={current.title}>
      {/* Click-outside backdrop */}
      <div className="fixed inset-0 bg-black/25" onClick={onFinish} aria-hidden="true" />

      {/* Highlight ring around target element */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed rounded-[var(--radius-lg)] ring-2 ring-[var(--color-accent)] ring-offset-2 ring-offset-[var(--color-canvas)] transition-all duration-200"
        style={{
          top: rect.top - 4,
          left: rect.left - 4,
          width: rect.width + 8,
          height: rect.height + 8,
        }}
      />

      {/* Tooltip card styled with existing Tooltip + Surface tokens */}
      <AnimatePresence mode="wait">
        <motion.div
          key={current.target}
          role="tooltip"
          initial={{ opacity: 0, y: 6, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -4, scale: 0.98 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          style={{ top: pos.top, left: pos.left, width: 300 }}
          className="fixed z-[121] rounded-[var(--radius-xl)] border border-[var(--color-border-strong)] bg-[var(--color-ink)] p-4 text-white shadow-[var(--shadow-lg)]"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--color-accent)] text-white">
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <span className="text-[11px] font-semibold tracking-wide text-white/70 uppercase">
                Tip {stepIdx + 1} of {visibleSteps.length}
              </span>
            </div>
            <button
              type="button"
              aria-label="Skip tour"
              onClick={onFinish}
              className="vc-focus-ring cursor-pointer rounded p-1 text-white/60 hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <h3 className="mt-2.5 text-sm font-bold text-white">{current.title}</h3>
          <p className="mt-1 text-xs leading-relaxed text-white/80">{current.body}</p>

          <div className="mt-4 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onFinish}
              className="cursor-pointer text-[11px] font-medium text-white/65 hover:text-white"
            >
              Skip tour
            </button>

            <div className="flex items-center gap-1.5">
              {stepIdx > 0 && (
                <button
                  type="button"
                  onClick={() => setStepIdx((i) => i - 1)}
                  className="vc-focus-ring inline-flex cursor-pointer items-center gap-1 rounded-[var(--radius-md)] border border-white/20 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-white/10"
                >
                  <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                  Back
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (isLast) onFinish?.();
                  else setStepIdx((i) => i + 1);
                }}
                className="vc-focus-ring inline-flex cursor-pointer items-center gap-1 rounded-[var(--radius-md)] bg-[var(--color-accent)] px-3 py-1.5 text-[11px] font-semibold text-white hover:brightness-110"
              >
                {isLast ? 'Done' : 'Next'}
                {!isLast && <ArrowRight className="h-3 w-3" aria-hidden="true" />}
              </button>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>,
    document.body
  );
}

/**
 * First-time post-registration onboarding session (never triggered by login).
 * Phase 1: 4-step studio welcome dialog using existing Modal + design tokens.
 * Phase 2: Optional 4-stop guided spotlight tooltip tour across the Dashboard.
 */
export function OnboardingSession({
  open,
  firstName = 'Creator',
  targetYear = 2027,
  onComplete,
  onCreateBoard,
}) {
  const [phase, setPhase] = useState('dialog'); // 'dialog' | 'tour'
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (open) {
      setPhase('dialog');
      setStep(0);
    }
  }, [open]);

  if (!open) return null;

  if (phase === 'tour') {
    return <SpotlightTooltipTour steps={TOUR_STEPS} onFinish={onComplete} />;
  }

  const current = DIALOG_STEPS[step];
  const Icon = current.icon;
  const isFirst = step === 0;
  const isLast = step === DIALOG_STEPS.length - 1;

  return (
    <Modal
      open={open}
      onClose={onComplete}
      size="md"
      title={
        step === 0 ? `Welcome to VisionCraft, ${firstName}!` : current.title
      }
      description={
        step === 0
          ? `Let’s set you up to turn your ${targetYear} aspirations into visual clarity.`
          : current.badge
      }
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5" aria-label="Onboarding progress">
            {DIALOG_STEPS.map((s, idx) => (
              <span
                key={s.id}
                className={
                  idx === step
                    ? 'h-1.5 w-6 rounded-full bg-[var(--color-accent)] transition-all'
                    : 'h-1.5 w-1.5 rounded-full bg-[var(--color-border-strong)] transition-all'
                }
              />
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isFirst ? (
              <Button type="button" variant="ghost" size="sm" onClick={onComplete}>
                Skip for now
              </Button>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
                onClick={() => setStep((s) => s - 1)}
              >
                Back
              </Button>
            )}

            {isLast ? (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setPhase('tour')}
                >
                  Take a quick tour
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  leftIcon={<Sparkles className="h-3.5 w-3.5" />}
                  onClick={onCreateBoard}
                >
                  Create my first board
                </Button>
              </>
            ) : (
              <Button
                type="button"
                variant="primary"
                size="sm"
                rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                onClick={() => setStep((s) => s + 1)}
              >
                Next
              </Button>
            )}
          </div>
        </div>
      }
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={current.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          className="space-y-4"
        >
          <div className="flex items-center gap-3 rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <Badge variant="accent" size="sm">
                {current.badge}
              </Badge>
              <p className="mt-1 text-xs text-[var(--color-muted)]">
                {step === 0
                  ? 'Three simple steps from idea to finished vision board.'
                  : 'Designed to stay calm, private by default, and easy to revisit.'}
              </p>
            </div>
          </div>

          {current.description && (
            <p className="text-sm leading-relaxed text-[var(--color-ink-secondary)]">
              {current.description}
            </p>
          )}

          {current.highlights && (
            <div className="grid gap-2.5 sm:grid-cols-3">
              {current.highlights.map((item, idx) => (
                <div
                  key={item.label}
                  className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3"
                >
                  <span className="text-[10px] font-bold tracking-wider text-[var(--color-accent)] uppercase">
                    0{idx + 1}
                  </span>
                  <p className="mt-1 text-xs font-bold text-[var(--color-ink)]">{item.label}</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--color-muted)]">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          )}

          {current.chips && (
            <div className="flex flex-wrap gap-1.5">
              {current.chips.map((chip) => (
                <Badge key={chip} variant="neutral" size="sm">
                  {chip}
                </Badge>
              ))}
            </div>
          )}

          {isLast && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={onComplete}
                className="cursor-pointer text-xs font-medium text-[var(--color-muted)] hover:text-[var(--color-ink)]"
              >
                Explore on my own
              </button>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </Modal>
  );
}

export default OnboardingSession;

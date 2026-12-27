import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Compass,
  Download,
  FolderKanban,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  Lock,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { Badge, Button } from '@/components/ui';

const WORKFLOW_STEPS = [
  {
    id: 'welcome',
    badge: 'Welcome',
    title: 'Your creative vision studio',
    subtitle: 'Everything you need to turn aspirations into a board you love revisiting.',
    icon: Sparkles,
    items: [
      {
        label: '1. Discover',
        desc: 'Clarify what matters across life chapters and turn goals into vivid visual scenes.',
      },
      {
        label: '2. Design',
        desc: 'Upload photos, pick from 18 templates, and arrange every element on an interactive canvas.',
      },
      {
        label: '3. Refine with AI',
        desc: 'Use optional AI Studio helpers to sharpen goals, write text, and get design guidance.',
      },
      {
        label: '4. Export & Share',
        desc: 'Download high-res PNG, JPG, wallpapers, HTML, or share via private read-only links.',
      },
    ],
  },
  {
    id: 'boards',
    badge: 'Workflow 1 · Boards',
    title: 'Organize all your vision boards',
    subtitle: 'Create multiple boards for different years, themes, or projects from one workspace.',
    icon: FolderKanban,
    points: [
      'Click Create Vision Board from the Dashboard or My Vision Boards to choose a title, description, and target year.',
      'Search, filter by status or visibility, sort, duplicate, archive, or restore boards anytime.',
      'Every board starts Private by default — only you can see it until you explicitly share it.',
    ],
    chips: ['Multiple boards', 'Search & filters', 'Duplicate & archive', 'Private by default'],
  },
  {
    id: 'discovery',
    badge: 'Workflow 2 · Discovery',
    title: 'Guided Vision Discovery',
    subtitle: 'A calm step-by-step journey from rough ideas to concrete visual scenes.',
    icon: Compass,
    points: [
      'Choose from 12 life chapters (Career, Health/Fitness, Finance, Travel, Relationships, Creativity, and more — or add Custom).',
      'Define personal goals with priority, target date, motivation, and measurable outcomes.',
      'Translate each goal into a photographable scene description, caption, and affirmation.',
      'Your progress saves as a draft so you can pause and resume anytime.',
    ],
    chips: ['12 life chapters', 'Custom categories', 'Visual scenes', 'Save & resume'],
  },
  {
    id: 'media-templates',
    badge: 'Workflow 3 · Media & Templates',
    title: 'Media Library & Starter Templates',
    subtitle: 'Collect personal imagery once and start faster with curated layouts.',
    icon: ImageIcon,
    secondaryIcon: LayoutTemplate,
    points: [
      'Upload JPG, PNG, WebP, or AVIF photos securely to Cloudinary with tags, alt text, and favorites.',
      'Reuse any uploaded photo across multiple boards without re-uploading.',
      'Browse 18 distinct starter templates across 12 categories, preview before applying, or save your own board as a reusable template.',
    ],
    chips: ['Reusable uploads', 'Tags & favorites', '18 starter templates', 'Personal templates'],
  },
  {
    id: 'editor',
    badge: 'Workflow 4 · Editor',
    title: 'Interactive drag-and-drop canvas',
    subtitle: 'A responsive creative workspace with automatic saving and full history.',
    icon: Layers,
    points: [
      'Add images, text, shapes, stickers, and linked goals; drag, resize, rotate, snap to guides, and zoom like Figma.',
      'Reorder stacking order with drag-and-drop inside the Layers sidebar, plus lock, hide, duplicate, and inline text editing.',
      'Swap color palettes, typography pairings, and layout presets in one click.',
      'Changes autosave continuously with Undo/Redo (Cmd/Ctrl+Z) and full Revision History.',
    ],
    chips: ['Drag & drop layers', 'Snapping & zoom', 'Auto-save + versions', 'Undo / Redo'],
  },
  {
    id: 'ai-studio',
    badge: 'Workflow 5 · AI Studio',
    title: 'User-controlled AI assistance',
    subtitle: 'Powered by OpenRouter when enabled — nothing changes until you accept.',
    icon: Wand2,
    points: [
      'Discovery: Generate structured goals, refine goals in 7 modes, and create milestone/habit action plans.',
      'Editor AI Studio: Rewrite or improve text (13 actions + 10 tones), generate board content, recommend real design palettes & templates, review/organize your board, and chat with board context.',
      'Media & Prompts: Build reusable image prompts (saveable to your prompt library) and analyze uploaded images when supported.',
    ],
    chips: ['13 text actions', 'Design & template picks', 'Board review', 'Always optional'],
  },
  {
    id: 'export-share',
    badge: 'Workflow 6 · Export & Sharing',
    title: 'Export anywhere & share safely',
    subtitle: 'Keep your editable board safe while exporting polished versions.',
    icon: Download,
    secondaryIcon: Lock,
    points: [
      'Export non-destructively as PNG, JPG, social media sizes (1:1, 4:5, 16:9, 9:16), phone wallpapers, or standalone HTML.',
      'Share unlisted read-only links with optional expiration dates or password protection.',
      'Revoke a link or switch back to Private at any time to block public access immediately.',
    ],
    chips: ['PNG / JPG / HTML', 'Social & wallpapers', 'Password links', 'Instant revocation'],
  },
  {
    id: 'ready',
    badge: 'Ready to create',
    title: 'You’re all set to begin',
    subtitle: 'This guide only appears once on your first login. Jump straight in below.',
    icon: Check,
    items: [
      {
        label: 'Create your first board',
        desc: 'Pick a title, target year, and dive straight into the interactive canvas editor.',
      },
      {
        label: 'Start with Discovery',
        desc: 'Prefer to reflect first? Choose your life chapters and map out goals before designing.',
      },
      {
        label: 'Browse templates',
        desc: 'Start from one of 18 curated layouts and make it your own.',
      },
    ],
  },
];

/**
 * Single multi-step onboarding dialog explaining all VisionCraft workflows.
 * Sized to 70% height x 70% width on large screens and 90% width on small/xs screens.
 * Shown ONLY once on first login; callers must persist `'welcome'` in MongoDB on close/complete.
 */
export function OnboardingModal({
  open,
  firstName = 'Creator',
  targetYear = 2027,
  onClose,
  onCreateBoard,
  onOpenDiscovery,
}) {
  const [step, setStep] = useState(0);
  const dialogRef = useRef(null);

  useEffect(() => {
    if (open) {
      setStep(0);
      requestAnimationFrame(() => dialogRef.current?.focus());
    }
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose?.();
      } else if (e.key === 'ArrowRight' && step < WORKFLOW_STEPS.length - 1) {
        setStep((s) => s + 1);
      } else if (e.key === 'ArrowLeft' && step > 0) {
        setStep((s) => s - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, step, onClose]);

  if (!open) return null;

  const current = WORKFLOW_STEPS[step];
  const Icon = current.icon;
  const SecondaryIcon = current.secondaryIcon || null;
  const isFirst = step === 0;
  const isLast = step === WORKFLOW_STEPS.length - 1;
  const progressPct = Math.round(((step + 1) / WORKFLOW_STEPS.length) * 100);

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/45 p-3 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <motion.div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-modal-title"
        initial={{ opacity: 0, scale: 0.97, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 6 }}
        transition={{ duration: 0.18, ease: 'easeOut' }}
        className="flex h-[70vh] max-h-[70vh] w-[90vw] flex-col overflow-hidden rounded-[var(--radius-2xl)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-xl)] outline-none lg:w-[70vw]"
      >
        {/* Pinned Header */}
        <div className="shrink-0 border-b border-[var(--color-border)] px-5 py-4 sm:px-7">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="accent" size="sm">
                  {current.badge}
                </Badge>
                <span className="text-[11px] font-medium text-[var(--color-subtle)] tabular-nums">
                  Step {step + 1} of {WORKFLOW_STEPS.length}
                </span>
              </div>
              <h2
                id="onboarding-modal-title"
                className="vc-font-display text-2xl leading-tight text-[var(--color-ink)] sm:text-3xl"
              >
                {step === 0 ? `Welcome to VisionCraft, ${firstName}!` : current.title}
              </h2>
              <p className="text-xs text-[var(--color-muted)] sm:text-sm">
                {step === 0
                  ? `Let’s walk through every workflow to help you build your ${targetYear} vision board.`
                  : current.subtitle}
              </p>
            </div>

            <button
              type="button"
              aria-label="Close onboarding"
              onClick={onClose}
              className="vc-focus-ring shrink-0 cursor-pointer rounded-[var(--radius-md)] p-1.5 text-[var(--color-subtle)] transition hover:bg-[var(--color-canvas)] hover:text-[var(--color-ink)]"
            >
              <X className="h-4.5 w-4.5" aria-hidden="true" />
            </button>
          </div>

          <div
            className="mt-3 h-1 w-full overflow-hidden rounded-full bg-[var(--color-canvas-subtle)]"
            aria-hidden="true"
          >
            <div
              className="h-full rounded-full bg-[var(--color-accent)] transition-all duration-300 ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={current.id}
              initial={{ opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className="flex h-full flex-col justify-center gap-5"
            >
              <div className="flex items-center gap-3 rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </div>
                {SecondaryIcon && (
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--color-secondary-soft)] text-[var(--color-secondary)]">
                    <SecondaryIcon className="h-6 w-6" aria-hidden="true" />
                  </div>
                )}
                <p className="text-xs leading-relaxed text-[var(--color-ink-secondary)] sm:text-sm">
                  {current.subtitle}
                </p>
              </div>

              {current.items && (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-2">
                  {current.items.map((item) => (
                    <div
                      key={item.label}
                      className="rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-canvas)]/70 p-4"
                    >
                      <p className="text-sm font-bold text-[var(--color-ink)]">{item.label}</p>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--color-muted)] sm:text-sm">
                        {item.desc}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {current.points && (
                <ul className="space-y-3">
                  {current.points.map((point) => (
                    <li
                      key={point}
                      className="flex items-start gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-canvas)]/60 px-4 py-3 text-xs leading-relaxed text-[var(--color-ink-secondary)] sm:text-sm"
                    >
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
                        <Check className="h-3 w-3" aria-hidden="true" />
                      </span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              )}

              {current.chips && (
                <div className="flex flex-wrap gap-2">
                  {current.chips.map((chip) => (
                    <Badge key={chip} variant="neutral" size="sm">
                      {chip}
                    </Badge>
                  ))}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Pinned Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] bg-[var(--color-canvas)]/60 px-5 py-3.5 sm:px-7">
          <div className="flex items-center gap-1.5" aria-label="Step indicators">
            {WORKFLOW_STEPS.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Go to step ${idx + 1}: ${s.title}`}
                onClick={() => setStep(idx)}
                className={
                  idx === step
                    ? 'h-2 w-6 cursor-pointer rounded-full bg-[var(--color-accent)] transition-all'
                    : 'h-2 w-2 cursor-pointer rounded-full bg-[var(--color-border-strong)] transition-all hover:bg-[var(--color-muted)]'
                }
              />
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isFirst ? (
              <Button type="button" variant="ghost" size="sm" onClick={onClose}>
                Skip tour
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
                {onOpenDiscovery && (
                  <Button type="button" variant="secondary" size="sm" onClick={onOpenDiscovery}>
                    Open Discovery
                  </Button>
                )}
                <Button type="button" variant="secondary" size="sm" onClick={onClose}>
                  Start exploring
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
      </motion.div>
    </div>,
    document.body
  );
}

export default OnboardingModal;

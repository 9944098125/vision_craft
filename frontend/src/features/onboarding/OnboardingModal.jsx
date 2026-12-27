import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Compass,
  Copy,
  Download,
  FolderKanban,
  GripVertical,
  Heart,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  Link2,
  Lock,
  Plus,
  Sparkles,
  UploadCloud,
  Wand2,
  X,
} from 'lucide-react';
import { Badge, Button } from '@/components/ui';

function StepVisual({ id }) {
  if (id === 'welcome') {
    return (
      <div className="flex flex-col items-center gap-4">
        <div className="grid w-full max-w-md grid-cols-3 gap-2.5 rounded-[var(--radius-2xl)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3 shadow-[var(--shadow-sm)]">
          <div className="col-span-2 flex h-24 flex-col justify-between rounded-[var(--radius-lg)] bg-[#EFE6DC] p-3">
            <span className="h-2 w-12 rounded-full bg-[#9A5B32]/50" />
            <div>
              <p className="text-xs font-extrabold tracking-tight text-[#1C1917]">2027 VISION</p>
              <p className="text-[10px] text-[#57534E]">Dream · Build · Live</p>
            </div>
          </div>
          <div className="flex h-24 items-center justify-center rounded-[var(--radius-lg)] bg-[#D6E2D8]">
            <Compass className="h-7 w-7 text-[#4F6D5A]" aria-hidden="true" />
          </div>
          <div className="flex h-16 items-center justify-center rounded-[var(--radius-lg)] bg-[#D6E4EA]">
            <ImageIcon className="h-6 w-6 text-[#305A6E]" aria-hidden="true" />
          </div>
          <div className="col-span-2 flex h-16 items-center gap-2.5 rounded-[var(--radius-lg)] bg-[#F4E9DF] px-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--color-accent)] text-white">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <span className="block h-2 w-24 rounded-full bg-[#1C1917]/20" />
              <span className="block h-2 w-16 rounded-full bg-[#1C1917]/10" />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-semibold text-[var(--color-muted)]">
          {['Discover', 'Design', 'AI Studio', 'Export & Share'].map((label, idx) => (
            <span key={label} className="inline-flex items-center gap-2">
              <span className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1 text-[var(--color-ink)]">
                {label}
              </span>
              {idx < 3 && <ArrowRight className="h-3 w-3 text-[var(--color-subtle)]" />}
            </span>
          ))}
        </div>
      </div>
    );
  }

  if (id === 'boards') {
    return (
      <div className="grid w-full max-w-lg grid-cols-2 gap-3 sm:grid-cols-3">
        {[
          { title: '2027 Career', year: '2027', bg: '#EFE6DC', accent: '#9A5B32' },
          { title: 'Wellness', year: '2027', bg: '#E5EFE7', accent: '#4F6D5A' },
        ].map((b) => (
          <div
            key={b.title}
            className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-xs"
          >
            <div className="flex h-20 items-end justify-between p-2.5" style={{ background: b.bg }}>
              <span
                className="rounded-full px-2 py-0.5 text-[9px] font-bold text-white"
                style={{ background: b.accent }}
              >
                {b.year}
              </span>
              <Lock className="h-3.5 w-3.5 text-[#1C1917]/50" aria-hidden="true" />
            </div>
            <div className="p-2.5">
              <p className="truncate text-xs font-bold text-[var(--color-ink)]">{b.title}</p>
              <p className="text-[10px] text-[var(--color-subtle)]">Private · Active</p>
            </div>
          </div>
        ))}
        <div className="col-span-2 flex h-32 flex-col items-center justify-center gap-1.5 rounded-[var(--radius-xl)] border-2 border-dashed border-[var(--color-border-strong)] bg-[var(--color-canvas)] sm:col-span-1">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
            <Plus className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="text-[11px] font-semibold text-[var(--color-ink)]">New board</span>
        </div>
      </div>
    );
  }

  if (id === 'discovery') {
    const chapters = [
      { label: 'Career', active: true },
      { label: 'Health', active: true },
      { label: 'Travel', active: false },
      { label: 'Finance', active: true },
      { label: 'Creativity', active: false },
      { label: '+ Custom', active: false },
    ];
    return (
      <div className="w-full max-w-md space-y-3">
        <div className="flex flex-wrap justify-center gap-2">
          {chapters.map((c) => (
            <span
              key={c.label}
              className={
                c.active
                  ? 'rounded-full bg-[var(--color-accent)] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs'
                  : 'rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--color-muted)]'
              }
            >
              {c.label}
            </span>
          ))}
        </div>

        <div className="flex items-center gap-2.5 rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3.5">
          <div className="flex-1 rounded-[var(--radius-lg)] bg-[var(--color-surface)] p-2.5">
            <p className="text-[9px] font-bold tracking-wide text-[var(--color-subtle)] uppercase">
              Goal
            </p>
            <p className="mt-0.5 text-xs font-bold text-[var(--color-ink)]">Run a 10K race</p>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-[var(--color-accent)]" aria-hidden="true" />
          <div className="flex-1 rounded-[var(--radius-lg)] bg-[var(--color-accent-soft)] p-2.5">
            <p className="text-[9px] font-bold tracking-wide text-[var(--color-accent)] uppercase">
              Scene
            </p>
            <p className="mt-0.5 text-xs font-semibold text-[var(--color-ink)]">
              Crossing finish line at sunrise
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (id === 'media-templates') {
    return (
      <div className="grid w-full max-w-lg gap-3 sm:grid-cols-2">
        <div className="space-y-2 rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3">
          <div className="flex items-center justify-between text-[11px] font-bold text-[var(--color-ink)]">
            <span className="inline-flex items-center gap-1.5">
              <UploadCloud className="h-3.5 w-3.5 text-[var(--color-accent)]" />
              Media Library
            </span>
            <Badge variant="neutral" size="sm">
              Reusable
            </Badge>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {['#E8DFD3', '#D6E2D8', '#D6E4EA'].map((bg, i) => (
              <div
                key={bg}
                className="relative flex h-16 items-center justify-center rounded-[var(--radius-md)]"
                style={{ background: bg }}
              >
                <ImageIcon className="h-4 w-4 text-[#1C1917]/35" aria-hidden="true" />
                {i === 0 && (
                  <Heart
                    className="absolute top-1.5 right-1.5 h-3 w-3 fill-[#b54747] text-[#b54747]"
                    aria-hidden="true"
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2 rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3">
          <div className="flex items-center justify-between text-[11px] font-bold text-[var(--color-ink)]">
            <span className="inline-flex items-center gap-1.5">
              <LayoutTemplate className="h-3.5 w-3.5 text-[var(--color-accent)]" />
              18 Templates
            </span>
            <Badge variant="accent" size="sm">
              1-click
            </Badge>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="grid h-16 grid-cols-2 gap-1 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-1.5"
              >
                <span className={idx === 1 ? 'col-span-2 rounded bg-[#E8DFD3]' : 'rounded bg-[#E8DFD3]'} />
                <span className="rounded bg-[#D6E2D8]" />
                {idx !== 1 && <span className="rounded bg-[#D6E4EA]" />}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (id === 'editor') {
    return (
      <div className="flex w-full max-w-lg items-stretch gap-2 rounded-[var(--radius-2xl)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-2.5 shadow-[var(--shadow-sm)]">
        {/* Mini left tool rail */}
        <div className="flex w-10 shrink-0 flex-col items-center gap-2 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] py-2.5">
          <ImageIcon className="h-3.5 w-3.5 text-[var(--color-muted)]" aria-hidden="true" />
          <LayoutTemplate className="h-3.5 w-3.5 text-[var(--color-muted)]" aria-hidden="true" />
          <span className="flex h-6 w-6 items-center justify-center rounded bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <Wand2 className="h-3.5 w-3.5 text-[var(--color-muted)]" aria-hidden="true" />
        </div>

        {/* Mini canvas */}
        <div className="relative flex flex-1 items-center justify-center rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[#FAF8F5] py-7">
          <div className="relative rounded-[var(--radius-md)] border-2 border-[var(--color-accent)] bg-white px-5 py-3 shadow-sm">
            <p className="text-xs font-extrabold text-[#1C1917]">Big Dreams</p>
            <span className="absolute -top-1 -left-1 h-2 w-2 rounded-full bg-[var(--color-accent)]" />
            <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-[var(--color-accent)]" />
            <span className="absolute -bottom-1 -left-1 h-2 w-2 rounded-full bg-[var(--color-accent)]" />
            <span className="absolute -right-1 -bottom-1 h-2 w-2 rounded-full bg-[var(--color-accent)]" />
          </div>
          <span className="absolute right-2 bottom-2 rounded-full bg-[#E5EFE7] px-2 py-0.5 text-[9px] font-bold text-[#2F5D3A]">
            Saved
          </span>
        </div>

        {/* Mini layers reorder stack */}
        <div className="hidden w-28 shrink-0 flex-col gap-1.5 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2 sm:flex">
          <p className="text-[9px] font-bold text-[var(--color-subtle)] uppercase">Layers</p>
          {['Heading', 'Photo', 'Card'].map((l, i) => (
            <div
              key={l}
              className={
                i === 0
                  ? 'flex items-center gap-1 rounded border border-[var(--color-accent)] bg-[var(--color-accent-soft)]/60 px-1.5 py-1 text-[10px] font-semibold'
                  : 'flex items-center gap-1 rounded border border-[var(--color-border)] bg-[var(--color-canvas)] px-1.5 py-1 text-[10px]'
              }
            >
              <GripVertical className="h-3 w-3 text-[var(--color-subtle)]" aria-hidden="true" />
              {l}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (id === 'ai-studio') {
    return (
      <div className="flex w-full max-w-lg flex-col items-center gap-3 sm:flex-row">
        <div className="w-full flex-1 rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3.5">
          <p className="text-[9px] font-bold tracking-wide text-[var(--color-subtle)] uppercase">
            Your text
          </p>
          <p className="mt-1.5 text-xs text-[var(--color-muted)]">“I want to be fit.”</p>
        </div>

        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--color-accent)] text-white shadow-xs">
          <Wand2 className="h-4 w-4" aria-hidden="true" />
        </span>

        <div className="w-full flex-1 space-y-2 rounded-[var(--radius-xl)] border border-[var(--color-accent)]/40 bg-[var(--color-accent-soft)]/45 p-3.5">
          <Badge variant="accent" size="sm">
            AI Suggestion
          </Badge>
          <p className="text-xs font-semibold text-[var(--color-ink)]">
            “Build steady strength — 4 workouts every week.”
          </p>
          <div className="flex gap-1.5">
            <span className="rounded bg-[var(--color-primary)] px-2 py-0.5 text-[10px] font-semibold text-white">
              Replace
            </span>
            <span className="rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-ink)]">
              Insert
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (id === 'export-share') {
    return (
      <div className="w-full max-w-md space-y-3">
        <div className="grid grid-cols-4 gap-2">
          {[
            { label: 'PNG', ratio: 'aspect-square' },
            { label: '4:5', ratio: 'aspect-[4/5]' },
            { label: '9:16', ratio: 'aspect-[9/16] max-h-14' },
            { label: 'HTML', ratio: 'aspect-square' },
          ].map((f) => (
            <div
              key={f.label}
              className="flex flex-col items-center justify-end gap-1.5 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-2.5"
            >
              <span className={`w-8 rounded border border-[var(--color-border-strong)] bg-[#EFE6DC] ${f.ratio}`} />
              <span className="text-[10px] font-bold text-[var(--color-ink)]">{f.label}</span>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5 text-xs shadow-2xs">
          <span className="inline-flex min-w-0 items-center gap-1.5 truncate text-[var(--color-muted)]">
            <Link2 className="h-3.5 w-3.5 shrink-0 text-[var(--color-accent)]" />
            <span className="truncate">visioncraft.app/share/••••</span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--color-accent-soft)] px-2.5 py-1 text-[10px] font-bold text-[var(--color-accent)]">
            <Lock className="h-2.5 w-2.5" />
            Private
            <Copy className="ml-1 h-2.5 w-2.5" />
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="grid w-full max-w-lg gap-3 sm:grid-cols-3">
      {[
        { icon: Plus, title: 'Create board', sub: 'Blank canvas', color: 'var(--color-accent-soft)', fg: 'var(--color-accent)' },
        { icon: Compass, title: 'Discovery', sub: 'Define goals', color: '#E5EFE7', fg: '#4F6D5A' },
        { icon: LayoutTemplate, title: 'Templates', sub: '18 layouts', color: '#E6EEF2', fg: '#305A6E' },
      ].map((card) => {
        const CardIcon = card.icon;
        return (
          <div
            key={card.title}
            className="flex flex-col items-center gap-2 rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-4 text-center"
          >
            <span
              className="flex h-11 w-11 items-center justify-center rounded-2xl"
              style={{ background: card.color, color: card.fg }}
            >
              <CardIcon className="h-5 w-5" aria-hidden="true" />
            </span>
            <p className="text-xs font-bold text-[var(--color-ink)]">{card.title}</p>
            <p className="text-[11px] text-[var(--color-muted)]">{card.sub}</p>
          </div>
        );
      })}
    </div>
  );
}

const WORKFLOW_STEPS = [
  {
    id: 'welcome',
    badge: 'Welcome',
    title: 'Your creative vision studio',
    subtitle: 'Four simple steps from idea to finished vision board.',
    icon: Sparkles,
  },
  {
    id: 'boards',
    badge: 'Boards',
    title: 'Organize all your vision boards',
    subtitle: 'Create, search, duplicate, and archive boards — private by default.',
    icon: FolderKanban,
  },
  {
    id: 'discovery',
    badge: 'Discovery',
    title: 'Guided Vision Discovery',
    subtitle: 'Pick life chapters, define goals, and turn them into visual scenes.',
    icon: Compass,
  },
  {
    id: 'media-templates',
    badge: 'Media & Templates',
    title: 'Media Library & Starter Templates',
    subtitle: 'Upload reusable photos once or start fast from 18 layouts.',
    icon: ImageIcon,
  },
  {
    id: 'editor',
    badge: 'Editor',
    title: 'Interactive drag-and-drop canvas',
    subtitle: 'Drag layers, zoom smoothly, autosave, and undo anytime.',
    icon: Layers,
  },
  {
    id: 'ai-studio',
    badge: 'AI Studio',
    title: 'User-controlled AI assistance',
    subtitle: 'Sharpen goals, text, designs, and layouts — nothing changes until you accept.',
    icon: Wand2,
  },
  {
    id: 'export-share',
    badge: 'Export & Share',
    title: 'Export anywhere & share safely',
    subtitle: 'Save PNG, JPG, wallpapers, HTML, or protected read-only links.',
    icon: Download,
  },
  {
    id: 'ready',
    badge: 'All set',
    title: 'You’re all set to begin',
    subtitle: 'Choose where to start — this guide only shows on your first login.',
    icon: Check,
  },
];

/**
 * Single visual multi-step onboarding dialog explaining VisionCraft workflows.
 * Sized to 70% height x 70% width on large screens and 90% width on small/xs screens.
 * Shown ONLY once on first login; callers persist `'welcome'` in MongoDB on close/complete.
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
                  {step + 1} / {WORKFLOW_STEPS.length}
                </span>
              </div>
              <h2
                id="onboarding-modal-title"
                className="vc-font-display text-2xl leading-tight text-[var(--color-ink)] sm:text-3xl"
              >
                {step === 0 ? `Welcome to VisionCraft, ${firstName}!` : current.title}
              </h2>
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

        {/* Visual Centered Body */}
        <div className="flex flex-1 items-center justify-center overflow-y-auto px-5 py-5 sm:px-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={current.id}
              initial={{ opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className="flex w-full flex-col items-center gap-6 text-center"
            >
              <StepVisual id={current.id} />
              <p className="max-w-md text-sm leading-relaxed text-[var(--color-muted)] sm:text-base">
                {step === 0
                  ? `Quick tour of how to craft your ${targetYear} vision board.`
                  : current.subtitle}
              </p>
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

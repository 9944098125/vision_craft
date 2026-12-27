import { AlertTriangle, RefreshCw, Sparkles } from 'lucide-react';
import { Button, Skeleton } from '@/components/ui';
import { CaptionCard } from './CaptionCard';

export function CaptionResults({
  captions = [],
  platformConfig,
  loading = false,
  regeneratingIndex = null,
  error = '',
  errorCode = null,
  aiEnabled = true,
  onRetry,
  onRegenerateAll,
  onRegenerateOne,
  onUpdateCaption,
  onCopied,
}) {
  if (!aiEnabled) {
    return (
      <div
        role="status"
        className="flex flex-col items-center justify-center rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-6 text-center"
      >
        <AlertTriangle className="h-6 w-6 text-[var(--color-warning)]" aria-hidden="true" />
        <h3 className="mt-2.5 text-sm font-bold text-[var(--color-ink)]">
          AI Caption Generator is unavailable
        </h3>
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-[var(--color-muted)]">
          Caption generation requires the AI service to be enabled on this server. No captions were
          generated or modified.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="space-y-3" aria-busy="true" aria-label="Generating captions">
        {[0, 1, 2].map((idx) => (
          <div
            key={idx}
            className="space-y-2.5 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
          >
            <div className="flex justify-between">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-4 w-24" />
            </div>
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    const isInsufficient = errorCode === 'INSUFFICIENT_BOARD_CONTENT';
    return (
      <div
        role="alert"
        className="space-y-3 rounded-[var(--radius-xl)] border border-[var(--color-error-border)] bg-[var(--color-error-bg)] p-5 text-sm text-[var(--color-error)]"
      >
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-bold">
              {isInsufficient ? 'More board context needed' : 'Could not generate captions'}
            </p>
            <p className="text-xs leading-relaxed opacity-90">{error}</p>
          </div>
        </div>
        {!isInsufficient && (
          <Button type="button" variant="secondary" size="sm" onClick={onRetry}>
            Try again
          </Button>
        )}
      </div>
    );
  }

  if (captions.length === 0) {
    return (
      <div className="flex min-h-[240px] flex-col items-center justify-center rounded-[var(--radius-xl)] border border-dashed border-[var(--color-border-strong)] bg-[var(--color-canvas)] p-6 text-center">
        <Sparkles className="h-7 w-7 text-[var(--color-accent)]" aria-hidden="true" />
        <h3 className="mt-3 text-sm font-bold text-[var(--color-ink)]">
          Ready to craft 3 caption ideas
        </h3>
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-[var(--color-muted)]">
          Pick a platform, tone, and length, then generate tailored captions grounded strictly in
          your board&apos;s goals and text.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-bold text-[var(--color-ink)]">
          {captions.length} {captions.length === 1 ? 'caption' : 'captions'} ready &middot;{' '}
          <span className="font-normal text-[var(--color-muted)]">{platformConfig.label}</span>
        </p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={regeneratingIndex !== null}
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          onClick={onRegenerateAll}
        >
          Regenerate all
        </Button>
      </div>

      <div className="space-y-3">
        {captions.map((caption, index) => (
          <CaptionCard
            key={`${index}-${caption.text.slice(0, 18)}`}
            index={index}
            caption={caption}
            platformConfig={platformConfig}
            regenerating={regeneratingIndex === index}
            onUpdate={(next) => onUpdateCaption?.(index, next)}
            onRegenerateOne={onRegenerateOne}
            onCopied={onCopied}
          />
        ))}
      </div>
    </div>
  );
}

export default CaptionResults;

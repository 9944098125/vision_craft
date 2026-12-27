import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Check, RotateCcw, Sparkles, Wand2, X } from 'lucide-react';
import { Badge, Button, Spinner } from '@/components/ui';
import { recommendResizeLayoutRequest } from '@/services/aiService';

export function AISuggestionPanel({
  boardId,
  preset,
  targetWidth,
  targetHeight,
  fitMode,
  aiEnabled = true,
  hasAppliedOverrides = false,
  onApplyRecommendation,
  onResetOverrides,
}) {
  const abortRef = useRef(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [recommendation, setRecommendation] = useState(null);
  const [acceptedKeys, setAcceptedKeys] = useState(new Set());

  useEffect(() => {
    setRecommendation(null);
    setAcceptedKeys(new Set());
    setError('');
    return () => {
      abortRef.current?.abort();
      abortRef.current = null;
    };
  }, [boardId, preset?.id, targetWidth, targetHeight]);

  const handleRequestSuggestions = async () => {
    if (!boardId || loading) return;
    setLoading(true);
    setError('');
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await recommendResizeLayoutRequest(
        {
          boardId,
          platform: preset?.platform || 'Custom',
          format: preset?.format || 'Custom dimensions',
          targetWidth,
          targetHeight,
          fitMode,
          ...(preset?.safeArea?.note ? { safeAreaNote: preset.safeArea.note } : {}),
        },
        controller.signal
      );
      const data = res?.data?.result || null;
      setRecommendation(data);

      // Default all actionable items to selected for quick preview/approval
      const keys = new Set();
      if (data?.recommendedFitMode) keys.add('fitMode');
      (data?.hideDecorativeIds || []).forEach((id) => keys.add(`hide:${id}`));
      (data?.textResizeSuggestions || []).forEach((s) => keys.add(`text:${s.elementId}`));
      (data?.repositionSuggestions || []).forEach((s) => keys.add(`pos:${s.elementId}`));
      setAcceptedKeys(keys);
    } catch (err) {
      if (err?.name !== 'AbortError' && err?.name !== 'CanceledError') {
        setError(
          err?.message ||
            'AI layout recommendations are unavailable. You can still resize using deterministic controls.'
        );
      }
    } finally {
      setLoading(false);
      abortRef.current = null;
    }
  };

  const toggleKey = (key) => {
    setAcceptedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleApply = () => {
    if (!recommendation) return;
    const textScaleById = {};
    const repositionById = {};
    const hiddenIds = [];

    for (const s of recommendation.textResizeSuggestions || []) {
      if (acceptedKeys.has(`text:${s.elementId}`)) {
        textScaleById[s.elementId] = s.scaleMultiplier;
      }
    }
    for (const s of recommendation.repositionSuggestions || []) {
      if (acceptedKeys.has(`pos:${s.elementId}`)) {
        repositionById[s.elementId] = { xPct: s.xPct, yPct: s.yPct };
      }
    }
    for (const id of recommendation.hideDecorativeIds || []) {
      if (acceptedKeys.has(`hide:${id}`)) {
        hiddenIds.push(id);
      }
    }

    onApplyRecommendation?.({
      fitMode: acceptedKeys.has('fitMode') ? recommendation.recommendedFitMode : null,
      overrides: {
        hiddenIds,
        textScaleById,
        repositionById,
      },
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-[var(--color-ink)] uppercase">
          <Wand2 className="h-3.5 w-3.5 text-[var(--color-accent)]" aria-hidden="true" />
          AI Layout Advisor
        </h3>
        {hasAppliedOverrides && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            leftIcon={<RotateCcw className="h-3 w-3" />}
            onClick={onResetOverrides}
          >
            Revert AI
          </Button>
        )}
      </div>

      {!aiEnabled ? (
        <p className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3 text-xs leading-relaxed text-[var(--color-muted)]">
          AI assistance is disabled on this server. Deterministic resizing, alignment, safe-area
          guides, and export continue working normally.
        </p>
      ) : (
        <>
          <p className="text-[11px] leading-relaxed text-[var(--color-muted)]">
            Sends only compact element bounds &amp; short labels to OpenRouter. Original board is
            never modified.
          </p>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="w-full"
            disabled={loading || !boardId || targetWidth < 100 || targetHeight < 100}
            leftIcon={
              loading ? (
                <Spinner size="sm" label="Analyzing layout" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )
            }
            onClick={loading ? () => abortRef.current?.abort() : handleRequestSuggestions}
          >
            {loading ? 'Cancel analysis' : 'Get AI layout tips'}
          </Button>
        </>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-[var(--radius-md)] border border-[var(--color-error-border)] bg-[var(--color-error-bg)] p-2.5 text-xs text-[var(--color-error)]"
        >
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {recommendation && (
        <div className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--color-accent)]/35 bg-[var(--color-accent-soft)]/30 p-3 text-xs">
          <div className="space-y-1">
            <Badge variant="accent" size="sm">
              AI Recommendation
            </Badge>
            <p className="leading-relaxed font-semibold text-[var(--color-ink)]">
              {recommendation.summary}
            </p>
            {recommendation.compositionAdvice && (
              <p className="leading-relaxed text-[var(--color-muted)]">
                {recommendation.compositionAdvice}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            {recommendation.recommendedFitMode && (
              <label className="flex cursor-pointer items-center gap-2 rounded-[var(--radius-md)] bg-[var(--color-surface)] px-2.5 py-1.5">
                <input
                  type="checkbox"
                  checked={acceptedKeys.has('fitMode')}
                  onChange={() => toggleKey('fitMode')}
                  className="accent-[var(--color-accent)]"
                />
                <span>
                  Use <strong className="capitalize">{recommendation.recommendedFitMode}</strong>{' '}
                  fit mode
                </span>
              </label>
            )}

            {(recommendation.textResizeSuggestions || []).map((s) => (
              <label
                key={`text-${s.elementId}`}
                className="flex cursor-pointer items-start gap-2 rounded-[var(--radius-md)] bg-[var(--color-surface)] px-2.5 py-1.5"
              >
                <input
                  type="checkbox"
                  checked={acceptedKeys.has(`text:${s.elementId}`)}
                  onChange={() => toggleKey(`text:${s.elementId}`)}
                  className="mt-0.5 accent-[var(--color-accent)]"
                />
                <span>
                  Resize <strong>{s.label}</strong> to {Math.round(s.scaleMultiplier * 100)}%
                  {s.reason ? ` — ${s.reason}` : ''}
                </span>
              </label>
            ))}

            {(recommendation.repositionSuggestions || []).map((s) => (
              <label
                key={`pos-${s.elementId}`}
                className="flex cursor-pointer items-start gap-2 rounded-[var(--radius-md)] bg-[var(--color-surface)] px-2.5 py-1.5"
              >
                <input
                  type="checkbox"
                  checked={acceptedKeys.has(`pos:${s.elementId}`)}
                  onChange={() => toggleKey(`pos:${s.elementId}`)}
                  className="mt-0.5 accent-[var(--color-accent)]"
                />
                <span>
                  Reposition <strong>{s.label}</strong> ({Math.round(s.xPct * 100)}%,{' '}
                  {Math.round(s.yPct * 100)}%){s.reason ? ` — ${s.reason}` : ''}
                </span>
              </label>
            ))}

            {(recommendation.hideDecorativeIds || []).map((id) => (
              <label
                key={`hide-${id}`}
                className="flex cursor-pointer items-center gap-2 rounded-[var(--radius-md)] bg-[var(--color-surface)] px-2.5 py-1.5"
              >
                <input
                  type="checkbox"
                  checked={acceptedKeys.has(`hide:${id}`)}
                  onChange={() => toggleKey(`hide:${id}`)}
                  className="accent-[var(--color-accent)]"
                />
                <span>Hide decorative item ({id})</span>
              </label>
            ))}
          </div>

          {recommendation.safeAreaNotes?.length > 0 && (
            <ul className="space-y-0.5 text-[11px] text-[var(--color-muted)]">
              {recommendation.safeAreaNotes.map((note) => (
                <li key={note}>&bull; {note}</li>
              ))}
            </ul>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              leftIcon={<X className="h-3 w-3" />}
              onClick={() => setRecommendation(null)}
            >
              Reject
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              leftIcon={<Check className="h-3 w-3" />}
              onClick={handleApply}
            >
              Apply accepted
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export default AISuggestionPanel;

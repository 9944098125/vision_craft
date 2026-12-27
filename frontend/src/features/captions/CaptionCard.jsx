import { useState } from 'react';
import { AlertTriangle, Check, Copy, Download, Hash, Pencil, RefreshCw } from 'lucide-react';
import { Badge, Button, Spinner } from '@/components/ui';
import { countCaptionCharacters, formatCaptionWithHashtags } from './captionConstants';
import { CaptionEditor } from './CaptionEditor';

export function CaptionCard({
  index,
  caption,
  platformConfig,
  regenerating = false,
  onUpdate,
  onRegenerateOne,
  onCopied,
}) {
  const [editing, setEditing] = useState(false);
  const [draftText, setDraftText] = useState(caption.text);
  const [draftHashtags, setDraftHashtags] = useState((caption.hashtags || []).join(' '));
  const [copiedMode, setCopiedMode] = useState(null);

  const charCount = countCaptionCharacters(caption.text, platformConfig.id);
  const combinedText = formatCaptionWithHashtags(
    caption.text,
    caption.hashtags,
    caption.callToAction
  );
  const combinedCount = countCaptionCharacters(combinedText, platformConfig.id);
  const exceedsLimit = charCount > platformConfig.maxChars;
  const exceedsWithTags =
    (caption.hashtags?.length || 0) > 0 && combinedCount > platformConfig.maxChars;

  const copyText = async (text, mode) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMode(mode);
      onCopied?.(mode === 'hashtags' ? 'Copied caption with hashtags.' : 'Copied caption.');
      setTimeout(() => setCopiedMode((prev) => (prev === mode ? null : prev)), 1800);
    } catch {
      onCopied?.('Unable to access clipboard. Select the text and copy manually.', true);
    }
  };

  const handleExportTxt = () => {
    const content = [
      `Platform: ${platformConfig.label}`,
      `Tone: ${caption.tone}`,
      `Characters: ${charCount} / ${platformConfig.maxChars}`,
      '',
      combinedText,
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `visioncraft-caption-${platformConfig.id}-${index + 1}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onCopied?.(`Downloaded caption ${index + 1} as .txt.`);
  };

  const startEdit = () => {
    setDraftText(caption.text);
    setDraftHashtags((caption.hashtags || []).join(' '));
    setEditing(true);
  };

  const saveEdit = () => {
    const nextTags = draftHashtags
      .split(/\s+/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t) => (t.startsWith('#') ? t : `#${t}`))
      .slice(0, Math.max(0, platformConfig.maxHashtags));
    onUpdate?.({
      ...caption,
      text: draftText.trim() || caption.text,
      hashtags: platformConfig.maxHashtags > 0 ? nextTags : [],
    });
    setEditing(false);
  };

  return (
    <article
      aria-label={`Caption option ${index + 1}`}
      className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-xs)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="accent" size="sm">
            Option {index + 1}
          </Badge>
          <Badge variant="neutral" size="sm">
            {caption.tone}
          </Badge>
        </div>
        <span
          className={
            exceedsLimit
              ? 'text-xs font-bold text-[var(--color-error)] tabular-nums'
              : 'text-xs text-[var(--color-muted)] tabular-nums'
          }
        >
          {charCount.toLocaleString()} / {platformConfig.maxChars.toLocaleString()} chars
        </span>
      </div>

      {editing ? (
        <CaptionEditor
          draftText={draftText}
          draftHashtags={draftHashtags}
          platformConfig={platformConfig}
          onChangeText={setDraftText}
          onChangeHashtags={setDraftHashtags}
          onSave={saveEdit}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--color-ink)]">
            {caption.text}
          </p>

          {caption.callToAction && (
            <p className="rounded-[var(--radius-md)] bg-[var(--color-canvas)] px-2.5 py-1.5 text-xs text-[var(--color-ink-secondary)]">
              <strong className="text-[var(--color-ink)]">CTA:</strong> {caption.callToAction}
            </p>
          )}

          {caption.hashtags?.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {caption.hashtags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-[var(--color-canvas)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-accent)]"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          {caption.suitabilityNote && (
            <p className="text-[11px] text-[var(--color-subtle)]">{caption.suitabilityNote}</p>
          )}

          {(exceedsLimit || exceedsWithTags) && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-error-border)] bg-[var(--color-error-bg)] px-2.5 py-2 text-xs text-[var(--color-error)]"
            >
              <span className="flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {exceedsLimit
                    ? `Exceeds ${platformConfig.label}'s ${platformConfig.maxChars}-char limit (${charCount} chars). Not truncated.`
                    : `Caption + hashtags exceed ${platformConfig.maxChars} chars (${combinedCount} chars).`}
                </span>
              </span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => onRegenerateOne?.(index, { shorter: true })}
              >
                Regenerate shorter
              </Button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--color-border)] pt-2.5">
            <Button
              type="button"
              variant="primary"
              size="sm"
              leftIcon={
                copiedMode === 'plain' ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )
              }
              onClick={() => copyText(caption.text, 'plain')}
            >
              {copiedMode === 'plain' ? 'Copied!' : 'Copy'}
            </Button>

            {caption.hashtags?.length > 0 && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                leftIcon={
                  copiedMode === 'hashtags' ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Hash className="h-3.5 w-3.5" />
                  )
                }
                onClick={() => copyText(combinedText, 'hashtags')}
              >
                {copiedMode === 'hashtags' ? 'Copied!' : 'Copy + tags'}
              </Button>
            )}

            <Button
              type="button"
              variant="ghost"
              size="sm"
              leftIcon={<Pencil className="h-3.5 w-3.5" />}
              onClick={startEdit}
            >
              Edit
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={regenerating}
              leftIcon={
                regenerating ? (
                  <Spinner size="xs" label="Regenerating" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )
              }
              onClick={() => onRegenerateOne?.(index)}
            >
              Regenerate
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={`Export caption ${index + 1} as text file`}
              leftIcon={<Download className="h-3.5 w-3.5" />}
              onClick={handleExportTxt}
            >
              .txt
            </Button>
          </div>
        </>
      )}
    </article>
  );
}

export default CaptionCard;

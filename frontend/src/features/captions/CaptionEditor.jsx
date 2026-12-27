import { AlertTriangle, Check, X } from 'lucide-react';
import { Button } from '@/components/ui';
import { countCaptionCharacters } from './captionConstants';

export function CaptionEditor({
  draftText,
  draftHashtags,
  platformConfig,
  onChangeText,
  onChangeHashtags,
  onSave,
  onCancel,
}) {
  const charCount = countCaptionCharacters(draftText, platformConfig.id);
  const exceeds = charCount > platformConfig.maxChars;

  return (
    <div className="space-y-2.5">
      <div className="space-y-1">
        <label className="flex items-center justify-between text-[11px] font-semibold text-[var(--color-muted)]">
          <span>Caption text</span>
          <span
            className={
              exceeds ? 'font-bold text-[var(--color-error)] tabular-nums' : 'tabular-nums'
            }
          >
            {charCount.toLocaleString()} / {platformConfig.maxChars.toLocaleString()}
          </span>
        </label>
        <textarea
          aria-label="Edit caption text"
          rows={5}
          value={draftText}
          onChange={(e) => onChangeText(e.target.value)}
          className="vc-focus-ring w-full resize-y rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-2.5 text-sm leading-relaxed text-[var(--color-ink)]"
        />
      </div>

      {platformConfig.maxHashtags > 0 && (
        <div className="space-y-1">
          <label className="block text-[11px] font-semibold text-[var(--color-muted)]">
            Hashtags (space separated)
          </label>
          <input
            type="text"
            aria-label="Edit hashtags"
            value={draftHashtags}
            onChange={(e) => onChangeHashtags(e.target.value)}
            placeholder="#VisionBoard #Goals2027"
            className="vc-focus-ring w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs text-[var(--color-ink)]"
          />
        </div>
      )}

      {exceeds && (
        <p role="alert" className="flex items-center gap-1.5 text-xs text-[var(--color-error)]">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            Exceeds {platformConfig.label}&apos;s {platformConfig.maxChars.toLocaleString()}-char
            limit. Trim slightly before posting.
          </span>
        </p>
      )}

      <div className="flex items-center justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          leftIcon={<X className="h-3.5 w-3.5" />}
          onClick={onCancel}
        >
          Cancel
        </Button>
        <Button
          type="button"
          variant="primary"
          size="sm"
          leftIcon={<Check className="h-3.5 w-3.5" />}
          onClick={onSave}
        >
          Save edit
        </Button>
      </div>
    </div>
  );
}

export default CaptionEditor;

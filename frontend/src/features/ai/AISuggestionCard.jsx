import { useState } from 'react';
import { Check, Copy, Pencil, Sparkles, X } from 'lucide-react';
import { Badge, Button, Textarea } from '@/components/ui';

export function AISuggestionCard({
  title,
  badgeLabel = 'AI suggestion',
  text,
  meta,
  editable = true,
  acceptLabel = 'Accept',
  showCopy = false,
  onAccept,
  onDismiss,
  children,
}) {
  const [editing, setEditing] = useState(false);
  const [draftText, setDraftText] = useState(text || '');
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(editing ? draftText : text || '');
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  return (
    <div className="space-y-2.5 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <Badge variant="accent" size="sm">
            <Sparkles className="mr-1 h-2.5 w-2.5" aria-hidden="true" />
            {badgeLabel}
          </Badge>
          {title && (
            <span className="truncate text-xs font-bold text-[var(--color-ink)]">{title}</span>
          )}
        </div>
        {onDismiss && (
          <button
            type="button"
            aria-label="Dismiss suggestion"
            onClick={onDismiss}
            className="vc-focus-ring cursor-pointer rounded p-1 text-[var(--color-subtle)] hover:bg-[var(--color-canvas)] hover:text-[var(--color-ink)]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {editing ? (
        <Textarea
          label="Edit before accepting"
          rows={3}
          value={draftText}
          onChange={(e) => setDraftText(e.target.value)}
        />
      ) : (
        <>
          {text && (
            <p className="text-sm leading-relaxed break-words text-[var(--color-ink)]">{text}</p>
          )}
          {children}
        </>
      )}

      {meta && <p className="text-xs leading-relaxed text-[var(--color-muted)]">{meta}</p>}

      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
        {showCopy && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            leftIcon={copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            onClick={handleCopy}
          >
            {copied ? 'Copied' : 'Copy'}
          </Button>
        )}
        {editable && text && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            leftIcon={<Pencil className="h-3.5 w-3.5" />}
            onClick={() => {
              if (!editing) setDraftText(text);
              setEditing((prev) => !prev);
            }}
          >
            {editing ? 'Done editing' : 'Edit'}
          </Button>
        )}
        {onAccept && (
          <Button
            type="button"
            variant="primary"
            size="sm"
            leftIcon={<Check className="h-3.5 w-3.5" />}
            onClick={() => onAccept(editing ? draftText.trim() : text)}
          >
            {acceptLabel}
          </Button>
        )}
      </div>
    </div>
  );
}

export default AISuggestionCard;

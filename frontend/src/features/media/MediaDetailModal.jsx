import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Heart, ImageOff, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { Badge, Button, IconButton, Input, Modal, Spinner } from '@/components/ui';
import { analyzeImageRequest } from '@/services/aiService';
import { getMediaByIdRequest } from '@/services/mediaService';
import { cn } from '@/utils/cn';
import { formatBytes, getAssetLabel } from './mediaUtils';

export function MediaDetailModal({
  open,
  asset,
  hasPrev = false,
  hasNext = false,
  saving = false,
  onPrev,
  onNext,
  onClose,
  onSaveMetadata,
  onToggleFavorite,
  onDelete,
}) {
  const [displayName, setDisplayName] = useState('');
  const [altText, setAltText] = useState('');
  const [tags, setTags] = useState([]);
  const [tagInput, setTagInput] = useState('');
  const [usage, setUsage] = useState(null);
  const [loadingUsage, setLoadingUsage] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [error, setError] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [analysisError, setAnalysisError] = useState('');

  useEffect(() => {
    if (!open || !asset) return;
    setDisplayName(asset.displayName || asset.originalName || '');
    setAltText(asset.altText || '');
    setTags(Array.isArray(asset.tags) ? asset.tags : []);
    setTagInput('');
    setImgFailed(false);
    setError('');
    setAnalysis(null);
    setAnalysisError('');
    setUsage(null);

    const controller = new AbortController();
    setLoadingUsage(true);
    getMediaByIdRequest(asset._id, controller.signal)
      .then((res) => setUsage(res.data?.usage || null))
      .catch(() => {})
      .finally(() => setLoadingUsage(false));

    return () => controller.abort();
  }, [open, asset]);

  if (!asset) return null;

  const handleAddTag = () => {
    const clean = tagInput.trim().toLowerCase();
    if (!clean) return;
    if (clean.length > 40) {
      setError('Tags must be 40 characters or fewer.');
      return;
    }
    if (tags.includes(clean)) {
      setError(`Tag "${clean}" is already added.`);
      return;
    }
    if (tags.length >= 20) {
      setError('At most 20 tags are allowed per image.');
      return;
    }
    setError('');
    setTags((prev) => [...prev, clean]);
    setTagInput('');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!displayName.trim()) {
      setError('Display name cannot be empty.');
      return;
    }
    setError('');
    const result = await onSaveMetadata?.(asset._id, {
      displayName: displayName.trim(),
      altText: altText.trim(),
      tags,
    });
    if (result?.error) setError(result.error);
  };

  const previewSrc = asset.previewUrl || asset.secureUrl;

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={getAssetLabel(asset)}
      description={`Uploaded ${new Date(asset.createdAt).toLocaleDateString()} · ${asset.originalName}`}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <IconButton label="Previous image" size="sm" disabled={!hasPrev} onClick={onPrev}>
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </IconButton>
            <IconButton label="Next image" size="sm" disabled={!hasNext} onClick={onNext}>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </IconButton>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              leftIcon={
                <Heart
                  className={cn('h-4 w-4', asset.isFavorite && 'fill-current text-[#b54747]')}
                />
              }
              onClick={() => onToggleFavorite?.(asset)}
            >
              {asset.isFavorite ? 'Favorited' : 'Favorite'}
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="danger"
              size="sm"
              leftIcon={<Trash2 className="h-3.5 w-3.5" />}
              onClick={() => onDelete?.(asset, usage)}
            >
              Delete
            </Button>
            <Button
              type="submit"
              form="media-metadata-form"
              variant="primary"
              size="sm"
              loading={saving}
            >
              Save metadata
            </Button>
          </div>
        </div>
      }
    >
      <div className="grid gap-6 md:grid-cols-12">
        <div className="flex flex-col gap-3 md:col-span-7">
          <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-canvas)]">
            {previewSrc && !imgFailed ? (
              <img
                src={previewSrc}
                alt={asset.altText || getAssetLabel(asset)}
                onError={() => setImgFailed(true)}
                className="max-h-full max-w-full object-contain"
              />
            ) : (
              <div className="flex flex-col items-center gap-1.5 text-[var(--color-subtle)]">
                <ImageOff className="h-8 w-8" aria-hidden="true" />
                <span className="text-xs">Preview unavailable</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-muted)]">
            <Badge variant="neutral" size="sm" className="uppercase">
              {asset.format}
            </Badge>
            <span>
              {asset.dimensions?.width}&times;{asset.dimensions?.height} px
            </span>
            <span>&middot;</span>
            <span>{formatBytes(asset.size)}</span>
            <span>&middot;</span>
            <span className="capitalize">{asset.source}</span>
          </div>
        </div>

        <form id="media-metadata-form" onSubmit={handleSave} className="space-y-4 md:col-span-5">
          {error && (
            <p role="alert" className="text-xs font-medium text-[var(--color-danger)]">
              {error}
            </p>
          )}

          <Input
            label="Display name"
            value={displayName}
            maxLength={160}
            onChange={(e) => setDisplayName(e.target.value)}
          />

          <Input
            label="Alt text (accessibility)"
            placeholder="Describe what is shown in the image"
            value={altText}
            maxLength={240}
            onChange={(e) => setAltText(e.target.value)}
          />

          <div className="space-y-2">
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <Input
                  label="Tags"
                  placeholder="e.g., workspace, travel"
                  value={tagInput}
                  maxLength={40}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddTag();
                    }
                  }}
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="h-10 shrink-0"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={handleAddTag}
              >
                Add
              </Button>
            </div>

            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-full bg-[var(--color-canvas-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--color-ink-secondary)]"
                  >
                    #{tag}
                    <button
                      type="button"
                      aria-label={`Remove tag ${tag}`}
                      onClick={() => setTags((prev) => prev.filter((t) => t !== tag))}
                      className="cursor-pointer rounded-full p-0.5 hover:text-[var(--color-danger)]"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3 text-xs">
            <p className="font-semibold text-[var(--color-ink)]">Where it&apos;s used</p>
            {loadingUsage ? (
              <div className="mt-2 flex items-center gap-2 text-[var(--color-muted)]">
                <Spinner size="sm" label="Checking usage" /> Checking references...
              </div>
            ) : !usage || usage.totalReferences === 0 ? (
              <p className="mt-1 text-[var(--color-muted)]">
                Not attached to any board or goal yet.
              </p>
            ) : (
              <p className="mt-1 text-[var(--color-ink-secondary)]">
                Used in <strong>{usage.boardCount}</strong>{' '}
                {usage.boardCount === 1 ? 'board' : 'boards'} and{' '}
                <strong>{usage.themeCount}</strong> {usage.themeCount === 1 ? 'goal' : 'goals'}.
              </p>
            )}
          </div>

          <div className="space-y-2 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold text-[var(--color-ink)]">AI visual analysis</p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={analyzing}
                leftIcon={<Sparkles className="h-3.5 w-3.5" />}
                onClick={async () => {
                  setAnalyzing(true);
                  setAnalysisError('');
                  try {
                    const res = await analyzeImageRequest({ assetId: asset._id });
                    setAnalysis(res?.data?.result || null);
                  } catch (err) {
                    setAnalysisError(
                      err?.message || 'Image analysis is unavailable for the current AI model.'
                    );
                  } finally {
                    setAnalyzing(false);
                  }
                }}
              >
                Analyze
              </Button>
            </div>
            <p className="text-[10px] leading-relaxed text-[var(--color-subtle)]">
              Sends this image URL to the configured OpenRouter multimodal model only when you click
              Analyze.
            </p>
            {analysisError && (
              <p role="alert" className="text-[11px] text-[var(--color-danger)]">
                {analysisError}
              </p>
            )}
            {analysis && (
              <div className="space-y-2 border-t border-[var(--color-border)] pt-2">
                <p className="leading-relaxed text-[var(--color-ink-secondary)]">
                  {analysis.description}
                </p>
                {analysis.compatibleThemes?.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {analysis.compatibleThemes.map((t) => (
                      <Badge key={t} variant="accent" size="sm">
                        {t}
                      </Badge>
                    ))}
                  </div>
                )}
                {analysis.dominantColors?.length > 0 && (
                  <p className="text-[11px] text-[var(--color-muted)]">
                    <strong>Colors:</strong> {analysis.dominantColors.join(', ')}
                  </p>
                )}
                {analysis.suggestedSection && (
                  <p className="text-[11px] text-[var(--color-muted)]">
                    <strong>Suggested section:</strong> {analysis.suggestedSection}
                  </p>
                )}
              </div>
            )}
          </div>
        </form>
      </div>
    </Modal>
  );
}

export default MediaDetailModal;

import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Check, Download, Lock, Unlock } from 'lucide-react';
import { Button, Input, Modal, Spinner, Switch } from '@/components/ui';
import { cn } from '@/utils/cn';
import {
  DEFAULT_JPG_QUALITY,
  EXPORT_FORMATS,
  FIT_MODES,
  HTML_ASSET_MODES,
  MAX_EXPORT_DIMENSION,
  MIN_EXPORT_DIMENSION,
} from './exportConstants';
import {
  EXPORT_PRESETS,
  formatAspectRatio,
  resolvePresetDimensions,
  sanitizeExportFilename,
  validateExportDimensions,
} from './exportPresets';
import { ExportPreview } from './ExportPreview';
import { runBoardExport } from './exportService';

const BG_SWATCHES = ['#F7F5F0', '#FFFFFF', '#EFE6DC', '#E4ECE6', '#E4ECF0', '#1C1917'];

export function ExportModal({
  open,
  boardTitle,
  canvasSettings,
  elements = [],
  hasUnsavedConflict = false,
  onFlushAutosave,
  onClose,
  onExportSuccess,
}) {
  const abortRef = useRef(null);

  const [format, setFormat] = useState('png');
  const [presetId, setPresetId] = useState('original');
  const [customWidth, setCustomWidth] = useState(String(canvasSettings?.width || 1600));
  const [customHeight, setCustomHeight] = useState(String(canvasSettings?.height || 1200));
  const [lockRatio, setLockRatio] = useState(true);
  const [fitMode, setFitMode] = useState('fit');
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [transparent, setTransparent] = useState(false);
  const [quality, setQuality] = useState(DEFAULT_JPG_QUALITY);
  const [backgroundColor, setBackgroundColor] = useState(
    canvasSettings?.backgroundColor || '#F7F5F0'
  );
  const [showSafeAreas, setShowSafeAreas] = useState(true);
  const [htmlAssetMode, setHtmlAssetMode] = useState('embedded');

  const [exporting, setExporting] = useState(false);
  const [stage, setStage] = useState('');
  const [error, setError] = useState('');
  const [assetIssues, setAssetIssues] = useState([]);
  const [lastResult, setLastResult] = useState(null);

  const boardRatio = (canvasSettings?.width || 1600) / Math.max(1, canvasSettings?.height || 1200);

  useEffect(() => {
    if (!open) return;
    setError('');
    setAssetIssues([]);
    setLastResult(null);
    setStage('');
    setBackgroundColor(canvasSettings?.backgroundColor || '#F7F5F0');
    setCustomWidth(String(Math.round(canvasSettings?.width || 1600)));
    setCustomHeight(String(Math.round(canvasSettings?.height || 1200)));
    return () => {
      abortRef.current?.abort();
      abortRef.current = null;
    };
  }, [open, canvasSettings?.backgroundColor, canvasSettings?.width, canvasSettings?.height]);

  const { width, height, isWallpaper } = useMemo(
    () => resolvePresetDimensions(presetId, canvasSettings, customWidth, customHeight),
    [presetId, canvasSettings, customWidth, customHeight]
  );

  const dimError = format === 'html' ? null : validateExportDimensions(width, height);

  const previewFilename = sanitizeExportFilename({
    title: boardTitle,
    format,
    width: width || canvasSettings?.width || 1600,
    height: height || canvasSettings?.height || 1200,
  });

  const handleCustomWidthChange = (e) => {
    const raw = e.target.value;
    setCustomWidth(raw);
    const num = Number(raw);
    if (lockRatio && Number.isFinite(num) && num > 0) {
      setCustomHeight(String(Math.round(num / boardRatio)));
    }
  };

  const handleCustomHeightChange = (e) => {
    const raw = e.target.value;
    setCustomHeight(raw);
    const num = Number(raw);
    if (lockRatio && Number.isFinite(num) && num > 0) {
      setCustomWidth(String(Math.round(num * boardRatio)));
    }
  };

  const performExport = async ({ allowMissingAssets = false } = {}) => {
    if (exporting || dimError) return;
    setExporting(true);
    setError('');
    setAssetIssues([]);
    setLastResult(null);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      if (onFlushAutosave && !hasUnsavedConflict) {
        await onFlushAutosave();
      }
      const res = await runBoardExport({
        boardTitle,
        canvasSettings,
        elements,
        format,
        width,
        height,
        fitMode,
        offsetX,
        offsetY,
        backgroundColor,
        transparent: format === 'png' && transparent,
        quality,
        htmlAssetMode,
        allowMissingAssets,
        onStage: (label) => setStage(label),
        signal: controller.signal,
      });
      setLastResult(res);
      onExportSuccess?.(res);
    } catch (err) {
      if (err?.name === 'AbortError') {
        setError('Export cancelled.');
      } else {
        setError(err?.message || 'Unable to export vision board.');
        if (Array.isArray(err?.assetIssues)) {
          setAssetIssues(err.assetIssues);
        }
      }
    } finally {
      setExporting(false);
      setStage('');
      abortRef.current = null;
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        abortRef.current?.abort();
        onClose?.();
      }}
      size="xl"
      title="Export your vision board"
      description="Download a crisp image or standalone HTML copy without modifying your original board."
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span
            className="max-w-xs truncate text-[11px] text-[var(--color-muted)]"
            title={previewFilename}
          >
            {previewFilename}
          </span>
          <div className="flex items-center gap-2">
            {exporting ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => abortRef.current?.abort()}
              >
                Cancel
              </Button>
            ) : (
              <Button type="button" variant="ghost" size="sm" onClick={onClose}>
                Close
              </Button>
            )}
            <Button
              type="button"
              variant="primary"
              size="sm"
              loading={exporting}
              disabled={exporting || Boolean(dimError)}
              leftIcon={<Download className="h-3.5 w-3.5" />}
              onClick={() => performExport({ allowMissingAssets: false })}
            >
              Export {format.toUpperCase()}
            </Button>
          </div>
        </div>
      }
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Controls Column */}
        <div className="space-y-4">
          {hasUnsavedConflict && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[var(--radius-md)] border border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] p-2.5 text-xs text-[var(--color-ink)]"
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-warning)]" />
              <span>
                Your board has a version conflict. This export renders your{' '}
                <strong>current local canvas</strong> without overwriting the server.
              </span>
            </div>
          )}

          {/* Format Selection */}
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-[var(--color-ink-secondary)]">Format</span>
            <div className="grid grid-cols-3 gap-2">
              {EXPORT_FORMATS.map((f) => {
                const active = format === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setFormat(f.id);
                      setError('');
                      setAssetIssues([]);
                    }}
                    className={cn(
                      'vc-focus-ring cursor-pointer rounded-[var(--radius-lg)] border px-3 py-2 text-left transition',
                      active
                        ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]/50 text-[var(--color-ink)]'
                        : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-muted)] hover:border-[var(--color-border-strong)]'
                    )}
                  >
                    <p className="text-xs font-bold">{f.label}</p>
                    <p className="mt-0.5 text-[10px] leading-tight opacity-80">{f.description}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Raster Preset Dimensions */}
          {format !== 'html' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--color-ink-secondary)]">
                  Size preset
                </span>
                <span className="text-[11px] text-[var(--color-subtle)] tabular-nums">
                  Ratio: {formatAspectRatio(width, height)}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {EXPORT_PRESETS.map((preset) => {
                  const active = presetId === preset.id;
                  const dims =
                    preset.id === 'original'
                      ? `${Math.round(canvasSettings?.width || 1600)}×${Math.round(canvasSettings?.height || 1200)}`
                      : preset.id === 'custom'
                        ? 'Custom px'
                        : `${preset.width}×${preset.height}`;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setPresetId(preset.id);
                        setOffsetX(0);
                        setOffsetY(0);
                      }}
                      className={cn(
                        'vc-focus-ring cursor-pointer rounded-[var(--radius-md)] border px-2.5 py-2 text-left transition',
                        active
                          ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]/45 text-[var(--color-ink)]'
                          : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-muted)] hover:border-[var(--color-border-strong)]'
                      )}
                    >
                      <p className="truncate text-[11px] font-bold">{preset.label}</p>
                      <p className="text-[10px] opacity-80 tabular-nums">{dims}</p>
                    </button>
                  );
                })}
              </div>

              {presetId === 'custom' && (
                <div className="space-y-2 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3">
                  <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
                    <Input
                      label="Width (px)"
                      type="number"
                      min={MIN_EXPORT_DIMENSION}
                      max={MAX_EXPORT_DIMENSION}
                      value={customWidth}
                      onChange={handleCustomWidthChange}
                    />
                    <button
                      type="button"
                      aria-label={lockRatio ? 'Unlock aspect ratio' : 'Lock aspect ratio'}
                      onClick={() => setLockRatio((prev) => !prev)}
                      className="vc-focus-ring mb-1.5 flex h-9 w-9 cursor-pointer items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-muted)] hover:text-[var(--color-ink)]"
                    >
                      {lockRatio ? (
                        <Lock className="h-3.5 w-3.5" />
                      ) : (
                        <Unlock className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <Input
                      label="Height (px)"
                      type="number"
                      min={MIN_EXPORT_DIMENSION}
                      max={MAX_EXPORT_DIMENSION}
                      value={customHeight}
                      onChange={handleCustomHeightChange}
                    />
                  </div>
                  {dimError && (
                    <p role="alert" className="text-xs font-medium text-[var(--color-danger)]">
                      {dimError}
                    </p>
                  )}
                </div>
              )}

              {presetId !== 'custom' && dimError && (
                <p role="alert" className="text-xs font-medium text-[var(--color-danger)]">
                  {dimError}
                </p>
              )}
            </div>
          )}

          {/* Fit / Fill & Position */}
          {format !== 'html' && (
            <div className="space-y-2.5 border-t border-[var(--color-border)] pt-3">
              <div className="grid grid-cols-2 gap-2">
                {FIT_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    aria-pressed={fitMode === m.id}
                    onClick={() => {
                      setFitMode(m.id);
                      setOffsetX(0);
                      setOffsetY(0);
                    }}
                    className={cn(
                      'vc-focus-ring cursor-pointer rounded-[var(--radius-md)] border px-3 py-2 text-left transition',
                      fitMode === m.id
                        ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]/45 text-[var(--color-ink)]'
                        : 'border-[var(--color-border)] text-[var(--color-muted)]'
                    )}
                  >
                    <p className="text-xs font-bold">{m.label}</p>
                    <p className="text-[10px] opacity-80">{m.description}</p>
                  </button>
                ))}
              </div>

              {presetId !== 'original' && (
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <label className="space-y-1">
                    <span className="font-medium text-[var(--color-ink-secondary)]">
                      Horizontal offset
                    </span>
                    <input
                      type="range"
                      min="-1"
                      max="1"
                      step="0.05"
                      value={offsetX}
                      onChange={(e) => setOffsetX(Number(e.target.value))}
                      className="w-full accent-[var(--color-accent)]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-medium text-[var(--color-ink-secondary)]">
                      Vertical offset
                    </span>
                    <input
                      type="range"
                      min="-1"
                      max="1"
                      step="0.05"
                      value={offsetY}
                      onChange={(e) => setOffsetY(Number(e.target.value))}
                      className="w-full accent-[var(--color-accent)]"
                    />
                  </label>
                </div>
              )}

              {isWallpaper && (
                <Switch
                  label="Show phone safe-area guides"
                  description="Preview-only overlay for lock-screen clock and home bar (not exported)"
                  checked={showSafeAreas}
                  onChange={setShowSafeAreas}
                />
              )}
            </div>
          )}

          {/* Format-specific Settings */}
          <div className="space-y-3 border-t border-[var(--color-border)] pt-3">
            {format === 'png' && (
              <Switch
                label="Transparent background"
                description="Export PNG without solid canvas backdrop"
                checked={transparent}
                onChange={setTransparent}
              />
            )}

            {format === 'jpg' && (
              <label className="block space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-[var(--color-ink-secondary)]">JPG quality</span>
                  <span className="tabular-nums text-[var(--color-muted)]">
                    {Math.round(quality * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="JPG quality"
                  min="0.5"
                  max="1"
                  step="0.02"
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  className="w-full accent-[var(--color-accent)]"
                />
              </label>
            )}

            {format === 'html' && (
              <div className="space-y-2">
                <span className="text-xs font-semibold text-[var(--color-ink-secondary)]">
                  Asset handling
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {HTML_ASSET_MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      aria-pressed={htmlAssetMode === m.id}
                      onClick={() => setHtmlAssetMode(m.id)}
                      className={cn(
                        'vc-focus-ring cursor-pointer rounded-[var(--radius-md)] border px-3 py-2 text-left transition',
                        htmlAssetMode === m.id
                          ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]/45 text-[var(--color-ink)]'
                          : 'border-[var(--color-border)] text-[var(--color-muted)]'
                      )}
                    >
                      <p className="text-xs font-bold">{m.label}</p>
                      <p className="text-[10px] opacity-80">{m.description}</p>
                    </button>
                  ))}
                </div>
                {htmlAssetMode === 'remote' && (
                  <p className="rounded-[var(--radius-md)] border border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] p-2 text-[11px] text-[var(--color-ink)]">
                    Remote mode keeps the HTML file tiny, but images require an internet connection
                    and active hosting to display.
                  </p>
                )}
              </div>
            )}

            {!(format === 'png' && transparent) && (
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-[var(--color-ink-secondary)]">
                  Frame background
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {BG_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Export background ${hex}`}
                      onClick={() => setBackgroundColor(hex)}
                      className={cn(
                        'vc-focus-ring h-6 w-6 cursor-pointer rounded-full border',
                        backgroundColor.toLowerCase() === hex.toLowerCase()
                          ? 'border-[var(--color-accent)] ring-2 ring-[var(--color-accent)]/30'
                          : 'border-[var(--color-border-strong)]'
                      )}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Real Progress / Error / Success */}
          {exporting && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-2.5 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2.5 text-xs font-medium text-[var(--color-ink)]"
            >
              <Spinner size="sm" tone="accent" label={stage || 'Exporting...'} />
              <span>{stage || 'Preparing export...'}</span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="space-y-2 rounded-[var(--radius-lg)] border border-[var(--color-danger)]/30 bg-[var(--color-danger-soft)] p-3 text-xs text-[var(--color-danger)]"
            >
              <p className="font-semibold">{error}</p>
              {assetIssues.length > 0 && (
                <>
                  <ul className="space-y-0.5 text-[11px]">
                    {assetIssues.map((issue, idx) => (
                      <li key={`${issue.label}-${idx}`}>
                        &bull; {issue.label}: {issue.reason}
                      </li>
                    ))}
                  </ul>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => performExport({ allowMissingAssets: true })}
                  >
                    Continue without missing images
                  </Button>
                </>
              )}
            </div>
          )}

          {lastResult && !exporting && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-[var(--radius-lg)] border border-[var(--color-success-border)] bg-[var(--color-success-bg)] p-3 text-xs text-[var(--color-success)]"
            >
              <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="space-y-0.5">
                <p className="font-semibold">
                  Downloaded {lastResult.filename} ({(lastResult.byteSize / 1024).toFixed(1)} KB)
                </p>
                {lastResult.exceededSizeLimit && (
                  <p className="text-[11px]">
                    Embedded size exceeded 12 MB; remaining images fell back to remote HTTPS URLs.
                  </p>
                )}
                {lastResult.usesRemoteAssets && !lastResult.exceededSizeLimit && (
                  <p className="text-[11px]">
                    This HTML file uses remote image URLs and needs those images to remain online.
                  </p>
                )}
                {lastResult.sizeOmittedAssetsCount > 0 && (
                  <p className="text-[11px]">
                    {lastResult.sizeOmittedAssetsCount} image(s) exceeded the 12 MB offline
                    embedding budget and were omitted.
                  </p>
                )}
                {lastResult.omittedAssetsCount > lastResult.sizeOmittedAssetsCount && (
                  <p className="text-[11px]">
                    {lastResult.omittedAssetsCount - lastResult.sizeOmittedAssetsCount} unavailable
                    or unsafe image(s) were omitted.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Live Preview Column */}
        <ExportPreview
          canvasSettings={canvasSettings}
          elements={elements}
          width={dimError ? canvasSettings?.width : width}
          height={dimError ? canvasSettings?.height : height}
          fitMode={fitMode}
          offsetX={offsetX}
          offsetY={offsetY}
          backgroundColor={backgroundColor}
          transparent={transparent}
          format={format}
          isWallpaper={isWallpaper}
          showSafeAreas={showSafeAreas}
        />
      </div>
    </Modal>
  );
}

export default ExportModal;

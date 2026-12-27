import { useRef, useState } from 'react';
import { AlertTriangle, Check, CopyPlus, Download } from 'lucide-react';
import { Button, Spinner, Switch } from '@/components/ui';
import { DEFAULT_JPG_QUALITY } from '@/features/export/exportConstants';
import { sanitizeExportFilename } from '@/features/export/exportPresets';
import { runBoardExport } from '@/features/export/exportService';
import { createBoardRequest } from '@/services/boardService';
import { cn } from '@/utils/cn';
import { cloneDerivedElementsForNewBoard } from './resizeLayoutEngine';

export function ResizeExportControls({
  boardTitle,
  targetYear,
  preset,
  derivedDoc,
  dimError,
  onExportSuccess,
  onSavedAsNewBoard,
}) {
  const abortRef = useRef(null);
  const [format, setFormat] = useState('png');
  const [transparent, setTransparent] = useState(false);
  const [quality, setQuality] = useState(DEFAULT_JPG_QUALITY);
  const [exporting, setExporting] = useState(false);
  const [stage, setStage] = useState('');
  const [savingBoard, setSavingBoard] = useState(false);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const cw = derivedDoc?.canvasSettings?.width || 1080;
  const ch = derivedDoc?.canvasSettings?.height || 1080;
  const safeBaseTitle = `${boardTitle || 'vision-board'}-${preset?.platform || 'social'}-${preset?.format || 'custom'}`;
  const previewFilename = sanitizeExportFilename({
    title: safeBaseTitle,
    format,
    width: cw,
    height: ch,
  });

  const handleExport = async ({ allowMissingAssets = false } = {}) => {
    if (exporting || dimError) return;
    setExporting(true);
    setError('');
    setStatusMsg('');
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      // Derived doc already maps every element to targetWidth x targetHeight,
      // so pass fitMode='fit' with zero offsets to match preview pixel-for-pixel.
      const res = await runBoardExport({
        boardTitle: safeBaseTitle,
        canvasSettings: derivedDoc.canvasSettings,
        elements: derivedDoc.elements,
        format,
        width: cw,
        height: ch,
        fitMode: 'fit',
        offsetX: 0,
        offsetY: 0,
        backgroundColor: derivedDoc.canvasSettings.backgroundColor,
        transparent: format === 'png' && transparent,
        quality,
        allowMissingAssets,
        onStage: (label) => setStage(label),
        signal: controller.signal,
      });
      setStatusMsg(`Downloaded ${res.filename}`);
      onExportSuccess?.(res);
    } catch (err) {
      if (err?.name === 'AbortError') {
        setError('Export cancelled.');
      } else {
        setError(err?.message || 'Export failed.');
      }
    } finally {
      setExporting(false);
      setStage('');
      abortRef.current = null;
    }
  };

  const handleSaveAsNewBoard = async () => {
    if (savingBoard || dimError) return;
    setSavingBoard(true);
    setError('');
    setStatusMsg('');
    try {
      const nextTitle =
        `${boardTitle || 'Vision Board'} (${preset?.platform || 'Custom'} ${preset?.format || `${cw}×${ch}`})`.slice(
          0,
          120
        );
      const res = await createBoardRequest({
        title: nextTitle,
        description: `Resized copy created from "${boardTitle || 'Vision Board'}" at ${cw}×${ch} px.`,
        targetYear: targetYear || 2027,
        canvasSettings: {
          width: cw,
          height: ch,
          backgroundColor: derivedDoc.canvasSettings.backgroundColor || '#F7F5F0',
          backgroundType: derivedDoc.canvasSettings.backgroundType === 'image' ? 'image' : 'color',
          backgroundImageAssetId:
            derivedDoc.canvasSettings.backgroundType === 'image'
              ? derivedDoc.canvasSettings.backgroundImageAssetId || null
              : null,
          backgroundOpacity: derivedDoc.canvasSettings.backgroundOpacity ?? 1,
          showGrid: Boolean(derivedDoc.canvasSettings.showGrid),
          snapToGrid: Boolean(derivedDoc.canvasSettings.snapToGrid),
          gridSize: Math.round(derivedDoc.canvasSettings.gridSize || 20),
        },
        elements: cloneDerivedElementsForNewBoard(derivedDoc.elements),
      });
      const created = res?.data?.board;
      setStatusMsg(`Saved new board "${created?.title || nextTitle}". Original untouched.`);
      onSavedAsNewBoard?.(created);
    } catch (err) {
      setError(err?.message || 'Could not save resized copy as a new board.');
    } finally {
      setSavingBoard(false);
    }
  };

  return (
    <div className="space-y-3 border-t border-[var(--color-border)] pt-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-bold tracking-wide text-[var(--color-ink)] uppercase">
          Export
        </h3>
        <span className="truncate text-[10px] text-[var(--color-subtle)] tabular-nums">
          {cw} &times; {ch} px
        </span>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        {['png', 'jpg'].map((fmt) => (
          <button
            key={fmt}
            type="button"
            aria-pressed={format === fmt}
            onClick={() => setFormat(fmt)}
            className={cn(
              'vc-focus-ring cursor-pointer rounded-[var(--radius-md)] border py-1.5 text-xs font-bold uppercase transition',
              format === fmt
                ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-muted)]'
            )}
          >
            {fmt}
          </button>
        ))}
      </div>

      {format === 'png' && (
        <Switch label="Transparent background" checked={transparent} onChange={setTransparent} />
      )}

      {format === 'jpg' && (
        <div className="space-y-1">
          <label className="flex items-center justify-between text-[11px] font-medium text-[var(--color-muted)]">
            <span>JPG quality</span>
            <span className="tabular-nums">{Math.round(quality * 100)}%</span>
          </label>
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
        </div>
      )}

      <p className="truncate text-[10px] text-[var(--color-subtle)]" title={previewFilename}>
        File: {previewFilename}
      </p>

      {error && (
        <div
          role="alert"
          className="space-y-2 rounded-[var(--radius-md)] border border-[var(--color-error-border)] bg-[var(--color-error-bg)] p-2.5 text-xs text-[var(--color-error)]"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          {error.includes('could not be loaded') && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => handleExport({ allowMissingAssets: true })}
            >
              Export without blocked images
            </Button>
          )}
        </div>
      )}

      {statusMsg && (
        <p
          role="status"
          className="flex items-center gap-1.5 text-xs font-medium text-[var(--color-success)]"
        >
          <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{statusMsg}</span>
        </p>
      )}

      <div className="flex flex-col gap-2">
        {exporting ? (
          <Button
            type="button"
            variant="danger"
            size="sm"
            className="w-full"
            onClick={() => abortRef.current?.abort()}
          >
            <Spinner size="sm" label={stage || 'Exporting'} />
            <span>Cancel ({stage || 'Working...'})</span>
          </Button>
        ) : (
          <Button
            type="button"
            variant="primary"
            size="sm"
            className="w-full"
            disabled={Boolean(dimError)}
            leftIcon={<Download className="h-3.5 w-3.5" />}
            onClick={() => handleExport()}
          >
            Export {format.toUpperCase()}
          </Button>
        )}

        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="w-full"
          loading={savingBoard}
          disabled={Boolean(dimError)}
          leftIcon={<CopyPlus className="h-3.5 w-3.5" />}
          onClick={handleSaveAsNewBoard}
        >
          Save as new board
        </Button>
      </div>
    </div>
  );
}

export default ResizeExportControls;

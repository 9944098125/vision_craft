import { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { Modal } from '@/components/ui';
import { validateExportDimensions } from '@/features/export/exportPresets';
import { cn } from '@/utils/cn';
import { AISuggestionPanel } from './AISuggestionPanel';
import { LayoutAdjustmentPanel } from './LayoutAdjustmentPanel';
import { PlatformPresetSelector } from './PlatformPresetSelector';
import { ResizeExportControls } from './ResizeExportControls';
import { ResizePreview } from './ResizePreview';
import { computeResizedBoardDocument, detectSafeAreaWarnings } from './resizeLayoutEngine';
import { resolveSocialPreset } from './socialPresets';

const CONTROL_TABS = [
  { id: 'presets', label: 'Presets' },
  { id: 'layout', label: 'Layout' },
  { id: 'ai', label: 'AI Tips' },
];

export function SocialMediaResizer({
  open,
  boardId,
  boardTitle,
  targetYear,
  canvasSettings,
  elements = [],
  onClose,
  onExportSuccess,
  onSavedAsNewBoard,
}) {
  const aiEnabled = useSelector((state) => state.ai?.enabled ?? true);

  const [activeTab, setActiveTab] = useState('presets');
  const [presetId, setPresetId] = useState('instagram-square-post');
  const [customWidth, setCustomWidth] = useState('1200');
  const [customHeight, setCustomHeight] = useState('1200');
  const [fitMode, setFitMode] = useState('fit');
  const [alignment, setAlignment] = useState('center');
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [textScale, setTextScale] = useState(1);
  const [backgroundColor, setBackgroundColor] = useState(
    canvasSettings?.backgroundColor || '#F7F5F0'
  );
  const [showSafeAreas, setShowSafeAreas] = useState(true);
  const [aiOverrides, setAiOverrides] = useState(null);

  useEffect(() => {
    if (!open) return;
    setBackgroundColor(canvasSettings?.backgroundColor || '#F7F5F0');
    setAiOverrides(null);
  }, [open, canvasSettings?.backgroundColor]);

  const { preset, width, height } = useMemo(
    () => resolveSocialPreset(presetId, customWidth, customHeight),
    [presetId, customWidth, customHeight]
  );

  const dimError = validateExportDimensions(width, height);
  const safeWidth = dimError ? 1080 : width;
  const safeHeight = dimError ? 1080 : height;

  const derivedDoc = useMemo(
    () =>
      computeResizedBoardDocument({
        canvasSettings,
        elements,
        targetWidth: safeWidth,
        targetHeight: safeHeight,
        fitMode,
        alignment,
        offsetX,
        offsetY,
        backgroundColor,
        textScale,
        aiOverrides,
      }),
    [
      canvasSettings,
      elements,
      safeWidth,
      safeHeight,
      fitMode,
      alignment,
      offsetX,
      offsetY,
      backgroundColor,
      textScale,
      aiOverrides,
    ]
  );

  const safeAreaWarnings = useMemo(
    () => detectSafeAreaWarnings(derivedDoc.elements, safeWidth, safeHeight, preset.safeArea),
    [derivedDoc.elements, safeWidth, safeHeight, preset.safeArea]
  );

  const handleResetLayout = () => {
    setFitMode('fit');
    setAlignment('center');
    setOffsetX(0);
    setOffsetY(0);
    setTextScale(1);
    setBackgroundColor(canvasSettings?.backgroundColor || '#F7F5F0');
    setAiOverrides(null);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title="Resize for Social Media"
      description="Preview and export platform-specific formats. Your original board is never modified."
    >
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Live Preview */}
        <div className="flex flex-col gap-2.5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-[var(--color-ink)]">{preset.label}</span>
            <span className="text-[var(--color-muted)] tabular-nums">
              {safeWidth} &times; {safeHeight} px &middot; {preset.ratio}
            </span>
          </div>

          <ResizePreview
            derivedDoc={derivedDoc}
            safeArea={preset.safeArea}
            showSafeAreas={showSafeAreas}
          />
        </div>

        {/* Right: Controls + Export */}
        <div className="flex flex-col gap-4 lg:col-span-5">
          <div
            role="tablist"
            aria-label="Resizer controls"
            className="grid grid-cols-3 gap-1 rounded-[var(--radius-lg)] bg-[var(--color-canvas)] p-1"
          >
            {CONTROL_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={activeTab === t.id}
                onClick={() => setActiveTab(t.id)}
                className={cn(
                  'vc-focus-ring cursor-pointer rounded-[var(--radius-md)] py-1.5 text-xs font-semibold transition',
                  activeTab === t.id
                    ? 'bg-[var(--color-surface)] text-[var(--color-ink)] shadow-2xs'
                    : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="max-h-[360px] overflow-y-auto pr-1">
            {activeTab === 'presets' && (
              <PlatformPresetSelector
                selectedPresetId={presetId}
                customWidth={customWidth}
                customHeight={customHeight}
                dimError={dimError}
                onSelectPreset={(id) => {
                  setPresetId(id);
                  setAiOverrides(null);
                }}
                onCustomWidthChange={setCustomWidth}
                onCustomHeightChange={setCustomHeight}
              />
            )}

            {activeTab === 'layout' && (
              <LayoutAdjustmentPanel
                fitMode={fitMode}
                alignment={alignment}
                offsetX={offsetX}
                offsetY={offsetY}
                textScale={textScale}
                backgroundColor={backgroundColor}
                showSafeAreas={showSafeAreas}
                safeAreaNote={preset.safeArea?.note}
                safeAreaWarnings={safeAreaWarnings}
                onFitModeChange={setFitMode}
                onAlignmentChange={(mode) => {
                  setAlignment(mode);
                  if (mode === 'center') setOffsetY(0);
                  if (mode === 'top') setOffsetY(-1);
                  if (mode === 'bottom') setOffsetY(1);
                }}
                onOffsetXChange={setOffsetX}
                onOffsetYChange={setOffsetY}
                onTextScaleChange={setTextScale}
                onBackgroundColorChange={setBackgroundColor}
                onShowSafeAreasChange={setShowSafeAreas}
                onReset={handleResetLayout}
              />
            )}

            {activeTab === 'ai' && (
              <AISuggestionPanel
                boardId={boardId}
                preset={preset}
                targetWidth={safeWidth}
                targetHeight={safeHeight}
                fitMode={fitMode}
                aiEnabled={aiEnabled}
                hasAppliedOverrides={Boolean(aiOverrides)}
                onApplyRecommendation={({ fitMode: nextFit, overrides }) => {
                  if (nextFit) setFitMode(nextFit);
                  setAiOverrides(overrides);
                }}
                onResetOverrides={() => setAiOverrides(null)}
              />
            )}
          </div>

          <ResizeExportControls
            boardTitle={boardTitle}
            targetYear={targetYear}
            preset={preset}
            derivedDoc={derivedDoc}
            dimError={dimError}
            onExportSuccess={onExportSuccess}
            onSavedAsNewBoard={onSavedAsNewBoard}
          />
        </div>
      </div>
    </Modal>
  );
}

export default SocialMediaResizer;

import { RotateCcw } from 'lucide-react';
import { Button, Switch } from '@/components/ui';
import { FIT_MODES } from '@/features/export/exportConstants';
import { cn } from '@/utils/cn';
import { ALIGNMENT_MODES } from './resizeLayoutEngine';

const BG_SWATCHES = ['#F7F5F0', '#FFFFFF', '#EFE6DC', '#E4ECE6', '#E4ECF0', '#1C1917'];

export function LayoutAdjustmentPanel({
  fitMode,
  alignment,
  offsetX,
  offsetY,
  textScale,
  backgroundColor,
  showSafeAreas,
  safeAreaNote,
  safeAreaWarnings = [],
  onFitModeChange,
  onAlignmentChange,
  onOffsetXChange,
  onOffsetYChange,
  onTextScaleChange,
  onBackgroundColorChange,
  onShowSafeAreasChange,
  onReset,
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold tracking-wide text-[var(--color-ink)] uppercase">
          Layout &amp; Fit
        </h3>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          leftIcon={<RotateCcw className="h-3 w-3" />}
          onClick={onReset}
        >
          Reset
        </Button>
      </div>

      {/* Fit / Fill */}
      <div className="grid grid-cols-2 gap-1.5">
        {FIT_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            aria-pressed={fitMode === m.id}
            onClick={() => onFitModeChange(m.id)}
            className={cn(
              'vc-focus-ring cursor-pointer rounded-[var(--radius-md)] border px-3 py-2 text-left transition',
              fitMode === m.id
                ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]/60 text-[var(--color-ink)]'
                : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-muted)]'
            )}
          >
            <span className="block text-xs font-bold">{m.label}</span>
            <span className="block text-[10px] leading-snug opacity-80">{m.description}</span>
          </button>
        ))}
      </div>

      {/* Alignment */}
      <div className="space-y-1.5">
        <span className="text-xs font-medium text-[var(--color-ink-secondary)]">Alignment</span>
        <div className="grid grid-cols-3 gap-1.5">
          {ALIGNMENT_MODES.map((a) => (
            <button
              key={a.id}
              type="button"
              aria-pressed={alignment === a.id}
              onClick={() => onAlignmentChange(a.id)}
              className={cn(
                'vc-focus-ring cursor-pointer rounded-[var(--radius-md)] border py-1.5 text-xs font-semibold transition',
                alignment === a.id
                  ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                  : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-muted)] hover:text-[var(--color-ink)]'
              )}
            >
              {a.label}
            </button>
          ))}
        </div>
      </div>

      {/* Custom X/Y Position Sliders */}
      <div className="space-y-2.5">
        <div className="space-y-1">
          <label className="flex items-center justify-between text-[11px] font-medium text-[var(--color-muted)]">
            <span>Horizontal offset</span>
            <span className="tabular-nums">{Math.round(offsetX * 100)}%</span>
          </label>
          <input
            type="range"
            aria-label="Horizontal offset"
            min="-1"
            max="1"
            step="0.05"
            value={offsetX}
            onChange={(e) => onOffsetXChange(Number(e.target.value))}
            className="w-full accent-[var(--color-accent)]"
          />
        </div>
        <div className="space-y-1">
          <label className="flex items-center justify-between text-[11px] font-medium text-[var(--color-muted)]">
            <span>Vertical offset</span>
            <span className="tabular-nums">{Math.round(offsetY * 100)}%</span>
          </label>
          <input
            type="range"
            aria-label="Vertical offset"
            min="-1"
            max="1"
            step="0.05"
            value={offsetY}
            onChange={(e) => {
              onAlignmentChange('custom');
              onOffsetYChange(Number(e.target.value));
            }}
            className="w-full accent-[var(--color-accent)]"
          />
        </div>
        <div className="space-y-1">
          <label className="flex items-center justify-between text-[11px] font-medium text-[var(--color-muted)]">
            <span>Text scale</span>
            <span className="tabular-nums">{Math.round(textScale * 100)}%</span>
          </label>
          <input
            type="range"
            aria-label="Text readability scale"
            min="0.7"
            max="1.5"
            step="0.05"
            value={textScale}
            onChange={(e) => onTextScaleChange(Number(e.target.value))}
            className="w-full accent-[var(--color-accent)]"
          />
        </div>
      </div>

      {/* Background fill */}
      <div className="space-y-1.5">
        <span className="text-xs font-medium text-[var(--color-ink-secondary)]">
          Padding background
        </span>
        <div className="flex flex-wrap gap-1.5">
          {BG_SWATCHES.map((hex) => (
            <button
              key={hex}
              type="button"
              aria-label={`Background ${hex}`}
              onClick={() => onBackgroundColorChange(hex)}
              className={cn(
                'vc-focus-ring h-7 w-7 cursor-pointer rounded-[var(--radius-sm)] border',
                backgroundColor?.toUpperCase() === hex.toUpperCase()
                  ? 'border-[var(--color-accent)] ring-2 ring-[var(--color-accent)]/30'
                  : 'border-[var(--color-border-strong)]'
              )}
              style={{ backgroundColor: hex }}
            />
          ))}
        </div>
      </div>

      {/* Safe Area Overlay */}
      <div className="space-y-2 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3">
        <Switch
          label="Show safe-area guide"
          description="Approximate overlay (preview only)"
          checked={showSafeAreas}
          onChange={onShowSafeAreasChange}
        />
        {safeAreaNote && (
          <p className="text-[10px] leading-relaxed text-[var(--color-subtle)]">{safeAreaNote}</p>
        )}
        {safeAreaWarnings.length > 0 && (
          <p className="text-[11px] font-medium text-[var(--color-warning)]">
            {safeAreaWarnings.length}{' '}
            {safeAreaWarnings.length === 1 ? 'element extends' : 'elements extend'} outside the
            approximate safe zone.
          </p>
        )}
      </div>
    </div>
  );
}

export default LayoutAdjustmentPanel;

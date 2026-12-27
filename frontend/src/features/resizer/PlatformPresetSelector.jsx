import { Input } from '@/components/ui';
import { MAX_EXPORT_DIMENSION, MIN_EXPORT_DIMENSION } from '@/features/export/exportConstants';
import { formatAspectRatio } from '@/features/export/exportPresets';
import { cn } from '@/utils/cn';
import { SOCIAL_PLATFORM_GROUPS, SOCIAL_RESIZE_PRESETS } from './socialPresets';

export function PlatformPresetSelector({
  selectedPresetId,
  customWidth,
  customHeight,
  dimError,
  onSelectPreset,
  onCustomWidthChange,
  onCustomHeightChange,
}) {
  return (
    <div className="space-y-3">
      {SOCIAL_PLATFORM_GROUPS.map((platform) => {
        const items = SOCIAL_RESIZE_PRESETS.filter((p) => p.platform === platform);
        return (
          <div key={platform} className="space-y-1.5">
            <p className="text-[11px] font-bold tracking-wide text-[var(--color-subtle)] uppercase">
              {platform}
            </p>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {items.map((preset) => {
                const active = selectedPresetId === preset.id;
                const previewW = preset.width || 1080;
                const previewH = preset.height || 1080;
                const maxSide = 26;
                const scale = Math.min(maxSide / previewW, maxSide / previewH);
                const boxW = Math.max(8, Math.round(previewW * scale));
                const boxH = Math.max(6, Math.round(previewH * scale));

                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSelectPreset(preset.id)}
                    className={cn(
                      'vc-focus-ring flex cursor-pointer items-center gap-2.5 rounded-[var(--radius-lg)] border px-2.5 py-2 text-left transition',
                      active
                        ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]/55'
                        : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-border-strong)]'
                    )}
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-[var(--color-canvas)]">
                      <span
                        aria-hidden="true"
                        className={cn(
                          'block rounded-[2px] border',
                          active
                            ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/25'
                            : 'border-[var(--color-border-strong)] bg-[var(--color-surface)]'
                        )}
                        style={{ width: boxW, height: boxH }}
                      />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-bold text-[var(--color-ink)]">
                        {preset.format}
                      </span>
                      <span className="block text-[10px] text-[var(--color-muted)] tabular-nums">
                        {preset.width && preset.height
                          ? `${preset.width} × ${preset.height} · ${preset.ratio}`
                          : 'Enter width & height'}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}

      {selectedPresetId === 'custom' && (
        <div className="space-y-2 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3">
          <div className="grid grid-cols-2 gap-2.5">
            <Input
              label="Width (px)"
              type="number"
              min={MIN_EXPORT_DIMENSION}
              max={MAX_EXPORT_DIMENSION}
              value={customWidth}
              onChange={(e) => onCustomWidthChange(e.target.value)}
            />
            <Input
              label="Height (px)"
              type="number"
              min={MIN_EXPORT_DIMENSION}
              max={MAX_EXPORT_DIMENSION}
              value={customHeight}
              onChange={(e) => onCustomHeightChange(e.target.value)}
            />
          </div>
          <p className="text-[11px] text-[var(--color-subtle)] tabular-nums">
            Aspect ratio: {formatAspectRatio(customWidth, customHeight)}
          </p>
          {dimError && (
            <p role="alert" className="text-xs font-medium text-[var(--color-error)]">
              {dimError}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export default PlatformPresetSelector;

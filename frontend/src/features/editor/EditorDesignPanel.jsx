import { useState } from 'react';
import { LayoutGrid, Palette, Type } from 'lucide-react';
import {
  COLOR_PALETTES,
  LAYOUT_PRESETS,
  TYPOGRAPHY_PAIRINGS,
} from '@/features/templates/designPresets';
import { cn } from '@/utils/cn';

export function EditorDesignPanel({
  selectedCount = 0,
  designSettings = {},
  onApplyPalette,
  onApplyTypography,
  onApplyLayout,
}) {
  const [scope, setScope] = useState('global'); // 'global' | 'selected'
  const effectiveScope = selectedCount > 0 ? scope : 'global';

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-sm font-bold text-[var(--color-ink)]">Design &amp; Style</h2>
        <p className="mt-0.5 text-xs text-[var(--color-muted)]">
          Apply cohesive palettes, font pairings, and real layouts in one click (all undoable).
        </p>
      </div>

      {/* Clear scope toggle */}
      <div className="space-y-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--color-subtle)]">
          Apply style changes to
        </p>
        <div className="grid grid-cols-2 gap-1 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-1">
          <button
            type="button"
            onClick={() => setScope('global')}
            className={cn(
              'vc-focus-ring cursor-pointer rounded py-1.5 text-[11px] font-semibold transition',
              effectiveScope === 'global'
                ? 'bg-white text-[var(--color-accent)] shadow-xs'
                : 'text-[var(--color-muted)]'
            )}
          >
            Entire board
          </button>
          <button
            type="button"
            disabled={selectedCount === 0}
            onClick={() => setScope('selected')}
            className={cn(
              'vc-focus-ring rounded py-1.5 text-[11px] font-semibold transition',
              selectedCount === 0
                ? 'cursor-not-allowed text-[var(--color-subtle)] opacity-60'
                : effectiveScope === 'selected'
                  ? 'cursor-pointer bg-white text-[var(--color-accent)] shadow-xs'
                  : 'cursor-pointer text-[var(--color-muted)]'
            )}
          >
            Selected ({selectedCount})
          </button>
        </div>
      </div>

      {/* 12 Curated Color Palettes */}
      <section className="space-y-2.5">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--color-ink)]">
          <Palette className="h-3.5 w-3.5 text-[var(--color-accent)]" aria-hidden="true" />
          Color palettes
        </div>
        <div className="grid grid-cols-2 gap-2">
          {COLOR_PALETTES.map((palette) => {
            const active = designSettings?.paletteId === palette.id;
            return (
              <button
                key={palette.id}
                type="button"
                onClick={() => onApplyPalette(palette, effectiveScope)}
                className={cn(
                  'vc-focus-ring cursor-pointer rounded-[var(--radius-md)] border p-2 text-left transition',
                  active
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]/50'
                    : 'border-[var(--color-border)] bg-[var(--color-canvas)] hover:border-[var(--color-border-strong)]'
                )}
              >
                <div className="flex overflow-hidden rounded border border-black/10">
                  {[palette.bg, palette.surface, palette.accent, palette.ink].map((hex) => (
                    <span key={hex} className="h-4 flex-1" style={{ backgroundColor: hex }} />
                  ))}
                </div>
                <p className="mt-1.5 truncate text-[10px] font-semibold text-[var(--color-ink)]">
                  {palette.name}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Typography Pairings */}
      <section className="space-y-2.5 border-t border-[var(--color-border)] pt-4">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--color-ink)]">
          <Type className="h-3.5 w-3.5 text-[var(--color-accent)]" aria-hidden="true" />
          Typography pairings
        </div>
        <div className="space-y-1.5">
          {TYPOGRAPHY_PAIRINGS.map((pair) => (
            <button
              key={pair.id}
              type="button"
              onClick={() => onApplyTypography(pair, effectiveScope)}
              className="vc-focus-ring flex w-full cursor-pointer items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2 text-left transition hover:border-[var(--color-accent)]"
            >
              <span
                className="text-sm font-bold text-[var(--color-ink)]"
                style={{ fontFamily: pair.heading }}
              >
                {pair.sample}
              </span>
              <span className="shrink-0 text-[10px] text-[var(--color-muted)]">{pair.name}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Real Layout Presets */}
      <section className="space-y-2.5 border-t border-[var(--color-border)] pt-4">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--color-ink)]">
          <LayoutGrid className="h-3.5 w-3.5 text-[var(--color-accent)]" aria-hidden="true" />
          Layout presets
        </div>
        <p className="text-[11px] text-[var(--color-muted)]">
          Rearranges unlocked elements without deleting your content or images.
        </p>
        <div className="grid grid-cols-1 gap-1.5">
          {LAYOUT_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onApplyLayout(preset.id)}
              className="vc-focus-ring flex w-full cursor-pointer flex-col items-start rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2 text-left transition hover:border-[var(--color-accent)]"
            >
              <span className="text-xs font-semibold text-[var(--color-ink)]">{preset.name}</span>
              <span className="mt-0.5 text-[10px] leading-snug text-[var(--color-muted)]">
                {preset.desc}
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

export default EditorDesignPanel;

import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDownToLine,
  ArrowUpToLine,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Lock,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Unlock,
} from 'lucide-react';
import { Button, IconButton, Input, Select, Switch } from '@/components/ui';
import { AIAssistButton } from '@/features/ai/AIAssistButton';
import { cn } from '@/utils/cn';
import { RichTextField } from './RichTextField';
import { stripHtmlToPlainText } from './richTextUtils';
import {
  BACKGROUND_SWATCHES,
  COLOR_PALETTE,
  FONT_OPTIONS,
  FONT_WEIGHT_OPTIONS,
} from './editorConstants';

function ColorSwatchRow({ label, value, onChange }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-[var(--color-ink-secondary)]">{label}</span>
        <span className="text-[11px] uppercase text-[var(--color-subtle)] tabular-nums">
          {value || 'none'}
        </span>
      </div>
      <div className="grid grid-cols-6 gap-1.5">
        {COLOR_PALETTE.map((hex) => {
          const active = (value || '').toLowerCase() === hex.toLowerCase();
          return (
            <button
              key={`${label}-${hex}`}
              type="button"
              aria-label={`${label} ${hex}`}
              onClick={() => onChange(hex)}
              className={cn(
                'vc-focus-ring h-6 w-full cursor-pointer rounded border transition',
                active
                  ? 'border-[var(--color-accent)] ring-2 ring-[var(--color-accent)]/30'
                  : 'border-[var(--color-border-strong)]'
              )}
              style={{
                backgroundColor: hex === 'transparent' ? '#FFFFFF' : hex,
                backgroundImage:
                  hex === 'transparent'
                    ? 'linear-gradient(45deg, #e5e5e5 25%, transparent 25%, transparent 75%, #e5e5e5 75%)'
                    : undefined,
                backgroundSize: hex === 'transparent' ? '8px 8px' : undefined,
              }}
            />
          );
        })}
      </div>
    </div>
  );
}

export function EditorPropertiesPanel({
  selectedElements = [],
  canvasSettings,
  themes = [],
  onUpdateElement,
  onUpdateCanvas,
  onDuplicate,
  onDelete,
  onMoveLayer,
  onOpenAiAssist,
  collapsed = false,
  onToggleCollapse,
  inDrawer = false,
}) {
  const element = selectedElements.length === 1 ? selectedElements[0] : null;

  if (collapsed && !inDrawer) {
    return (
      <aside
        aria-label="Properties panel"
        className="flex w-[44px] shrink-0 flex-col items-center border-l border-[var(--color-border)] bg-[var(--color-surface)] py-3"
      >
        <IconButton label="Open properties panel" size="sm" onClick={onToggleCollapse}>
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
        </IconButton>

        {onToggleCollapse && (
          <div className="mt-auto pt-2">
            <IconButton label="Expand properties panel" size="sm" onClick={onToggleCollapse}>
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          </div>
        )}
      </aside>
    );
  }

  return (
    <aside
      aria-label="Properties panel"
      className={cn(
        'flex shrink-0 flex-col border-l border-[var(--color-border)] bg-[var(--color-surface)]',
        inDrawer ? 'h-full w-full' : 'w-[350px]'
      )}
    >
      <div className="flex-1 overflow-y-auto p-4">
        {selectedElements.length > 1 ? (
          <div className="space-y-4">
            <div className="border-b border-[var(--color-border)] pb-3">
              <h2 className="text-sm font-bold text-[var(--color-ink)]">
                {selectedElements.length} elements selected
              </h2>
              <p className="mt-0.5 text-xs text-[var(--color-muted)]">
                Drag together on the canvas, duplicate, or remove selection.
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="flex-1"
                leftIcon={<Copy className="h-3.5 w-3.5" />}
                onClick={onDuplicate}
              >
                Duplicate
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                className="flex-1"
                leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                onClick={onDelete}
              >
                Delete
              </Button>
            </div>
          </div>
        ) : !element ? (
          <div className="space-y-5">
            <div className="border-b border-[var(--color-border)] pb-3">
              <h2 className="text-sm font-bold text-[var(--color-ink)]">Board Settings</h2>
              <p className="mt-0.5 text-xs text-[var(--color-muted)]">
                Select any element on the canvas to edit its properties.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-[var(--radius-md)] bg-[var(--color-canvas)] p-2.5">
                <p className="text-[var(--color-subtle)]">Width</p>
                <p className="font-bold text-[var(--color-ink)] tabular-nums">
                  {canvasSettings.width} px
                </p>
              </div>
              <div className="rounded-[var(--radius-md)] bg-[var(--color-canvas)] p-2.5">
                <p className="text-[var(--color-subtle)]">Height</p>
                <p className="font-bold text-[var(--color-ink)] tabular-nums">
                  {canvasSettings.height} px
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-[var(--color-ink-secondary)]">Background</p>
              <div className="grid grid-cols-4 gap-2">
                {BACKGROUND_SWATCHES.map((swatch) => (
                  <button
                    key={swatch.id}
                    type="button"
                    aria-label={`Board background ${swatch.label}`}
                    onClick={() =>
                      onUpdateCanvas({
                        backgroundType: 'color',
                        backgroundColor: swatch.value,
                        backgroundImageAssetId: null,
                        backgroundImageUrl: null,
                      })
                    }
                    className={cn(
                      'vc-focus-ring h-8 cursor-pointer rounded-[var(--radius-md)] border',
                      canvasSettings.backgroundColor?.toUpperCase() === swatch.value.toUpperCase()
                        ? 'border-[var(--color-accent)] ring-2 ring-[var(--color-accent)]/30'
                        : 'border-[var(--color-border-strong)]'
                    )}
                    style={{ backgroundColor: swatch.value }}
                  />
                ))}
              </div>
            </div>

            <Switch
              label="Show dot grid"
              description="Subtle studio guides while editing"
              checked={Boolean(canvasSettings.showGrid)}
              onChange={(checked) => onUpdateCanvas({ showGrid: checked })}
            />
            <Switch
              label="Snap to grid & edges"
              description="Aligns elements automatically when dragging"
              checked={Boolean(canvasSettings.snapToGrid)}
              onChange={(checked) => onUpdateCanvas({ snapToGrid: checked })}
            />
          </div>
        ) : (
          <div className="space-y-5">
            {/* Header + quick actions */}
            <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
              <div className="min-w-0">
                <h2 className="truncate text-sm font-bold text-[var(--color-ink)]">
                  {element.metadata?.label || element.type}
                </h2>
                <p className="text-[11px] capitalize text-[var(--color-subtle)]">{element.type}</p>
              </div>
              <div className="flex items-center gap-0.5">
                <IconButton
                  label={element.locked ? 'Unlock element' : 'Lock element'}
                  size="sm"
                  active={element.locked}
                  onClick={() => onUpdateElement(element.id, { locked: !element.locked })}
                >
                  {element.locked ? (
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </IconButton>
                <IconButton
                  label={element.hidden ? 'Show element' : 'Hide element'}
                  size="sm"
                  onClick={() => onUpdateElement(element.id, { hidden: !element.hidden })}
                >
                  {element.hidden ? (
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </IconButton>
                <IconButton label="Duplicate element" size="sm" onClick={onDuplicate}>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                </IconButton>
                <IconButton label="Delete element" size="sm" onClick={onDelete}>
                  <Trash2 className="h-3.5 w-3.5 text-[var(--color-danger)]" aria-hidden="true" />
                </IconButton>
              </div>
            </div>

            {/* Position & Dimensions */}
            <div className="grid grid-cols-2 gap-2.5">
              <Input
                label="X"
                type="number"
                value={Math.round(element.x)}
                onChange={(e) => onUpdateElement(element.id, { x: Number(e.target.value) || 0 })}
              />
              <Input
                label="Y"
                type="number"
                value={Math.round(element.y)}
                onChange={(e) => onUpdateElement(element.id, { y: Number(e.target.value) || 0 })}
              />
              <Input
                label="Width"
                type="number"
                min={24}
                max={6000}
                value={Math.round(element.width)}
                onChange={(e) =>
                  onUpdateElement(element.id, { width: Math.max(24, Number(e.target.value) || 24) })
                }
              />
              <Input
                label="Height"
                type="number"
                min={24}
                max={6000}
                value={Math.round(element.height)}
                onChange={(e) =>
                  onUpdateElement(element.id, {
                    height: Math.max(24, Number(e.target.value) || 24),
                  })
                }
              />
            </div>

            {/* Rotation + Opacity */}
            <div className="space-y-3">
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <Input
                    label="Rotation (°)"
                    type="number"
                    min={-360}
                    max={360}
                    value={Math.round(element.rotation || 0)}
                    onChange={(e) =>
                      onUpdateElement(element.id, {
                        rotation: Math.max(-360, Math.min(360, Number(e.target.value) || 0)),
                      })
                    }
                  />
                </div>
                <IconButton
                  label="Reset rotation"
                  size="sm"
                  className="mb-1"
                  onClick={() => onUpdateElement(element.id, { rotation: 0 })}
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                </IconButton>
              </div>

              <div className="space-y-1">
                <label className="flex items-center justify-between text-xs font-medium text-[var(--color-ink-secondary)]">
                  <span>Opacity</span>
                  <span className="tabular-nums">{Math.round((element.opacity ?? 1) * 100)}%</span>
                </label>
                <input
                  type="range"
                  aria-label="Opacity"
                  min="0"
                  max="1"
                  step="0.05"
                  value={element.opacity ?? 1}
                  onChange={(e) => onUpdateElement(element.id, { opacity: Number(e.target.value) })}
                  className="w-full accent-[var(--color-accent)]"
                />
              </div>
            </div>

            {/* Image controls */}
            {element.type === 'image' && (
              <div className="space-y-3 border-t border-[var(--color-border)] pt-3">
                <Select
                  label="Image fit"
                  value={element.content?.fit || 'cover'}
                  onChange={(e) =>
                    onUpdateElement(element.id, { content: { fit: e.target.value } })
                  }
                  options={[
                    { value: 'cover', label: 'Cover (crop to fill)' },
                    { value: 'contain', label: 'Contain (fit inside)' },
                    { value: 'fill', label: 'Fill (stretch)' },
                  ]}
                />
                <Input
                  label="Alt text"
                  value={element.content?.alt || ''}
                  onChange={(e) =>
                    onUpdateElement(element.id, { content: { alt: e.target.value } })
                  }
                />
              </div>
            )}

            {/* Text controls */}
            {element.type === 'text' && (
              <div className="space-y-3 border-t border-[var(--color-border)] pt-3">
                <RichTextField
                  key={element.id}
                  label="Text"
                  value={element.content?.text || ''}
                  onChange={(html) => onUpdateElement(element.id, { content: { text: html } })}
                />
                {onOpenAiAssist && (
                  <div className="flex flex-wrap gap-1.5">
                    <AIAssistButton
                      label="Captions"
                      variant="secondary"
                      ariaLabel="Generate caption suggestions for selected text"
                      onClick={() =>
                        onOpenAiAssist({
                          feature: 'generateCaptions',
                          elementId: element.id,
                          context: {
                            goal:
                              stripHtmlToPlainText(element.content?.text || '') ||
                              'Vision board goal',
                          },
                        })
                      }
                    />
                    <AIAssistButton
                      label="Affirmation"
                      variant="ghost"
                      ariaLabel="Generate affirmation suggestions for selected text"
                      onClick={() =>
                        onOpenAiAssist({
                          feature: 'generateAffirmations',
                          elementId: element.id,
                          context: {
                            goal:
                              stripHtmlToPlainText(element.content?.text || '') ||
                              'Personal growth',
                          },
                        })
                      }
                    />
                  </div>
                )}
                <Select
                  label="Font family"
                  value={element.styles?.fontFamily || 'Poppins'}
                  onChange={(e) =>
                    onUpdateElement(element.id, { styles: { fontFamily: e.target.value } })
                  }
                  options={FONT_OPTIONS}
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <Input
                    label="Size (px)"
                    type="number"
                    min={8}
                    max={240}
                    value={element.styles?.fontSize || 24}
                    onChange={(e) =>
                      onUpdateElement(element.id, {
                        styles: { fontSize: Math.max(8, Number(e.target.value) || 16) },
                      })
                    }
                  />
                  <Select
                    label="Weight"
                    value={String(element.styles?.fontWeight || 600)}
                    onChange={(e) =>
                      onUpdateElement(element.id, {
                        styles: { fontWeight: Number(e.target.value) },
                      })
                    }
                    options={FONT_WEIGHT_OPTIONS.map((w) => ({
                      value: String(w.value),
                      label: w.label,
                    }))}
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="text-xs font-medium text-[var(--color-ink-secondary)]">
                    Alignment
                  </span>
                  <div className="grid grid-cols-3 gap-1 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-1">
                    {[
                      { value: 'left', icon: AlignLeft, label: 'Align left' },
                      { value: 'center', icon: AlignCenter, label: 'Align center' },
                      { value: 'right', icon: AlignRight, label: 'Align right' },
                    ].map((align) => {
                      const Icon = align.icon;
                      const active = (element.styles?.textAlign || 'left') === align.value;
                      return (
                        <button
                          key={align.value}
                          type="button"
                          aria-label={align.label}
                          onClick={() =>
                            onUpdateElement(element.id, { styles: { textAlign: align.value } })
                          }
                          className={cn(
                            'vc-focus-ring flex cursor-pointer items-center justify-center rounded py-1.5 transition',
                            active
                              ? 'bg-white text-[var(--color-accent)] shadow-xs'
                              : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                          )}
                        >
                          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <ColorSwatchRow
                  label="Text color"
                  value={element.styles?.color || '#1C1917'}
                  onChange={(color) => onUpdateElement(element.id, { styles: { color } })}
                />
              </div>
            )}

            {/* Sticker color */}
            {element.type === 'sticker' && (
              <div className="space-y-3 border-t border-[var(--color-border)] pt-3">
                <ColorSwatchRow
                  label="Sticker color"
                  value={element.styles?.color || '#9A5B32'}
                  onChange={(color) => onUpdateElement(element.id, { styles: { color } })}
                />
              </div>
            )}

            {/* Surface / Border / Radius */}
            {(element.type === 'shape' || element.type === 'text' || element.type === 'image') && (
              <div className="space-y-3 border-t border-[var(--color-border)] pt-3">
                {element.type !== 'image' && (
                  <ColorSwatchRow
                    label="Background"
                    value={element.styles?.backgroundColor || 'transparent'}
                    onChange={(backgroundColor) =>
                      onUpdateElement(element.id, { styles: { backgroundColor } })
                    }
                  />
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <Input
                    label="Radius (px)"
                    type="number"
                    min={0}
                    max={500}
                    value={element.styles?.borderRadius ?? 0}
                    onChange={(e) =>
                      onUpdateElement(element.id, {
                        styles: { borderRadius: Math.max(0, Number(e.target.value) || 0) },
                      })
                    }
                  />
                  <Input
                    label="Border (px)"
                    type="number"
                    min={0}
                    max={24}
                    value={element.styles?.borderWidth ?? 0}
                    onChange={(e) =>
                      onUpdateElement(element.id, {
                        styles: { borderWidth: Math.max(0, Number(e.target.value) || 0) },
                      })
                    }
                  />
                </div>

                {(element.styles?.borderWidth ?? 0) > 0 && (
                  <ColorSwatchRow
                    label="Border color"
                    value={element.styles?.borderColor || '#9A5B32'}
                    onChange={(borderColor) =>
                      onUpdateElement(element.id, { styles: { borderColor } })
                    }
                  />
                )}
              </div>
            )}

            {/* Layer order */}
            <div className="space-y-2 border-t border-[var(--color-border)] pt-3">
              <span className="text-xs font-medium text-[var(--color-ink-secondary)]">
                Layer order
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  leftIcon={<ArrowUpToLine className="h-3.5 w-3.5" />}
                  onClick={() => onMoveLayer(element.id, 'front')}
                >
                  To front
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  leftIcon={<ArrowDownToLine className="h-3.5 w-3.5" />}
                  onClick={() => onMoveLayer(element.id, 'back')}
                >
                  To back
                </Button>
              </div>
            </div>

            {/* Theme Association */}
            {themes.length > 0 && (
              <div className="space-y-2 border-t border-[var(--color-border)] pt-3">
                <Select
                  label="Linked goal / theme"
                  value={element.themeId || ''}
                  onChange={(e) => onUpdateElement(element.id, { themeId: e.target.value || null })}
                  options={[
                    { value: '', label: 'None' },
                    ...themes.map((t) => ({ value: t._id, label: t.name })),
                  ]}
                />
                {onOpenAiAssist && element.themeId && (
                  <AIAssistButton
                    label="Image prompt from goal"
                    variant="ghost"
                    className="w-full"
                    onClick={() => {
                      const linked = themes.find((t) => t._id === element.themeId);
                      if (!linked) return;
                      onOpenAiAssist({
                        feature: 'generateImagePrompt',
                        elementId: element.id,
                        context: {
                          goal: linked.name,
                          sceneDescription: linked.sceneDescription || linked.name,
                        },
                      });
                    }}
                  />
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {!inDrawer && onToggleCollapse && (
        <div className="mt-auto flex shrink-0 items-center justify-end border-t border-[var(--color-border)] px-3 py-2">
          <IconButton label="Collapse properties panel" size="sm" onClick={onToggleCollapse}>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </IconButton>
        </div>
      )}
    </aside>
  );
}

export default EditorPropertiesPanel;

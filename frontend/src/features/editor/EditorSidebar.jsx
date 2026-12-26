import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Compass,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  Lock,
  Palette,
  Shapes,
  Sparkles,
  SwatchBook,
  Trash2,
  Type,
  Unlock,
} from 'lucide-react';
import { Badge, Button, IconButton, Input, Select } from '@/components/ui';
import { cn } from '@/utils/cn';
import { EditorDesignPanel } from './EditorDesignPanel';
import { EditorTemplatesPanel } from './EditorTemplatesPanel';
import {
  BACKGROUND_SWATCHES,
  CANVAS_PRESETS,
  SHAPE_ITEMS,
  STICKER_ITEMS,
  TEXT_PRESETS,
} from './editorConstants';

const TOOL_TABS = [
  { id: 'media', label: 'Media', icon: ImageIcon },
  { id: 'templates', label: 'Templates', icon: LayoutTemplate },
  { id: 'design', label: 'Design', icon: SwatchBook },
  { id: 'text', label: 'Text', icon: Type },
  { id: 'shapes', label: 'Shapes', icon: Shapes },
  { id: 'stickers', label: 'Stickers', icon: Sparkles },
  { id: 'themes', label: 'Goals', icon: Compass },
  { id: 'background', label: 'Canvas', icon: Palette },
  { id: 'layers', label: 'Layers', icon: Layers },
];

export function EditorSidebar({
  activePanel,
  onSelectPanel,
  collapsed = false,
  onToggleCollapse,
  elements = [],
  selectedIds = [],
  themes = [],
  canvasSettings,
  onOpenMediaPicker,
  onOpenBgPicker,
  onAddText,
  onAddShape,
  onAddSticker,
  onUpdateCanvas,
  onSelectElement,
  onToggleLock,
  onToggleHidden,
  onMoveLayer,
  onDeleteElement,
  onLinkThemeToSelected,
  designSettings,
  onApplyPalette,
  onApplyTypography,
  onApplyLayout,
  onSelectTemplate,
  onOpenSaveAsTemplate,
  inDrawer = false,
}) {
  const [customWidth, setCustomWidth] = useState(String(canvasSettings.width));
  const [customHeight, setCustomHeight] = useState(String(canvasSettings.height));

  const orderedLayers = [...elements].sort((a, b) => (b.zIndex ?? 0) - (a.zIndex ?? 0));

  const applyCustomSize = () => {
    const w = Math.max(
      200,
      Math.min(6000, Number.parseInt(customWidth, 10) || canvasSettings.width)
    );
    const h = Math.max(
      200,
      Math.min(6000, Number.parseInt(customHeight, 10) || canvasSettings.height)
    );
    setCustomWidth(String(w));
    setCustomHeight(String(h));
    onUpdateCanvas({ width: w, height: h });
  };

  return (
    <aside
      aria-label="Editor tools"
      className={cn(
        'flex shrink-0 border-r border-[var(--color-border)] bg-[var(--color-surface)]',
        inDrawer ? 'h-full w-full' : collapsed ? 'w-[72px]' : 'w-[375px]'
      )}
    >
      {/* Icon Rail */}
      <nav
        aria-label="Tool categories"
        className="flex w-[72px] shrink-0 flex-col items-center gap-1 border-r border-[var(--color-border)] py-3"
      >
        {TOOL_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activePanel === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                onSelectPanel(tab.id);
                if (collapsed && !inDrawer) onToggleCollapse?.();
              }}
              aria-current={active ? 'true' : undefined}
              className={cn(
                'vc-focus-ring flex h-12 w-[60px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-[var(--radius-md)] px-1 text-[10px] font-medium transition',
                active
                  ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                  : 'text-[var(--color-muted)] hover:bg-[var(--color-canvas)] hover:text-[var(--color-ink)]'
              )}
            >
              <Icon className="h-4.5 w-4.5" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}

        {!inDrawer && onToggleCollapse && (
          <div className="mt-auto pt-2">
            <IconButton
              label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              size="sm"
              onClick={onToggleCollapse}
            >
              {collapsed ? (
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              )}
            </IconButton>
          </div>
        )}
      </nav>

      {/* Active Panel Content */}
      {(!collapsed || inDrawer) && (
        <div className="flex-1 overflow-y-auto p-4">
          {activePanel === 'media' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-sm font-bold text-[var(--color-ink)]">Media Library</h2>
                <p className="mt-0.5 text-xs text-[var(--color-muted)]">
                  Add images from your personal Cloudinary library without duplicating uploads.
                </p>
              </div>
              <Button
                type="button"
                variant="primary"
                size="sm"
                className="h-auto min-h-9 w-full whitespace-normal px-3 py-2 text-center text-[11px] leading-tight sm:text-xs"
                leftIcon={<ImageIcon className="h-3.5 w-3.5 shrink-0" />}
                onClick={onOpenMediaPicker}
              >
                Choose from Media Library
              </Button>
              <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3 text-[11px] leading-relaxed text-[var(--color-muted)]">
                Tip: After placing an image on the canvas, drag to reposition, use corner handles to
                resize, and hold <strong className="text-[var(--color-ink)]">Shift</strong> to keep
                aspect ratio.
              </div>
            </div>
          )}

          {activePanel === 'templates' && (
            <EditorTemplatesPanel
              onSelectTemplate={onSelectTemplate}
              onOpenSaveAsTemplate={onOpenSaveAsTemplate}
            />
          )}

          {activePanel === 'design' && (
            <EditorDesignPanel
              selectedCount={selectedIds.length}
              designSettings={designSettings}
              onApplyPalette={onApplyPalette}
              onApplyTypography={onApplyTypography}
              onApplyLayout={onApplyLayout}
            />
          )}

          {activePanel === 'text' && (
            <div className="space-y-3">
              <div>
                <h2 className="text-sm font-bold text-[var(--color-ink)]">Text elements</h2>
                <p className="mt-0.5 text-xs text-[var(--color-muted)]">
                  Insert text and double-click on the canvas to edit inline.
                </p>
              </div>
              <div className="space-y-2.5">
                {TEXT_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onAddText(preset)}
                    className="vc-focus-ring flex w-full cursor-pointer flex-col items-start rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3 text-left transition hover:border-[var(--color-accent)]"
                  >
                    <span className="text-[11px] font-semibold text-[var(--color-accent)]">
                      {preset.label}
                    </span>
                    <span
                      className="mt-1 line-clamp-1 text-[var(--color-ink)]"
                      style={{
                        fontSize:
                          preset.id === 'heading'
                            ? '20px'
                            : preset.id === 'subheading'
                              ? '15px'
                              : '13px',
                        fontWeight: preset.styles.fontWeight,
                      }}
                    >
                      {preset.sample}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {activePanel === 'shapes' && (
            <div className="space-y-3">
              <div>
                <h2 className="text-sm font-bold text-[var(--color-ink)]">Shapes</h2>
                <p className="mt-0.5 text-xs text-[var(--color-muted)]">
                  Add clean frames, cards, circles, and divider lines.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {SHAPE_ITEMS.map((shape) => (
                  <button
                    key={shape.kind}
                    type="button"
                    onClick={() => onAddShape(shape)}
                    className="vc-focus-ring flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-4 text-xs font-medium text-[var(--color-ink)] transition hover:border-[var(--color-accent)]"
                  >
                    <span
                      className={cn(
                        'block border-2 border-[var(--color-accent)] bg-[var(--color-accent-soft)]',
                        shape.kind === 'rectangle' && 'h-8 w-12',
                        shape.kind === 'rounded-rectangle' && 'h-8 w-12 rounded-lg',
                        shape.kind === 'circle' && 'h-9 w-9 rounded-full',
                        shape.kind === 'line' && 'h-1 w-12 rounded-full bg-[var(--color-accent)]'
                      )}
                      aria-hidden="true"
                    />
                    <span>{shape.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {activePanel === 'stickers' && (
            <div className="space-y-3">
              <div>
                <h2 className="text-sm font-bold text-[var(--color-ink)]">Stickers</h2>
                <p className="mt-0.5 text-xs text-[var(--color-muted)]">
                  Lightweight decorative accents you can color and rotate.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {STICKER_ITEMS.map((sticker) => {
                  const Icon = sticker.icon;
                  return (
                    <button
                      key={sticker.key}
                      type="button"
                      onClick={() => onAddSticker(sticker)}
                      className="vc-focus-ring flex cursor-pointer flex-col items-center justify-center gap-1 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-canvas)] py-3 text-[10px] font-medium text-[var(--color-muted)] transition hover:border-[var(--color-accent)] hover:text-[var(--color-ink)]"
                    >
                      <Icon
                        className="h-6 w-6"
                        style={{ color: sticker.defaultColor }}
                        aria-hidden="true"
                      />
                      <span>{sticker.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {activePanel === 'themes' && (
            <div className="space-y-3">
              <div>
                <h2 className="text-sm font-bold text-[var(--color-ink)]">Goals &amp; Themes</h2>
                <p className="mt-0.5 text-xs text-[var(--color-muted)]">
                  Link selected canvas elements to your Vision Discovery goals.
                </p>
              </div>
              {themes.length === 0 ? (
                <p className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3 text-xs text-[var(--color-muted)]">
                  No goals added to this board yet. Add goals from the Board Goals page first.
                </p>
              ) : (
                <ul className="space-y-2">
                  {themes.map((theme) => (
                    <li
                      key={theme._id}
                      className="space-y-2 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-bold text-[var(--color-ink)]">{theme.name}</p>
                        <Badge variant="neutral" size="sm">
                          {theme.category === 'Custom' ? theme.customCategoryName : theme.category}
                        </Badge>
                      </div>
                      {theme.sceneDescription && (
                        <p className="line-clamp-2 text-[11px] text-[var(--color-muted)]">
                          {theme.sceneDescription}
                        </p>
                      )}
                      {selectedIds.length === 1 && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          className="w-full"
                          onClick={() => onLinkThemeToSelected(theme._id)}
                        >
                          Link to selected element
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {activePanel === 'background' && (
            <div className="space-y-5">
              <div>
                <h2 className="text-sm font-bold text-[var(--color-ink)]">
                  Canvas &amp; Background
                </h2>
                <p className="mt-0.5 text-xs text-[var(--color-muted)]">
                  Changing dimensions preserves all existing elements.
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-[var(--color-ink-secondary)]">Presets</p>
                <div className="grid grid-cols-3 gap-2">
                  {CANVAS_PRESETS.map((preset) => {
                    const active =
                      canvasSettings.width === preset.width &&
                      canvasSettings.height === preset.height;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setCustomWidth(String(preset.width));
                          setCustomHeight(String(preset.height));
                          onUpdateCanvas({ width: preset.width, height: preset.height });
                        }}
                        className={cn(
                          'vc-focus-ring cursor-pointer rounded-[var(--radius-md)] border px-2 py-2 text-center text-[11px] font-medium transition',
                          active
                            ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                            : 'border-[var(--color-border)] bg-[var(--color-canvas)] text-[var(--color-muted)] hover:border-[var(--color-border-strong)]'
                        )}
                      >
                        <p>{preset.label}</p>
                        <p className="text-[10px] opacity-75">{preset.ratio}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Input
                  label="Width"
                  type="number"
                  min={200}
                  max={6000}
                  value={customWidth}
                  onChange={(e) => setCustomWidth(e.target.value)}
                  onBlur={applyCustomSize}
                />
                <Input
                  label="Height"
                  type="number"
                  min={200}
                  max={6000}
                  value={customHeight}
                  onChange={(e) => setCustomHeight(e.target.value)}
                  onBlur={applyCustomSize}
                />
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-[var(--color-ink-secondary)]">
                  Background color
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {BACKGROUND_SWATCHES.map((swatch) => {
                    const active =
                      canvasSettings.backgroundType !== 'image' &&
                      canvasSettings.backgroundColor?.toUpperCase() === swatch.value.toUpperCase();
                    return (
                      <button
                        key={swatch.id}
                        type="button"
                        aria-label={`Set background color ${swatch.label}`}
                        onClick={() =>
                          onUpdateCanvas({
                            backgroundType: 'color',
                            backgroundColor: swatch.value,
                            backgroundImageAssetId: null,
                            backgroundImageUrl: null,
                          })
                        }
                        className={cn(
                          'vc-focus-ring h-9 w-full cursor-pointer rounded-[var(--radius-md)] border transition',
                          active
                            ? 'border-[var(--color-accent)] ring-2 ring-[var(--color-accent)]/30'
                            : 'border-[var(--color-border-strong)]'
                        )}
                        style={{ backgroundColor: swatch.value }}
                      />
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2 border-t border-[var(--color-border)] pt-3">
                <p className="text-xs font-semibold text-[var(--color-ink-secondary)]">
                  Background image
                </p>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="w-full"
                  leftIcon={<ImageIcon className="h-3.5 w-3.5" />}
                  onClick={onOpenBgPicker}
                >
                  Choose background image
                </Button>
                {canvasSettings.backgroundType === 'image' && (
                  <div className="space-y-2 pt-1">
                    <label className="flex items-center justify-between text-[11px] text-[var(--color-muted)]">
                      <span>Opacity</span>
                      <span className="tabular-nums">
                        {Math.round((canvasSettings.backgroundOpacity ?? 1) * 100)}%
                      </span>
                    </label>
                    <input
                      type="range"
                      min="0.1"
                      max="1"
                      step="0.05"
                      value={canvasSettings.backgroundOpacity ?? 1}
                      onChange={(e) =>
                        onUpdateCanvas({ backgroundOpacity: Number(e.target.value) })
                      }
                      className="w-full accent-[var(--color-accent)]"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="w-full"
                      onClick={() =>
                        onUpdateCanvas({
                          backgroundType: 'color',
                          backgroundImageAssetId: null,
                          backgroundImageUrl: null,
                        })
                      }
                    >
                      Remove background image
                    </Button>
                  </div>
                )}
              </div>

              <Select
                label="Grid size (px)"
                value={String(canvasSettings.gridSize || 20)}
                onChange={(e) => onUpdateCanvas({ gridSize: Number(e.target.value) })}
                options={[
                  { value: '10', label: '10 px' },
                  { value: '20', label: '20 px' },
                  { value: '40', label: '40 px' },
                ]}
              />
            </div>
          )}

          {activePanel === 'layers' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[var(--color-ink)]">
                  Layers ({orderedLayers.length})
                </h2>
              </div>
              {orderedLayers.length === 0 ? (
                <p className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3 text-xs text-[var(--color-muted)]">
                  Add images, text, shapes, or stickers to manage stacking order here.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {orderedLayers.map((el) => {
                    const selected = selectedIds.includes(el.id);
                    const label =
                      el.metadata?.label ||
                      (el.type === 'text' ? (el.content?.text || 'Text').slice(0, 20) : el.type);
                    return (
                      <li
                        key={el.id}
                        className={cn(
                          'flex flex-col gap-1.5 rounded-[var(--radius-md)] border px-2.5 py-2 text-xs transition',
                          selected
                            ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]/60'
                            : 'border-[var(--color-border)] bg-[var(--color-canvas)]'
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectElement(el.id)}
                          className="min-w-0 cursor-pointer truncate text-left font-semibold text-[var(--color-ink)]"
                        >
                          {label}
                        </button>
                        <div className="flex items-center justify-end gap-0.5">
                          <IconButton
                            label={`Bring ${label} forward`}
                            size="sm"
                            onClick={() => onMoveLayer(el.id, 'forward')}
                          >
                            <ArrowUp className="h-3 w-3" aria-hidden="true" />
                          </IconButton>
                          <IconButton
                            label={`Send ${label} backward`}
                            size="sm"
                            onClick={() => onMoveLayer(el.id, 'backward')}
                          >
                            <ArrowDown className="h-3 w-3" aria-hidden="true" />
                          </IconButton>
                          <IconButton
                            label={el.hidden ? `Show ${label}` : `Hide ${label}`}
                            size="sm"
                            onClick={() => onToggleHidden(el)}
                          >
                            {el.hidden ? (
                              <EyeOff className="h-3 w-3" aria-hidden="true" />
                            ) : (
                              <Eye className="h-3 w-3" aria-hidden="true" />
                            )}
                          </IconButton>
                          <IconButton
                            label={el.locked ? `Unlock ${label}` : `Lock ${label}`}
                            size="sm"
                            onClick={() => onToggleLock(el)}
                          >
                            {el.locked ? (
                              <Lock className="h-3 w-3" aria-hidden="true" />
                            ) : (
                              <Unlock className="h-3 w-3" aria-hidden="true" />
                            )}
                          </IconButton>
                          <IconButton
                            label={`Delete ${label}`}
                            size="sm"
                            onClick={() => onDeleteElement(el.id)}
                          >
                            <Trash2
                              className="h-3 w-3 text-[var(--color-danger)]"
                              aria-hidden="true"
                            />
                          </IconButton>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </aside>
  );
}

export default EditorSidebar;

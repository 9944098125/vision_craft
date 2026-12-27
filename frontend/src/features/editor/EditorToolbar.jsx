import {
  ArrowLeft,
  Clock,
  Download,
  Eye,
  EyeOff,
  Grid2x2,
  Keyboard,
  LayoutTemplate,
  Magnet,
  Maximize2,
  MessageSquareText,
  MoreHorizontal,
  PanelLeft,
  Redo2,
  Save,
  Scaling,
  SlidersHorizontal,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Button, Dropdown, IconButton, Tooltip } from '@/components/ui';
import { SaveStatusIndicator } from './SaveStatusIndicator';

export function EditorToolbar({
  boardTitle,
  saveStatus = 'saved',
  lastSavedAt,
  saving,
  canUndo,
  canRedo,
  zoom,
  showGrid,
  snapToGrid,
  previewMode,
  onBack,
  onUndo,
  onRedo,
  onZoomIn,
  onZoomOut,
  onFitScreen,
  onToggleGrid,
  onToggleSnap,
  onTogglePreview,
  onSave,
  onRetrySave,
  onOpenConflict,
  onOpenHistory,
  onOpenExport,
  onOpenResizer,
  onOpenCaptions,
  onOpenWebsite,
  onOpenShortcuts,
  onToggleLeftDrawer,
  onToggleRightDrawer,
  onResetZoom,
}) {
  const moreItems = [
    {
      id: 'history',
      label: 'Revision history',
      icon: <Clock className="h-4 w-4" />,
      onClick: onOpenHistory,
    },
    {
      id: 'export',
      label: 'Export board',
      icon: <Download className="h-4 w-4" />,
      onClick: onOpenExport,
    },
    {
      id: 'resize-social',
      label: 'Resize for Social Media',
      icon: <Scaling className="h-4 w-4" />,
      onClick: onOpenResizer,
    },
    {
      id: 'generate-caption',
      label: 'Generate Caption',
      icon: <MessageSquareText className="h-4 w-4" />,
      onClick: onOpenCaptions,
    },
    {
      id: 'convert-website',
      label: 'Convert to Website',
      icon: <LayoutTemplate className="h-4 w-4" />,
      onClick: onOpenWebsite,
    },
    { divider: true },
    {
      id: 'fit',
      label: 'Fit to screen',
      icon: <Maximize2 className="h-4 w-4" />,
      onClick: onFitScreen,
    },
    {
      id: 'reset-zoom',
      label: 'Reset zoom (100%)',
      icon: <ZoomIn className="h-4 w-4" />,
      onClick: onResetZoom,
    },
    {
      id: 'grid',
      label: showGrid ? 'Hide dot grid' : 'Show dot grid',
      icon: <Grid2x2 className="h-4 w-4" />,
      onClick: onToggleGrid,
    },
    {
      id: 'snap',
      label: snapToGrid ? 'Disable snapping' : 'Enable snapping',
      icon: <Magnet className="h-4 w-4" />,
      onClick: onToggleSnap,
    },
    { divider: true },
    {
      id: 'shortcuts',
      label: 'Keyboard shortcuts (?)',
      icon: <Keyboard className="h-4 w-4" />,
      onClick: onOpenShortcuts,
    },
  ];

  return (
    <header className="z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 sm:px-4">
      {/* Left: Back + Title + Status */}
      <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2.5">
        <Tooltip content="Back to board" placement="bottom">
          <IconButton label="Back to board" size="sm" onClick={onBack}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </IconButton>
        </Tooltip>

        <span className="hidden max-w-[140px] truncate text-sm font-semibold text-[var(--color-ink)] sm:inline sm:max-w-[200px] lg:max-w-xs">
          {boardTitle || 'Vision Board'}
        </span>

        <SaveStatusIndicator
          status={saveStatus}
          lastSavedAt={lastSavedAt}
          onRetry={onRetrySave}
          onResolveConflict={onOpenConflict}
        />
      </div>

      {/* Center: Undo / Redo / Zoom / Grid / Snap */}
      {!previewMode && (
        <div className="hidden items-center gap-1 lg:flex">
          <Tooltip content="Undo (Cmd/Ctrl+Z)" placement="bottom">
            <IconButton label="Undo" size="sm" disabled={!canUndo} onClick={onUndo}>
              <Undo2 className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          </Tooltip>
          <Tooltip content="Redo (Cmd/Ctrl+Shift+Z)" placement="bottom">
            <IconButton label="Redo" size="sm" disabled={!canRedo} onClick={onRedo}>
              <Redo2 className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          </Tooltip>

          <span className="mx-1 h-5 w-px bg-[var(--color-border)]" aria-hidden="true" />

          <Tooltip content="Zoom out" placement="bottom">
            <IconButton label="Zoom out" size="sm" onClick={onZoomOut}>
              <ZoomOut className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          </Tooltip>
          <button
            type="button"
            onClick={onResetZoom}
            title="Reset zoom to 100%"
            className="vc-focus-ring min-w-[46px] cursor-pointer rounded px-1 py-1 text-center text-xs font-medium text-[var(--color-muted)] tabular-nums hover:bg-[var(--color-canvas)]"
          >
            {Math.round(zoom * 100)}%
          </button>
          <Tooltip content="Zoom in" placement="bottom">
            <IconButton label="Zoom in" size="sm" onClick={onZoomIn}>
              <ZoomIn className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          </Tooltip>
          <Tooltip content="Fit to screen" placement="bottom">
            <IconButton label="Fit to screen" size="sm" onClick={onFitScreen}>
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          </Tooltip>

          <span className="mx-1 h-5 w-px bg-[var(--color-border)]" aria-hidden="true" />

          <Tooltip content={showGrid ? 'Hide grid' : 'Show grid'} placement="bottom">
            <IconButton label="Toggle grid" size="sm" active={showGrid} onClick={onToggleGrid}>
              <Grid2x2 className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          </Tooltip>
          <Tooltip content={snapToGrid ? 'Snapping on' : 'Snapping off'} placement="bottom">
            <IconButton
              label="Toggle snapping"
              size="sm"
              active={snapToGrid}
              onClick={onToggleSnap}
            >
              <Magnet className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          </Tooltip>
        </div>
      )}

      {/* Right: Mobile drawer toggles + Preview + Save + More */}
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        {!previewMode && (
          <>
            <IconButton
              label="Open tools panel"
              size="sm"
              className="lg:hidden"
              onClick={onToggleLeftDrawer}
            >
              <PanelLeft className="h-4 w-4" aria-hidden="true" />
            </IconButton>
            <IconButton
              label="Open properties panel"
              size="sm"
              className="xl:hidden"
              onClick={onToggleRightDrawer}
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          </>
        )}

        {!previewMode && (
          <Tooltip content="Revision history" placement="bottom">
            <IconButton
              label="Revision history"
              size="sm"
              className="hidden sm:inline-flex"
              onClick={onOpenHistory}
            >
              <Clock className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          </Tooltip>
        )}

        {!previewMode && (
          <Tooltip content="Generate Caption" placement="bottom">
            <IconButton
              label="Generate Caption"
              size="sm"
              className="hidden md:inline-flex"
              onClick={onOpenCaptions}
            >
              <MessageSquareText className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          </Tooltip>
        )}

        {!previewMode && (
          <Tooltip content="Resize for Social Media" placement="bottom">
            <IconButton
              label="Resize for Social Media"
              size="sm"
              className="hidden sm:inline-flex"
              onClick={onOpenResizer}
            >
              <Scaling className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          </Tooltip>
        )}

        {!previewMode && (
          <Tooltip content="Export board" placement="bottom">
            <IconButton
              label="Export board"
              size="sm"
              className="hidden sm:inline-flex"
              onClick={onOpenExport}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          </Tooltip>
        )}

        <Button
          type="button"
          variant={previewMode ? 'accent' : 'secondary'}
          size="sm"
          aria-label={previewMode ? 'Exit Preview' : 'Preview'}
          leftIcon={
            previewMode ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />
          }
          onClick={onTogglePreview}
        >
          <span className="hidden sm:inline">{previewMode ? 'Exit Preview' : 'Preview'}</span>
        </Button>

        {!previewMode && (
          <Button
            type="button"
            variant="primary"
            size="sm"
            aria-label="Save"
            loading={saving}
            leftIcon={<Save className="h-3.5 w-3.5" />}
            onClick={onSave}
          >
            <span className="hidden sm:inline">Save</span>
          </Button>
        )}

        <Dropdown
          items={moreItems}
          trigger={
            <IconButton label="More editor actions" size="sm">
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          }
        />
      </div>
    </header>
  );
}

export default EditorToolbar;

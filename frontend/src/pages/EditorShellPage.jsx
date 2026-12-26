import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Compass,
  Download,
  Image,
  Keyboard,
  LayoutTemplate,
  MousePointer2,
  Palette,
  Redo2,
  Share2,
  SlidersHorizontal,
  Sparkles,
  StickyNote,
  Type,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  Badge,
  Button,
  Drawer,
  ErrorState,
  IconButton,
  Input,
  Modal,
  Select,
  Spinner,
  Switch,
  Tooltip,
} from '@/components/ui';
import { BoardArt } from '@/components/ui/BoardArt';
import { CANVAS_SWATCHES, FONT_PAIRINGS } from '@/constants/designTokens';
import { SAMPLE_BOARDS, SAMPLE_EDITOR_ELEMENTS } from '@/data/sampleData';
import { fetchBoardById, updateBoard } from '@/store/slices/boardsSlice';
import { useNotification } from '@/hooks/useNotification';
import { cn } from '@/utils/cn';

const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;

const TOOLS = [
  { id: 'select', label: 'Select', icon: MousePointer2 },
  { id: 'templates', label: 'Templates', icon: LayoutTemplate },
  { id: 'uploads', label: 'Images', icon: Image },
  { id: 'text', label: 'Text', icon: Type },
  { id: 'notes', label: 'Notes', icon: StickyNote },
  { id: 'ai', label: 'AI Studio', icon: Sparkles },
  { id: 'background', label: 'Canvas', icon: Palette },
];

const SHORTCUTS = [
  { keys: 'Cmd / Ctrl + Z', action: 'Undo last change' },
  { keys: 'Cmd / Ctrl + Shift + Z', action: 'Redo change' },
  { keys: 'Arrow keys', action: 'Nudge selected item (Shift for larger step)' },
  { keys: 'Cmd / Ctrl + D', action: 'Duplicate selected item' },
  { keys: 'Delete / Backspace', action: 'Remove selected item' },
  { keys: 'Escape', action: 'Deselect or close dialog' },
  { keys: '?', action: 'Toggle keyboard shortcuts' },
];

function ToolDrawerContent({ activeTool }) {
  if (activeTool === 'templates') {
    return (
      <div className="space-y-3">
        <p className="text-xs leading-relaxed text-[var(--color-muted)]">
          Starter layouts will swap directly onto the canvas once editor logic connects.
        </p>
        {['Editorial Year Map', 'Calm Rituals', 'Horizon Atlas'].map((name) => (
          <div
            key={name}
            className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3"
          >
            <p className="text-xs font-semibold text-[var(--color-ink)]">{name}</p>
            <p className="mt-0.5 text-[11px] text-[var(--color-subtle)]">Preview layout slot</p>
          </div>
        ))}
      </div>
    );
  }

  if (activeTool === 'ai') {
    return (
      <div className="space-y-3">
        <Badge variant="neutral" size="sm">
          AI Disabled · Optional
        </Badge>
        <p className="text-xs leading-relaxed text-[var(--color-muted)]">
          OpenRouter integration stays safely behind the backend API and is turned off until AI
          features are implemented in a later prompt.
        </p>
      </div>
    );
  }

  if (activeTool === 'background') {
    return (
      <p className="text-xs leading-relaxed text-[var(--color-muted)]">
        Use the right-hand Properties panel to preview canvas background swatches and typography
        pairings on the artboard.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-xs leading-relaxed text-[var(--color-muted)]">
        This panel is reserved for the interactive <span className="font-medium">{activeTool}</span>{' '}
        library. Full drag-and-drop editing arrives in a later phase.
      </p>
      <div className="grid grid-cols-2 gap-2.5">
        <div className="aspect-square rounded-[var(--radius-md)] border border-dashed border-[var(--color-border-strong)] bg-[var(--color-canvas)]" />
        <div className="aspect-square rounded-[var(--radius-md)] border border-dashed border-[var(--color-border-strong)] bg-[var(--color-canvas)]" />
      </div>
    </div>
  );
}

function PropertiesPanel({
  selectedElement,
  canvasBg,
  onCanvasBgChange,
  fontPairing,
  onFontPairingChange,
  showGrid,
  onShowGridChange,
  onElementChange,
  onClearSelection,
}) {
  if (selectedElement) {
    return (
      <div className="space-y-5 p-4">
        <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
          <div>
            <p className="text-xs font-semibold text-[var(--color-ink)]">{selectedElement.label}</p>
            <p className="text-[11px] text-[var(--color-subtle)] capitalize">
              {selectedElement.type} element
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={onClearSelection}>
            Canvas
          </Button>
        </div>

        {(selectedElement.type === 'text' || selectedElement.type === 'note') && (
          <Input
            label="Content"
            value={selectedElement.text}
            onChange={(e) => onElementChange(selectedElement.id, { text: e.target.value })}
          />
        )}

        {selectedElement.type === 'image' && (
          <Input
            label="Caption"
            value={selectedElement.caption || ''}
            onChange={(e) => onElementChange(selectedElement.id, { caption: e.target.value })}
          />
        )}

        <div className="grid grid-cols-2 gap-3">
          <Input
            label="X (px)"
            type="number"
            value={selectedElement.x}
            onChange={(e) =>
              onElementChange(selectedElement.id, { x: Number(e.target.value) || 0 })
            }
          />
          <Input
            label="Y (px)"
            type="number"
            value={selectedElement.y}
            onChange={(e) =>
              onElementChange(selectedElement.id, { y: Number(e.target.value) || 0 })
            }
          />
        </div>

        <Switch
          label="Lock position"
          description="Prevent accidental moves on the canvas"
          checked={selectedElement.locked}
          onChange={(checked) => onElementChange(selectedElement.id, { locked: checked })}
        />

        <div className="rounded-[var(--radius-md)] bg-[var(--color-canvas)] p-3 text-[11px] leading-relaxed text-[var(--color-muted)]">
          Editor shell preview: changes update locally for inspection only.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4">
      <div className="border-b border-[var(--color-border)] pb-3">
        <p className="text-xs font-semibold text-[var(--color-ink)]">Board Canvas</p>
        <p className="mt-0.5 text-[11px] text-[var(--color-subtle)]">
          Click any item on the board to inspect its properties
        </p>
      </div>

      <div>
        <p className="mb-2.5 text-xs font-medium text-[var(--color-ink-secondary)]">Background</p>
        <div className="grid grid-cols-4 gap-2">
          {CANVAS_SWATCHES.map((swatch) => {
            const active = canvasBg === swatch.value;
            return (
              <Tooltip key={swatch.id} content={swatch.label}>
                <button
                  type="button"
                  aria-label={`Set canvas background to ${swatch.label}`}
                  onClick={() => onCanvasBgChange(swatch.value)}
                  className={cn(
                    'vc-focus-ring h-9 w-full cursor-pointer rounded-[var(--radius-md)] border transition',
                    active
                      ? 'border-[var(--color-accent)] ring-2 ring-[var(--color-accent)]/30'
                      : 'border-[var(--color-border-strong)] hover:scale-[1.04]'
                  )}
                  style={{ backgroundColor: swatch.value }}
                />
              </Tooltip>
            );
          })}
        </div>
      </div>

      <Select
        label="Typography pairing"
        value={fontPairing}
        onChange={(e) => onFontPairingChange(e.target.value)}
        options={FONT_PAIRINGS.map((pair) => ({ value: pair.id, label: pair.label }))}
      />

      <Switch
        label="Show dot grid"
        description="Subtle studio background guides"
        checked={showGrid}
        onChange={onShowGridChange}
      />

      <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3 text-[11px] leading-relaxed text-[var(--color-muted)]">
        <span className="font-semibold text-[var(--color-ink)]">Canvas size:</span> 780 &times; 490
        px (16:10 preview). Full resize, drag-and-drop, autosave, and undo/redo arrive in future
        prompts.
      </div>
    </div>
  );
}

export function EditorShellPage() {
  const { boardId } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const isPersistedBoard = OBJECT_ID_PATTERN.test(boardId || '');
  const matchedBoard = SAMPLE_BOARDS.find((b) => b.id === boardId);

  const { currentBoard, loadingCurrent, currentError } = useSelector((state) => state.boards);

  const [title, setTitle] = useState(
    isPersistedBoard
      ? ''
      : matchedBoard?.title ||
          (boardId === 'new' ? 'Untitled Vision Board' : '2027 Year of Clarity')
  );
  const [activeTool, setActiveTool] = useState('select');
  const [elements, setElements] = useState(isPersistedBoard ? [] : SAMPLE_EDITOR_ELEMENTS);
  const [selectedId, setSelectedId] = useState(isPersistedBoard ? null : 'el-studio');
  const [canvasBg, setCanvasBg] = useState('#ffffff');
  const [fontPairing, setFontPairing] = useState('poppins');
  const [showGrid, setShowGrid] = useState(true);
  const [zoom, setZoom] = useState(100);

  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const [mobilePropsOpen, setMobilePropsOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const notification = useNotification();

  useEffect(() => {
    if (isPersistedBoard) {
      navigate(`/boards/${boardId}/editor`, { replace: true });
    }
  }, [isPersistedBoard, boardId, navigate]);

  useEffect(() => {
    if (!isPersistedBoard) return undefined;
    const promise = dispatch(fetchBoardById(boardId));
    return () => promise.abort();
  }, [dispatch, isPersistedBoard, boardId]);

  useEffect(() => {
    if (!isPersistedBoard || !currentBoard || currentBoard._id !== boardId) return;
    setTitle(currentBoard.title || 'Untitled Vision Board');
    if (currentBoard.canvasSettings?.backgroundColor) {
      setCanvasBg(currentBoard.canvasSettings.backgroundColor);
    }
    if (typeof currentBoard.canvasSettings?.showGrid === 'boolean') {
      setShowGrid(currentBoard.canvasSettings.showGrid);
    }
  }, [isPersistedBoard, currentBoard, boardId]);

  const handleTitleSave = async () => {
    if (!isPersistedBoard || !currentBoard) return;
    const trimmed = title.trim();
    if (!trimmed || trimmed === currentBoard.title) {
      setTitle(currentBoard.title);
      return;
    }
    const result = await dispatch(
      updateBoard({ boardId: currentBoard._id, payload: { title: trimmed } })
    );
    if (updateBoard.fulfilled.match(result)) {
      notification.success('Board title saved.', 'Saved');
    } else {
      setTitle(currentBoard.title);
      notification.error(result.payload?.message || 'Could not save board title.');
    }
  };

  const selectedElement = elements.find((el) => el.id === selectedId) || null;
  const activePairing = FONT_PAIRINGS.find((pair) => pair.id === fontPairing) || FONT_PAIRINGS[0];
  const isDarkCanvas = canvasBg === '#1c1917';

  useEffect(() => {
    const handleKeyDown = (event) => {
      const tag = event.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (event.key === 'Escape') {
        setSelectedId(null);
      } else if (event.key === '?') {
        setShortcutsOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  if (isPersistedBoard && loadingCurrent && currentBoard?._id !== boardId) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--color-canvas)]">
        <Spinner size="lg" tone="accent" label="Loading vision board" />
      </div>
    );
  }

  if (isPersistedBoard && currentError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--color-canvas)] p-6">
        <div className="w-full max-w-md">
          <ErrorState
            title="Could not open vision board"
            message={currentError}
            retryLabel="Back to My Vision Boards"
            onRetry={() => navigate('/boards')}
          />
        </div>
      </div>
    );
  }

  const handleElementChange = (id, patch) => {
    setElements((prev) => prev.map((el) => (el.id === id ? { ...el, ...patch } : el)));
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[var(--color-canvas)] text-[var(--color-ink)]">
      {/* Top Editor Toolbar */}
      <header className="z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface)] px-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <Tooltip content="Back to dashboard">
            <Link to="/dashboard">
              <IconButton label="Back to dashboard" size="sm">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </IconButton>
            </Link>
          </Tooltip>

          <input
            type="text"
            aria-label="Board title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={handleTitleSave}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.currentTarget.blur();
              }
            }}
            className="vc-focus-ring min-w-0 max-w-[180px] truncate rounded-[var(--radius-sm)] border border-transparent bg-transparent px-2 py-1 text-sm font-semibold text-[var(--color-ink)] transition hover:border-[var(--color-border)] focus:border-[var(--color-accent)] focus:bg-[var(--color-canvas)] sm:max-w-xs"
          />

          <Badge
            variant={isPersistedBoard ? 'success' : 'neutral'}
            size="sm"
            className="hidden md:inline-flex"
          >
            {isPersistedBoard ? `Saved · ${currentBoard?.targetYear || 2027}` : 'Shell preview'}
          </Badge>
        </div>

        {/* Center Undo/Redo + Zoom */}
        <div className="hidden items-center gap-1 lg:flex">
          <Tooltip content="Undo (available in editor phase)">
            <IconButton label="Undo" size="sm" disabled>
              <Undo2 className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          </Tooltip>
          <Tooltip content="Redo (available in editor phase)">
            <IconButton label="Redo" size="sm" disabled>
              <Redo2 className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          </Tooltip>

          <span className="mx-1.5 h-5 w-px bg-[var(--color-border)]" aria-hidden="true" />

          <IconButton
            label="Zoom out"
            size="sm"
            onClick={() => setZoom((z) => Math.max(60, z - 10))}
          >
            <ZoomOut className="h-4 w-4" aria-hidden="true" />
          </IconButton>
          <span className="min-w-[44px] text-center text-xs font-medium text-[var(--color-muted)] tabular-nums">
            {zoom}%
          </span>
          <IconButton
            label="Zoom in"
            size="sm"
            onClick={() => setZoom((z) => Math.min(130, z + 10))}
          >
            <ZoomIn className="h-4 w-4" aria-hidden="true" />
          </IconButton>
        </div>

        {/* Right actions */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <Tooltip content="Keyboard shortcuts (?)">
            <IconButton
              label="Keyboard shortcuts"
              size="sm"
              className="hidden sm:inline-flex"
              onClick={() => setShortcutsOpen(true)}
            >
              <Keyboard className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          </Tooltip>

          {isPersistedBoard && (
            <Link to={`/boards/${boardId}`}>
              <Button variant="ghost" size="sm" leftIcon={<Compass className="h-3.5 w-3.5" />}>
                <span className="hidden sm:inline">Goals</span>
              </Button>
            </Link>
          )}

          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Share2 className="h-3.5 w-3.5" />}
            onClick={() =>
              notification.info(
                'Private and public sharing controls will be connected in a later phase.',
                'Editor shell preview'
              )
            }
          >
            <span className="hidden sm:inline">Share</span>
          </Button>
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Download className="h-3.5 w-3.5" />}
            onClick={() =>
              notification.info(
                'PNG, JPG, and standalone HTML exports will be wired in the export phase.',
                'Editor shell preview'
              )
            }
          >
            <span className="hidden sm:inline">Export</span>
          </Button>
        </div>
      </header>

      {/* Main 3-Column Studio Body */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Tool Rail (desktop) */}
        <aside
          aria-label="Editor tools"
          className="hidden shrink-0 border-r border-[var(--color-border)] bg-[var(--color-surface)] md:flex"
        >
          <div className="flex w-[68px] flex-col items-center gap-1.5 py-3">
            {TOOLS.map((tool) => {
              const Icon = tool.icon;
              const isActive = activeTool === tool.id;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => setActiveTool(tool.id)}
                  className={cn(
                    'vc-focus-ring flex w-14 cursor-pointer flex-col items-center gap-1 rounded-[var(--radius-md)] py-2 text-[10px] font-medium transition-colors',
                    isActive
                      ? 'bg-[var(--color-primary-soft)] text-[var(--color-ink)]'
                      : 'text-[var(--color-muted)] hover:bg-[var(--color-canvas-subtle)] hover:text-[var(--color-ink)]'
                  )}
                >
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                  <span>{tool.label}</span>
                </button>
              );
            })}
          </div>

          {activeTool !== 'select' && (
            <div className="w-56 overflow-y-auto border-l border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-4">
              <p className="mb-3 text-xs font-semibold capitalize text-[var(--color-ink)]">
                {activeTool}
              </p>
              <ToolDrawerContent activeTool={activeTool} />
            </div>
          )}
        </aside>

        {/* Center Canvas Area */}
        <main
          onClick={() => setSelectedId(null)}
          className={cn(
            'relative flex min-w-0 flex-1 flex-col overflow-auto p-4 sm:p-8',
            showGrid ? 'vc-dot-grid' : 'bg-[var(--color-canvas-subtle)]'
          )}
        >
          <div className="m-auto py-4">
            <motion.div
              style={{
                width: 780,
                height: 490,
                backgroundColor: canvasBg,
                transform: `scale(${zoom / 100})`,
                transformOrigin: 'center center',
              }}
              transition={{ duration: 0.16 }}
              onClick={(e) => e.stopPropagation()}
              className="relative rounded-[var(--radius-xl)] shadow-[var(--shadow-canvas)] transition-colors duration-200"
            >
              {elements.map((el) => {
                const isSelected = el.id === selectedId;
                return (
                  <button
                    key={el.id}
                    type="button"
                    onClick={() => setSelectedId(el.id)}
                    style={{
                      left: el.x,
                      top: el.y,
                      transform: `rotate(${el.rotation || 0}deg)`,
                      width: el.width,
                      height: el.height,
                    }}
                    className={cn(
                      'vc-focus-ring absolute cursor-pointer text-left transition-shadow',
                      isSelected &&
                        'ring-2 ring-[var(--color-accent)] ring-offset-2 ring-offset-transparent'
                    )}
                  >
                    {el.type === 'text' && (
                      <p
                        className="font-extrabold leading-none whitespace-nowrap"
                        style={{
                          fontFamily: activePairing.display,
                          fontSize: el.size,
                          color: isDarkCanvas ? '#f7f5f0' : el.color,
                        }}
                      >
                        {el.text}
                      </p>
                    )}

                    {el.type === 'image' && (
                      <div
                        className="h-full w-full overflow-hidden border border-black/6 shadow-[var(--shadow-sm)]"
                        style={{ borderRadius: el.radius }}
                      >
                        <BoardArt scene={el.scene} className="h-full w-full">
                          {el.caption && (
                            <span className="absolute bottom-2 left-2 rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-medium text-[var(--color-ink)] backdrop-blur-xs">
                              {el.caption}
                            </span>
                          )}
                        </BoardArt>
                      </div>
                    )}

                    {el.type === 'note' && (
                      <div
                        className="max-w-[230px] rounded-[var(--radius-lg)] border border-[var(--color-border)] p-4 shadow-[var(--shadow-sm)]"
                        style={{ backgroundColor: el.bg }}
                      >
                        <p
                          className="text-sm leading-snug font-medium"
                          style={{ fontFamily: activePairing.body, color: el.color }}
                        >
                          {el.text}
                        </p>
                      </div>
                    )}
                  </button>
                );
              })}
            </motion.div>
          </div>

          <p className="mt-2 text-center text-[11px] text-[var(--color-subtle)]">
            Editor layout shell preview &middot; Click any element to inspect properties &middot;
            Drag-and-drop connects in a later phase
          </p>
        </main>

        {/* Right Properties Panel (desktop xl/lg) */}
        <aside
          aria-label="Properties inspector"
          className="hidden w-72 shrink-0 overflow-y-auto border-l border-[var(--color-border)] bg-[var(--color-surface)] lg:block"
        >
          <PropertiesPanel
            selectedElement={selectedElement}
            canvasBg={canvasBg}
            onCanvasBgChange={setCanvasBg}
            fontPairing={fontPairing}
            onFontPairingChange={setFontPairing}
            showGrid={showGrid}
            onShowGridChange={setShowGrid}
            onElementChange={handleElementChange}
            onClearSelection={() => setSelectedId(null)}
          />
        </aside>
      </div>

      {/* Mobile / Tablet Bottom Dock */}
      <nav
        aria-label="Mobile editor controls"
        className="flex h-14 shrink-0 items-center justify-around border-t border-[var(--color-border)] bg-[var(--color-surface)] px-4 lg:hidden"
      >
        <Button
          variant="ghost"
          size="md"
          className="md:hidden"
          leftIcon={<LayoutTemplate className="h-4 w-4" />}
          onClick={() => setMobileToolsOpen(true)}
        >
          Tools
        </Button>
        <Button
          variant="ghost"
          size="md"
          leftIcon={<SlidersHorizontal className="h-4 w-4" />}
          onClick={() => setMobilePropsOpen(true)}
        >
          Properties
        </Button>
        <Button
          variant="ghost"
          size="md"
          leftIcon={<Keyboard className="h-4 w-4" />}
          onClick={() => setShortcutsOpen(true)}
        >
          Shortcuts
        </Button>
      </nav>

      {/* Mobile Tools Drawer */}
      <Drawer
        open={mobileToolsOpen}
        onClose={() => setMobileToolsOpen(false)}
        side="bottom"
        title="Editor Tools"
      >
        <div className="space-y-4 p-4">
          <div className="grid grid-cols-4 gap-2">
            {TOOLS.map((tool) => {
              const Icon = tool.icon;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => setActiveTool(tool.id)}
                  className={cn(
                    'vc-focus-ring flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-[var(--radius-md)] border text-[11px] font-medium',
                    activeTool === tool.id
                      ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                      : 'border-[var(--color-border)] bg-[var(--color-canvas)] text-[var(--color-muted)]'
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {tool.label}
                </button>
              );
            })}
          </div>
          <ToolDrawerContent activeTool={activeTool} />
        </div>
      </Drawer>

      {/* Mobile Properties Drawer */}
      <Drawer
        open={mobilePropsOpen}
        onClose={() => setMobilePropsOpen(false)}
        side="bottom"
        title="Properties"
      >
        <PropertiesPanel
          selectedElement={selectedElement}
          canvasBg={canvasBg}
          onCanvasBgChange={setCanvasBg}
          fontPairing={fontPairing}
          onFontPairingChange={setFontPairing}
          showGrid={showGrid}
          onShowGridChange={setShowGrid}
          onElementChange={handleElementChange}
          onClearSelection={() => setSelectedId(null)}
        />
      </Drawer>

      {/* Keyboard Shortcuts Modal */}
      <Modal
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
        title="Keyboard shortcuts"
        description="Planned and active shortcuts for the VisionCraft studio editor."
        size="sm"
      >
        <ul className="divide-y divide-[var(--color-border)]">
          {SHORTCUTS.map((item) => (
            <li key={item.keys} className="flex items-center justify-between gap-4 py-2.5 text-xs">
              <span className="text-[var(--color-muted)]">{item.action}</span>
              <kbd className="rounded border border-[var(--color-border)] bg-[var(--color-canvas)] px-2 py-0.5 font-medium whitespace-nowrap text-[var(--color-ink)]">
                {item.keys}
              </kbd>
            </li>
          ))}
        </ul>
      </Modal>
    </div>
  );
}

export default EditorShellPage;

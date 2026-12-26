import { describe, expect, it, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import appReducer from '@/store/slices/appSlice';
import authReducer, { clearSession } from '@/store/slices/authSlice';
import boardsReducer from '@/store/slices/boardsSlice';
import editorReducer, {
  addElement,
  clearSelection,
  deleteElements,
  duplicateSelected,
  fetchEditorDocument,
  moveLayerToIndex,
  nudgeSelected,
  recordHistorySnapshot,
  redo,
  reorderLayer,
  saveEditorDocument,
  selectAllElements,
  selectElements,
  setPreviewMode,
  setZoom,
  toggleSelectElement,
  undo,
  updateCanvasSettings,
  updateElement,
  updateElementSilent,
} from '@/store/slices/editorSlice';
import mediaReducer from '@/store/slices/mediaSlice';
import notificationReducer from '@/store/slices/notificationSlice';
import themesReducer from '@/store/slices/themesSlice';
import { VisionEditor } from '@/features/editor/VisionEditor';
import { EditorLayersPanel } from '@/features/editor/EditorLayersPanel';
import { SHAPE_ITEMS, STICKER_ITEMS, TEXT_PRESETS } from '@/features/editor/editorConstants';
import {
  buildSavePayload,
  computeSnapAndGuides,
  createImageElementFromAsset,
  createShapeElement,
  createStickerElement,
  createTextElementFromPreset,
} from '@/features/editor/editorUtils';
import apiClient from '@/services/apiClient';

const BOARD_ID = '507f1f77bcf86cd799439011';
const THEME_ID = '507f1f77bcf86cd799439022';
const ASSET_ID = '507f1f77bcf86cd799439033';

const BASE_DOC = {
  board: {
    _id: BOARD_ID,
    title: '2027 Studio Vision',
    targetYear: 2027,
    visibility: 'private',
    status: 'active',
    lastEditedAt: new Date().toISOString(),
  },
  canvasSettings: {
    width: 1600,
    height: 1200,
    backgroundColor: '#F7F5F0',
    backgroundType: 'color',
    backgroundImageAssetId: null,
    backgroundImageUrl: null,
    backgroundOpacity: 1,
    showGrid: true,
    snapToGrid: true,
    gridSize: 20,
  },
  designSettings: {},
  elements: [],
  themes: [{ _id: THEME_ID, name: 'Creative Career', category: 'Career' }],
};

function makeStore() {
  return configureStore({
    reducer: {
      app: appReducer,
      auth: authReducer,
      boards: boardsReducer,
      editor: editorReducer,
      media: mediaReducer,
      notifications: notificationReducer,
      themes: themesReducer,
    },
    preloadedState: {
      auth: {
        user: { _id: 'u1', name: 'Alice', email: 'alice@yopmail.com', role: 'user' },
        accessToken: 'tok',
        isAuthenticated: true,
        initialized: true,
        loading: false,
        error: null,
        devVerificationToken: null,
      },
    },
  });
}

describe('editorUtils snapping & save serialization', () => {
  it('snaps to canvas center and emits vertical alignment guide', () => {
    const snap = computeSnapAndGuides({
      movingIds: ['m1'],
      targetX: 604, // element center = 604+200=804, near canvas center 800
      targetY: 100,
      width: 400,
      height: 200,
      canvas: { width: 1600, height: 1200 },
      elements: [],
      snapEnabled: true,
      gridSize: 20,
    });
    expect(snap.x).toBe(600);
    expect(snap.guides).toContainEqual({ orientation: 'vertical', position: 800 });

    const noSnap = computeSnapAndGuides({
      movingIds: ['m1'],
      targetX: 604,
      targetY: 103,
      width: 400,
      height: 200,
      canvas: { width: 1600, height: 1200 },
      elements: [],
      snapEnabled: false,
    });
    expect(noSnap.x).toBe(604);
    expect(noSnap.y).toBe(103);
    expect(noSnap.guides).toEqual([]);
  });

  it('strips untrusted image URLs and normalizes zIndex in buildSavePayload', () => {
    const img = createImageElementFromAsset(
      {
        _id: ASSET_ID,
        displayName: 'Studio',
        secureUrl: 'https://res.cloudinary.com/demo/image/upload/studio.png',
        dimensions: { width: 800, height: 600 },
      },
      BASE_DOC.canvasSettings,
      0
    );
    img.zIndex = 99;
    const txt = createTextElementFromPreset(TEXT_PRESETS[0], BASE_DOC.canvasSettings, 1);
    txt.zIndex = 2;

    const payload = buildSavePayload(BASE_DOC.canvasSettings, {}, [img, txt]);
    expect(payload.elements.map((e) => e.zIndex)).toEqual([0, 1]);
    expect(payload.elements.find((e) => e.type === 'image').content.url).toBe('');
    expect(payload.elements.find((e) => e.type === 'image').assetId).toBe(ASSET_ID);
  });
});

describe('editorSlice Redux & Undo/Redo history', () => {
  it('supports CRUD, multi-selection, layers, lock/hide, grouped drag snapshot, undo/redo, and logout reset', () => {
    const store = makeStore();
    store.dispatch({ type: fetchEditorDocument.fulfilled.type, payload: BASE_DOC });

    const heading = createTextElementFromPreset(TEXT_PRESETS[0], BASE_DOC.canvasSettings, 0);
    const shape = createShapeElement(SHAPE_ITEMS[0], BASE_DOC.canvasSettings, 1);
    const sticker = createStickerElement(STICKER_ITEMS[0], BASE_DOC.canvasSettings, 2);

    store.dispatch(addElement(heading));
    store.dispatch(addElement(shape));
    store.dispatch(addElement(sticker));
    expect(store.getState().editor.elements).toHaveLength(3);
    expect(store.getState().editor.isDirty).toBe(true);

    // Multi-select & selectAll
    store.dispatch(selectElements([heading.id]));
    store.dispatch(toggleSelectElement(shape.id));
    expect(store.getState().editor.selectedIds).toEqual([heading.id, shape.id]);
    store.dispatch(selectAllElements());
    expect(store.getState().editor.selectedIds).toHaveLength(3);

    // Layer order: send sticker to back
    store.dispatch(reorderLayer({ id: sticker.id, direction: 'back' }));
    expect(store.getState().editor.elements[0].id).toBe(sticker.id);

    // Grouped drag history snapshot
    const startX = heading.x;
    store.dispatch(recordHistorySnapshot());
    store.dispatch(updateElementSilent({ id: heading.id, patch: { x: startX + 10 } }));
    store.dispatch(updateElementSilent({ id: heading.id, patch: { x: startX + 40 } }));
    expect(store.getState().editor.elements.find((e) => e.id === heading.id).x).toBe(startX + 40);
    store.dispatch(undo());
    expect(store.getState().editor.elements.find((e) => e.id === heading.id).x).toBe(startX);
    store.dispatch(redo());
    expect(store.getState().editor.elements.find((e) => e.id === heading.id).x).toBe(startX + 40);

    // Lock prevents nudge
    store.dispatch(selectElements([heading.id]));
    store.dispatch(updateElement({ id: heading.id, patch: { locked: true } }));
    store.dispatch(nudgeSelected({ dx: 20, dy: 0 }));
    expect(store.getState().editor.elements.find((e) => e.id === heading.id).x).toBe(startX + 40);

    // Unlock, hide, duplicate, delete
    store.dispatch(updateElement({ id: heading.id, patch: { locked: false, hidden: true } }));
    store.dispatch(duplicateSelected());
    expect(store.getState().editor.elements).toHaveLength(4);
    store.dispatch(deleteElements([heading.id]));
    expect(store.getState().editor.elements).toHaveLength(3);

    // Preview clears selection
    store.dispatch(setPreviewMode(true));
    expect(store.getState().editor.selectedIds).toEqual([]);
    store.dispatch(setPreviewMode(false));

    // New edit after undo clears redo stack
    store.dispatch(undo());
    expect(store.getState().editor.future.length).toBeGreaterThan(0);
    store.dispatch(updateCanvasSettings({ backgroundColor: '#EFE6DC' }));
    expect(store.getState().editor.future).toHaveLength(0);

    // Zoom clamping
    store.dispatch(setZoom(5));
    expect(store.getState().editor.zoom).toBe(2.5);
    store.dispatch(clearSelection());

    // Save failure preserves local dirty state
    store.dispatch({
      type: saveEditorDocument.rejected.type,
      payload: { message: 'Network error' },
    });
    expect(store.getState().editor.saveError).toBe('Network error');
    expect(store.getState().editor.isDirty).toBe(true);
    expect(store.getState().editor.elements).toHaveLength(4);

    // Logout clears state
    store.dispatch(clearSession());
    expect(store.getState().editor.board).toBeNull();
    expect(store.getState().editor.elements).toHaveLength(0);
  });

  it('caps undo history at 50 entries and handles 50+ elements smoothly', () => {
    const store = makeStore();
    store.dispatch({ type: fetchEditorDocument.fulfilled.type, payload: BASE_DOC });
    for (let i = 0; i < 60; i++) {
      store.dispatch(addElement(createShapeElement(SHAPE_ITEMS[0], BASE_DOC.canvasSettings, i)));
    }
    expect(store.getState().editor.elements).toHaveLength(60);
    expect(store.getState().editor.past.length).toBe(50);
  });
});

describe('VisionEditor UI integration', () => {
  it('loads board, adds elements, supports keyboard shortcuts, preview mode, explicit save, and unsaved warning', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: { success: true, data: BASE_DOC } });
    const putSpy = vi.spyOn(apiClient, 'put').mockResolvedValue({
      data: { success: true, data: { ...BASE_DOC, elements: [] } },
    });

    const store = makeStore();
    render(
      <Provider store={store}>
        <MemoryRouter>
          <VisionEditor boardId={BOARD_ID} />
        </MemoryRouter>
      </Provider>
    );

    expect(await screen.findByText('2027 Studio Vision')).toBeInTheDocument();
    expect(screen.getByText('All changes saved')).toBeInTheDocument();

    // Switch to Text tool panel and insert heading
    fireEvent.click(screen.getByRole('button', { name: /^text$/i }));
    fireEvent.click(screen.getByRole('button', { name: /add heading/i }));
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
    expect(store.getState().editor.elements).toHaveLength(1);

    // Undo shortcut works outside inputs
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
    expect(store.getState().editor.elements).toHaveLength(0);
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true, shiftKey: true });
    expect(store.getState().editor.elements).toHaveLength(1);

    // Back button opens unsaved confirmation dialog instead of navigating blindly
    fireEvent.click(screen.getByRole('button', { name: /back to board/i }));
    expect(await screen.findByText(/leave with unsaved changes/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));

    // Toggle preview mode and exit
    fireEvent.click(screen.getByRole('button', { name: /preview/i }));
    expect(screen.getByRole('button', { name: /exit preview/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /exit preview/i }));

    // Explicit Save
    fireEvent.click(screen.getByRole('button', { name: /^save$/i }));
    await waitFor(() => {
      expect(putSpy).toHaveBeenCalledTimes(1);
    });
    vi.restoreAllMocks();
  });

  it('uses widened sidebars, responsive media button, and Figma-style canvas zoom & pan controls', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: { success: true, data: BASE_DOC } });
    const store = makeStore();

    render(
      <Provider store={store}>
        <MemoryRouter>
          <VisionEditor boardId={BOARD_ID} />
        </MemoryRouter>
      </Provider>
    );

    expect(await screen.findByText('2027 Studio Vision')).toBeInTheDocument();

    // Widened sidebars (+25%) and non-clipping icon rail
    expect(screen.getByLabelText('Editor tools').className).toContain('w-[375px]');
    expect(screen.getByLabelText('Tool categories').className).toContain('w-[72px]');
    expect(screen.getByLabelText('Properties panel').className).toContain('w-[350px]');

    // Right sidebar collapse/expand toggle mirrors left sidebar
    fireEvent.click(screen.getByRole('button', { name: /collapse properties panel/i }));
    expect(screen.getByLabelText('Properties panel').className).toContain('w-[44px]');
    fireEvent.click(screen.getByRole('button', { name: /expand properties panel/i }));
    expect(screen.getByLabelText('Properties panel').className).toContain('w-[350px]');

    // Responsive Media Library button wraps safely
    const mediaBtn = screen.getByRole('button', { name: /choose from media library/i });
    expect(mediaBtn.className).toContain('whitespace-normal');
    expect(mediaBtn.className).toContain('text-[11px]');

    // Floating zoom pill inside canvas
    const startZoom = store.getState().editor.zoom;
    fireEvent.click(screen.getByRole('button', { name: /canvas zoom in/i }));
    expect(store.getState().editor.zoom).toBeGreaterThan(startZoom);
    fireEvent.click(screen.getByRole('button', { name: /canvas zoom out/i }));
    fireEvent.click(screen.getByRole('button', { name: /reset canvas zoom to 100%/i }));
    expect(store.getState().editor.zoom).toBe(1);
    expect(store.getState().editor.pan).toEqual({ x: 0, y: 0 });

    // Keyboard zoom shortcuts
    fireEvent.keyDown(window, { key: '=', ctrlKey: true });
    expect(store.getState().editor.zoom).toBeGreaterThan(1);
    fireEvent.keyDown(window, { key: '-', ctrlKey: true });
    expect(store.getState().editor.zoom).toBe(1);

    // Wheel pan & Ctrl+wheel zoom inside canvas viewport
    const viewport = document.querySelector('[data-canvas-surface="true"]');
    fireEvent.wheel(viewport, { deltaX: 40, deltaY: 30 });
    expect(store.getState().editor.pan).toEqual({ x: -40, y: -30 });

    fireEvent.wheel(viewport, { deltaY: -120, ctrlKey: true, clientX: 400, clientY: 300 });
    expect(store.getState().editor.zoom).toBeGreaterThan(1);

    fireEvent.keyDown(window, { key: '0', ctrlKey: true });
    expect(store.getState().editor.zoom).toBe(1);
    expect(store.getState().editor.pan).toEqual({ x: 0, y: 0 });

    vi.restoreAllMocks();
  });

  it('renders draggable layer handles and reorders via keyboard DnD in EditorLayersPanel', async () => {
    const onReorderLayerIndex = vi.fn();
    const { container } = render(
      <EditorLayersPanel
        elements={[
          { id: 'bottom', type: 'shape', zIndex: 0, metadata: { label: 'Bottom Shape' } },
          { id: 'top', type: 'text', zIndex: 1, metadata: { label: 'Top Heading' } },
        ]}
        selectedIds={['top']}
        onSelectElement={vi.fn()}
        onMoveLayer={vi.fn()}
        onReorderLayerIndex={onReorderLayerIndex}
        onToggleHidden={vi.fn()}
        onToggleLock={vi.fn()}
        onDeleteElement={vi.fn()}
      />
    );

    expect(screen.getByText('Drag to reorder')).toBeInTheDocument();
    const topHandle = screen.getByRole('button', { name: /drag to reorder top heading/i });
    const bottomHandle = screen.getByRole('button', { name: /drag to reorder bottom shape/i });
    expect(topHandle).toHaveAttribute('aria-roledescription', 'sortable');
    expect(bottomHandle).toHaveAttribute('aria-roledescription', 'sortable');

    // Provide non-zero layout rects in jsdom so @dnd-kit collision detection runs
    const listItems = container.querySelectorAll('li');
    vi.spyOn(listItems[0], 'getBoundingClientRect').mockReturnValue({
      top: 0,
      bottom: 60,
      left: 0,
      right: 260,
      width: 260,
      height: 60,
      x: 0,
      y: 0,
      toJSON: () => {},
    });
    vi.spyOn(listItems[1], 'getBoundingClientRect').mockReturnValue({
      top: 68,
      bottom: 128,
      left: 0,
      right: 260,
      width: 260,
      height: 60,
      x: 0,
      y: 68,
      toJSON: () => {},
    });

    // Verify @dnd-kit KeyboardSensor picks up, moves, and drops the sortable layer
    topHandle.focus();
    fireEvent.keyDown(topHandle, { code: 'Space', key: ' ' });
    expect(topHandle).toHaveAttribute('aria-pressed', 'true');

    // KeyboardSensor attaches its document keydown listener inside setTimeout(..., 0)
    await new Promise((resolve) => setTimeout(resolve, 0));

    fireEvent.keyDown(document, { code: 'ArrowDown', key: 'ArrowDown' });
    fireEvent.keyDown(document, { code: 'Space', key: ' ' });
    await waitFor(() => {
      expect(topHandle).not.toHaveAttribute('aria-pressed', 'true');
    });
    expect(onReorderLayerIndex).toHaveBeenCalledWith(1, 0);

    // Verify moveLayerToIndex swaps ascending zIndex order cleanly in Redux
    const store = makeStore();
    store.dispatch({
      type: fetchEditorDocument.fulfilled.type,
      payload: {
        ...BASE_DOC,
        elements: [
          { id: 'bottom', type: 'shape', x: 0, y: 0, width: 100, height: 100, zIndex: 0 },
          { id: 'top', type: 'text', x: 0, y: 0, width: 100, height: 100, zIndex: 1 },
        ],
      },
    });
    store.dispatch(moveLayerToIndex({ fromIndex: 1, toIndex: 0 }));
    expect(store.getState().editor.elements.map((e) => e.id)).toEqual(['top', 'bottom']);
    expect(store.getState().editor.elements.map((e) => e.zIndex)).toEqual([0, 1]);
    vi.restoreAllMocks();
  });
});

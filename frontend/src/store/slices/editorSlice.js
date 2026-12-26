import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import {
  getBoardRevisionDetailRequest,
  getEditorDocumentRequest,
  listBoardRevisionsRequest,
  restoreBoardRevisionRequest,
  saveEditorDocumentRequest,
} from '@/services/editorService';
import { MAX_HISTORY_ENTRIES } from '@/features/editor/editorConstants';
import {
  buildSavePayload,
  cloneSnapshot,
  generateElementId,
  normalizeZOrder,
} from '@/features/editor/editorUtils';
import { computeDocumentSignature } from '@/features/editor/autosaveCoordinator';
import { computeLayoutTransformation } from '@/features/templates/designPresets';
import { clearSession, logoutAllDevices, logoutUser } from './authSlice';

function serializeEditorError(error, fallback) {
  return {
    status: error?.status ?? null,
    code: error?.code || null,
    message: error?.message || fallback,
    errors: Array.isArray(error?.errors) ? error.errors : [],
  };
}

export const fetchEditorDocument = createAsyncThunk(
  'editor/fetchDocument',
  async (boardId, { rejectWithValue, signal }) => {
    try {
      const response = await getEditorDocumentRequest(boardId, signal);
      return response.data;
    } catch (error) {
      return rejectWithValue(serializeEditorError(error, 'Failed to load editor board.'));
    }
  }
);

export const saveEditorDocument = createAsyncThunk(
  'editor/saveDocument',
  async (options = {}, { getState, rejectWithValue }) => {
    const { editor } = getState();
    if (!editor.board?._id) {
      return rejectWithValue({ message: 'No active board to save.' });
    }
    const saveSource = options.saveSource || editor.pendingSaveSource || 'manual_save';
    const forceOverwrite = Boolean(options.forceOverwrite);
    const summary = options.summary || '';
    const submittedSignature = computeDocumentSignature(
      editor.canvasSettings,
      editor.designSettings,
      editor.elements
    );

    try {
      const payload = {
        ...buildSavePayload(editor.canvasSettings, editor.designSettings, editor.elements),
        expectedVersion: editor.serverVersion,
        saveSource,
        ...(summary ? { summary } : {}),
        ...(forceOverwrite ? { forceOverwrite: true } : {}),
      };
      const response = await saveEditorDocumentRequest(editor.board._id, payload);
      return {
        data: response.data,
        submittedSignature,
      };
    } catch (error) {
      return rejectWithValue(serializeEditorError(error, 'Failed to save vision board.'));
    }
  },
  {
    condition: (_, { getState }) => {
      const { editor } = getState();
      return Boolean(editor.board?._id) && !editor.saving;
    },
  }
);

export const fetchBoardRevisions = createAsyncThunk(
  'editor/fetchRevisions',
  async ({ boardId, page = 1, limit = 15, sort = 'newest' }, { rejectWithValue, signal }) => {
    try {
      const response = await listBoardRevisionsRequest(boardId, { page, limit, sort }, signal);
      return {
        items: response.data.items,
        currentVersion: response.data.currentVersion,
        meta: response.meta,
        append: page > 1,
      };
    } catch (error) {
      return rejectWithValue(serializeEditorError(error, 'Failed to load revision history.'));
    }
  }
);

export const fetchRevisionPreview = createAsyncThunk(
  'editor/fetchRevisionPreview',
  async ({ boardId, revisionId }, { rejectWithValue, signal }) => {
    try {
      const response = await getBoardRevisionDetailRequest(boardId, revisionId, signal);
      return response.data;
    } catch (error) {
      return rejectWithValue(serializeEditorError(error, 'Failed to load revision preview.'));
    }
  }
);

export const restoreBoardRevision = createAsyncThunk(
  'editor/restoreRevision',
  async ({ boardId, revisionId }, { getState, rejectWithValue }) => {
    const { editor } = getState();
    try {
      const response = await restoreBoardRevisionRequest(boardId, revisionId, editor.serverVersion);
      return response.data;
    } catch (error) {
      return rejectWithValue(serializeEditorError(error, 'Failed to restore revision.'));
    }
  }
);

const DEFAULT_CANVAS = {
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
};

const initialState = {
  board: null,
  serverVersion: 1,
  lastSavedSignature: '',
  canvasSettings: DEFAULT_CANVAS,
  designSettings: {},
  elements: [],
  themes: [],
  selectedIds: [],
  activePanel: 'media',
  zoom: 0.65,
  pan: { x: 0, y: 0 },
  previewMode: false,
  loading: false,
  loadError: null,
  saving: false,
  saveStatus: 'saved', // 'saved' | 'unsaved' | 'saving' | 'error' | 'offline' | 'conflict' | 'recovering'
  saveError: null,
  conflictInfo: null,
  pendingSaveSource: 'autosave',
  lastSavedAt: null,
  isDirty: false,
  past: [],
  future: [],
  // Persistent server-side revisions
  revisions: [],
  revisionsMeta: { page: 1, limit: 15, totalItems: 0, totalPages: 0, hasNextPage: false },
  loadingRevisions: false,
  revisionsError: null,
  revisionPreview: null,
  loadingRevisionPreview: false,
  restoringRevision: false,
};

function syncDirtyState(state) {
  const currentSig = computeDocumentSignature(
    state.canvasSettings,
    state.designSettings,
    state.elements
  );
  const dirty = currentSig !== state.lastSavedSignature;
  state.isDirty = dirty;

  if (state.saveStatus === 'conflict' || state.saveStatus === 'offline' || state.saving) {
    return;
  }
  state.saveStatus = dirty ? 'unsaved' : 'saved';
  if (!dirty) state.saveError = null;
}

function pushHistory(state, source = 'autosave') {
  const snapshot = cloneSnapshot(state.canvasSettings, state.elements);
  state.past.push(snapshot);
  if (state.past.length > MAX_HISTORY_ENTRIES) {
    state.past.shift();
  }
  state.future = [];
  state.isDirty = true;
  state.pendingSaveSource =
    source === 'template_apply' ? 'template_apply' : state.pendingSaveSource;
  if (state.saveStatus !== 'conflict' && state.saveStatus !== 'offline' && !state.saving) {
    state.saveStatus = 'unsaved';
  }
}

function hydrateDocumentIntoState(state, payload, { preserveHistory = false } = {}) {
  state.board = payload.board;
  state.serverVersion = payload.board?.version ?? payload.board?.revision ?? 1;
  state.canvasSettings = { ...DEFAULT_CANVAS, ...(payload.canvasSettings || {}) };
  state.designSettings = payload.designSettings || {};
  state.elements = normalizeZOrder(payload.elements || []);
  state.themes = payload.themes || [];
  state.lastSavedSignature = computeDocumentSignature(
    state.canvasSettings,
    state.designSettings,
    state.elements
  );
  state.isDirty = false;
  state.conflictInfo = null;
  state.saveError = null;
  state.saveStatus = 'saved';
  state.pendingSaveSource = 'autosave';
  state.lastSavedAt = payload.board?.lastEditedAt || new Date().toISOString();
  if (!preserveHistory) {
    state.selectedIds = [];
    state.past = [];
    state.future = [];
    state.previewMode = false;
  }
}

const editorSlice = createSlice({
  name: 'editor',
  initialState,
  reducers: {
    setActivePanel(state, action) {
      state.activePanel = action.payload;
    },
    setSaveStatus(state, action) {
      state.saveStatus = action.payload;
    },
    clearConflict(state) {
      state.conflictInfo = null;
      state.saveStatus = 'saved';
      syncDirtyState(state);
    },
    applyRecoveryDraft(state, action) {
      const draftDoc = action.payload;
      if (!draftDoc?.canvasSettings || !Array.isArray(draftDoc?.elements)) return;
      state.past = [];
      state.future = [];
      state.canvasSettings = { ...state.canvasSettings, ...draftDoc.canvasSettings };
      state.designSettings = draftDoc.designSettings || state.designSettings;
      // Preserve fresh URLs for existing assetIds already hydrated from server
      const urlMap = new Map(
        state.elements
          .filter((el) => el.type === 'image' && el.assetId && el.content?.url)
          .map((el) => [String(el.assetId), el.content.url])
      );
      state.elements = normalizeZOrder(
        draftDoc.elements.map((el) => {
          if (el.type !== 'image' || !el.assetId) return el;
          const resolvedUrl = urlMap.get(String(el.assetId)) || el.content?.url || '';
          return {
            ...el,
            content: { ...(el.content || {}), url: resolvedUrl },
          };
        })
      );
      state.selectedIds = [];
      state.isDirty = true;
      state.saveStatus = 'unsaved';
      state.pendingSaveSource = 'manual_save';
    },
    clearRevisionPreview(state) {
      state.revisionPreview = null;
    },
    syncBoardMetadata(state, action) {
      const updated = action.payload || {};
      if (state.board) {
        state.board = {
          ...state.board,
          ...(updated.title !== undefined ? { title: updated.title } : {}),
          ...(updated.description !== undefined ? { description: updated.description } : {}),
          ...(updated.targetYear !== undefined ? { targetYear: updated.targetYear } : {}),
        };
      }
      if (typeof updated.revision === 'number' && updated.revision > 0) {
        state.serverVersion = updated.revision;
      }
    },
    setPreviewMode(state, action) {
      state.previewMode = Boolean(action.payload);
      if (state.previewMode) state.selectedIds = [];
    },
    setZoom(state, action) {
      state.zoom = Math.max(0.2, Math.min(2.5, Number(action.payload) || 1));
    },
    setPan(state, action) {
      state.pan = { x: Math.round(action.payload.x || 0), y: Math.round(action.payload.y || 0) };
    },
    selectElements(state, action) {
      state.selectedIds = Array.isArray(action.payload) ? action.payload : [];
    },
    toggleSelectElement(state, action) {
      const id = action.payload;
      if (state.selectedIds.includes(id)) {
        state.selectedIds = state.selectedIds.filter((item) => item !== id);
      } else {
        state.selectedIds.push(id);
      }
    },
    clearSelection(state) {
      state.selectedIds = [];
    },
    selectAllElements(state) {
      state.selectedIds = state.elements.filter((el) => !el.hidden).map((el) => el.id);
    },
    recordHistorySnapshot(state) {
      pushHistory(state);
    },
    addElement(state, action) {
      pushHistory(state);
      state.elements = normalizeZOrder([...state.elements, action.payload]);
      state.selectedIds = [action.payload.id];
      syncDirtyState(state);
    },
    updateElementSilent(state, action) {
      const { id, patch } = action.payload;
      const el = state.elements.find((item) => item.id === id);
      if (!el) return;
      Object.assign(el, patch);
      if (patch.styles) el.styles = { ...(el.styles || {}), ...patch.styles };
      if (patch.content) el.content = { ...(el.content || {}), ...patch.content };
      syncDirtyState(state);
    },
    updateElementsBulkSilent(state, action) {
      const updates = action.payload;
      for (const { id, patch } of updates) {
        const el = state.elements.find((item) => item.id === id);
        if (el) Object.assign(el, patch);
      }
      syncDirtyState(state);
    },
    updateElement(state, action) {
      const { id, patch } = action.payload;
      const idx = state.elements.findIndex((item) => item.id === id);
      if (idx === -1) return;
      pushHistory(state);
      const current = state.elements[idx];
      state.elements[idx] = {
        ...current,
        ...patch,
        content: patch.content ? { ...(current.content || {}), ...patch.content } : current.content,
        styles: patch.styles ? { ...(current.styles || {}), ...patch.styles } : current.styles,
        metadata: patch.metadata
          ? { ...(current.metadata || {}), ...patch.metadata }
          : current.metadata,
      };
      syncDirtyState(state);
    },
    deleteElements(state, action) {
      const targetIds = new Set(action.payload || state.selectedIds);
      if (!targetIds.size) return;
      const next = state.elements.filter((el) => !targetIds.has(el.id));
      if (next.length === state.elements.length) return;
      pushHistory(state);
      state.elements = normalizeZOrder(next);
      state.selectedIds = state.selectedIds.filter((id) => !targetIds.has(id));
      syncDirtyState(state);
    },
    duplicateSelected(state) {
      const targets = state.elements.filter((el) => state.selectedIds.includes(el.id));
      if (!targets.length) return;
      pushHistory(state);
      const clones = targets.map((el, i) => ({
        ...el,
        id: generateElementId(el.type.slice(0, 3)),
        x: Math.min(state.canvasSettings.width - 40, el.x + 28),
        y: Math.min(state.canvasSettings.height - 40, el.y + 28),
        locked: false,
        zIndex: state.elements.length + i,
        content: { ...(el.content || {}) },
        styles: { ...(el.styles || {}) },
        metadata: { ...(el.metadata || {}) },
      }));
      state.elements = normalizeZOrder([...state.elements, ...clones]);
      state.selectedIds = clones.map((c) => c.id);
      syncDirtyState(state);
    },
    nudgeSelected(state, action) {
      const { dx = 0, dy = 0 } = action.payload;
      const unlocked = state.elements.filter(
        (el) => state.selectedIds.includes(el.id) && !el.locked
      );
      if (!unlocked.length) return;
      pushHistory(state);
      for (const el of unlocked) {
        el.x = Math.round(el.x + dx);
        el.y = Math.round(el.y + dy);
      }
      syncDirtyState(state);
    },
    reorderLayer(state, action) {
      const { id, direction } = action.payload;
      const sorted = normalizeZOrder(state.elements);
      const idx = sorted.findIndex((el) => el.id === id);
      if (idx === -1) return;

      let nextIdx = idx;
      if (direction === 'forward') nextIdx = Math.min(sorted.length - 1, idx + 1);
      else if (direction === 'backward') nextIdx = Math.max(0, idx - 1);
      else if (direction === 'front') nextIdx = sorted.length - 1;
      else if (direction === 'back') nextIdx = 0;

      if (nextIdx === idx) return;
      pushHistory(state);
      const [moved] = sorted.splice(idx, 1);
      sorted.splice(nextIdx, 0, moved);
      state.elements = sorted.map((el, i) => ({ ...el, zIndex: i }));
      syncDirtyState(state);
    },
    moveLayerToIndex(state, action) {
      const { fromIndex, toIndex } = action.payload;
      const sorted = normalizeZOrder(state.elements);
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= sorted.length ||
        toIndex >= sorted.length ||
        fromIndex === toIndex
      ) {
        return;
      }
      pushHistory(state);
      const [moved] = sorted.splice(fromIndex, 1);
      sorted.splice(toIndex, 0, moved);
      state.elements = sorted.map((el, i) => ({ ...el, zIndex: i }));
      syncDirtyState(state);
    },
    updateCanvasSettings(state, action) {
      const patch = action.payload;
      const viewOnly = Object.keys(patch).every((k) =>
        ['showGrid', 'snapToGrid', 'gridSize'].includes(k)
      );
      if (!viewOnly) {
        pushHistory(state);
      }
      state.canvasSettings = {
        ...state.canvasSettings,
        ...patch,
      };
      syncDirtyState(state);
    },
    applyPalette(state, action) {
      const { palette, scope = 'global' } = action.payload;
      if (!palette) return;
      pushHistory(state);

      if (scope === 'global') {
        state.canvasSettings = {
          ...state.canvasSettings,
          backgroundType: 'color',
          backgroundColor: palette.bg,
          backgroundImageAssetId: null,
          backgroundImageUrl: null,
        };
        state.designSettings = {
          ...state.designSettings,
          paletteId: palette.id,
          accentColor: palette.accent,
        };
      }

      const targets =
        scope === 'selected' && state.selectedIds.length > 0
          ? state.elements.filter((el) => state.selectedIds.includes(el.id) && !el.locked)
          : state.elements.filter((el) => !el.locked);

      for (const el of targets) {
        if (el.type === 'shape') {
          const isLine = el.content?.shapeKind === 'line';
          el.styles = {
            ...(el.styles || {}),
            backgroundColor: isLine ? palette.accent : palette.surface,
            borderColor: palette.accent,
          };
        } else if (el.type === 'text') {
          const isHeading = (el.styles?.fontSize || 24) >= 34;
          const hasBg = el.styles?.backgroundColor && el.styles.backgroundColor !== 'transparent';
          el.styles = {
            ...(el.styles || {}),
            color: isHeading ? palette.ink : palette.accent,
            ...(hasBg ? { backgroundColor: palette.surface } : {}),
          };
        } else if (el.type === 'sticker') {
          el.styles = { ...(el.styles || {}), color: palette.accent };
        }
      }
      syncDirtyState(state);
    },
    applyTypography(state, action) {
      const { pairing, scope = 'global' } = action.payload;
      if (!pairing) return;
      pushHistory(state);

      if (scope === 'global') {
        state.designSettings = {
          ...state.designSettings,
          fontFamily: pairing.heading,
        };
      }

      const targets =
        scope === 'selected' && state.selectedIds.length > 0
          ? state.elements.filter(
              (el) => state.selectedIds.includes(el.id) && el.type === 'text' && !el.locked
            )
          : state.elements.filter((el) => el.type === 'text' && !el.locked);

      for (const el of targets) {
        const isHeading = (el.styles?.fontSize || 24) >= 32;
        el.styles = {
          ...(el.styles || {}),
          fontFamily: isHeading ? pairing.heading : pairing.body,
          ...(isHeading && pairing.headingWeight ? { fontWeight: pairing.headingWeight } : {}),
          ...(!isHeading && pairing.bodyWeight ? { fontWeight: pairing.bodyWeight } : {}),
        };
      }
      syncDirtyState(state);
    },
    applyLayoutPreset(state, action) {
      const { presetId } = action.payload;
      pushHistory(state);
      state.elements = normalizeZOrder(
        computeLayoutTransformation(state.elements, state.canvasSettings, presetId)
      );
      syncDirtyState(state);
    },
    applyTemplateDocument(state, action) {
      const { template, mode = 'replace' } = action.payload;
      if (!template) return;
      pushHistory(state, 'template_apply');

      const cloned = (template.elements || []).map((el) => ({
        ...el,
        id: generateElementId(el.type.slice(0, 3)),
        locked: false,
        themeId: null,
        content: {
          ...(el.content || {}),
          url: el.type === 'image' ? el.content?.url || '' : el.content?.url || '',
        },
        styles: { ...(el.styles || {}) },
        metadata: { ...(el.metadata || {}) },
      }));

      if (mode === 'replace') {
        state.canvasSettings = {
          ...state.canvasSettings,
          ...(template.canvasSettings || {}),
          backgroundImageUrl: template.canvasSettings?.backgroundImageUrl || null,
          showGrid: state.canvasSettings.showGrid,
          snapToGrid: state.canvasSettings.snapToGrid,
        };
        state.designSettings = { ...(template.designSettings || {}) };
        state.elements = normalizeZOrder(cloned);
        state.selectedIds = [];
      } else {
        const maxZ = state.elements.reduce((max, el) => Math.max(max, el.zIndex ?? 0), -1);
        const offset = cloned.map((el, i) => ({
          ...el,
          zIndex: maxZ + 1 + i,
          x: Math.min(state.canvasSettings.width - 60, el.x + 24),
          y: Math.min(state.canvasSettings.height - 60, el.y + 24),
        }));
        state.elements = normalizeZOrder([...state.elements, ...offset]);
        state.selectedIds = offset.map((el) => el.id);
      }
      syncDirtyState(state);
    },
    undo(state) {
      if (!state.past.length) return;
      const previous = state.past.pop();
      state.future.unshift(cloneSnapshot(state.canvasSettings, state.elements));
      if (state.future.length > MAX_HISTORY_ENTRIES) {
        state.future.pop();
      }
      state.canvasSettings = previous.canvasSettings;
      state.elements = previous.elements;
      state.selectedIds = state.selectedIds.filter((id) =>
        previous.elements.some((el) => el.id === id)
      );
      syncDirtyState(state);
    },
    redo(state) {
      if (!state.future.length) return;
      const next = state.future.shift();
      state.past.push(cloneSnapshot(state.canvasSettings, state.elements));
      if (state.past.length > MAX_HISTORY_ENTRIES) {
        state.past.shift();
      }
      state.canvasSettings = next.canvasSettings;
      state.elements = next.elements;
      state.selectedIds = state.selectedIds.filter((id) =>
        next.elements.some((el) => el.id === id)
      );
      syncDirtyState(state);
    },
    resetEditorState: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchEditorDocument.pending, (state) => {
        state.loading = true;
        state.loadError = null;
        state.saveError = null;
        state.conflictInfo = null;
      })
      .addCase(fetchEditorDocument.fulfilled, (state, action) => {
        state.loading = false;
        hydrateDocumentIntoState(state, action.payload, { preserveHistory: false });
      })
      .addCase(fetchEditorDocument.rejected, (state, action) => {
        if (action.meta?.aborted) return;
        state.loading = false;
        state.loadError = action.payload?.message || 'Could not load board editor.';
      })
      .addCase(saveEditorDocument.pending, (state) => {
        state.saving = true;
        state.saveError = null;
        state.saveStatus = 'saving';
      })
      .addCase(saveEditorDocument.fulfilled, (state, action) => {
        const { data, submittedSignature } = action.payload;
        state.saving = false;
        state.board = data.board;
        state.serverVersion = data.board?.version ?? data.board?.revision ?? state.serverVersion;
        state.lastSavedAt = data.board?.lastEditedAt || new Date().toISOString();
        state.lastSavedSignature = submittedSignature;
        state.conflictInfo = null;
        state.saveError = null;
        state.pendingSaveSource = 'autosave';

        // Recompute dirty state in case user edited again WHILE this save was in flight!
        syncDirtyState(state);
      })
      .addCase(saveEditorDocument.rejected, (state, action) => {
        state.saving = false;
        if (action.payload?.status === 409) {
          state.saveStatus = 'conflict';
          state.conflictInfo = action.payload?.errors?.[0] || { conflict: true };
          state.saveError =
            action.payload?.message || 'This board changed elsewhere. Review before overwriting.';
        } else {
          state.saveStatus =
            typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error';
          state.saveError = action.payload?.message || 'Save failed. Your local changes are safe.';
        }
      })
      .addCase(fetchBoardRevisions.pending, (state) => {
        state.loadingRevisions = true;
        state.revisionsError = null;
      })
      .addCase(fetchBoardRevisions.fulfilled, (state, action) => {
        state.loadingRevisions = false;
        if (action.payload.append) {
          const existing = new Set(state.revisions.map((r) => r._id));
          const fresh = action.payload.items.filter((r) => !existing.has(r._id));
          state.revisions = [...state.revisions, ...fresh];
        } else {
          state.revisions = action.payload.items;
        }
        if (action.payload.meta) state.revisionsMeta = action.payload.meta;
      })
      .addCase(fetchBoardRevisions.rejected, (state, action) => {
        if (action.meta?.aborted) return;
        state.loadingRevisions = false;
        state.revisionsError = action.payload?.message || 'Failed to load revisions.';
      })
      .addCase(fetchRevisionPreview.pending, (state) => {
        state.loadingRevisionPreview = true;
      })
      .addCase(fetchRevisionPreview.fulfilled, (state, action) => {
        state.loadingRevisionPreview = false;
        state.revisionPreview = action.payload;
      })
      .addCase(fetchRevisionPreview.rejected, (state, action) => {
        if (action.meta?.aborted) return;
        state.loadingRevisionPreview = false;
      })
      .addCase(restoreBoardRevision.pending, (state) => {
        state.restoringRevision = true;
      })
      .addCase(restoreBoardRevision.fulfilled, (state, action) => {
        state.restoringRevision = false;
        state.revisionPreview = null;
        // Rebase undo/redo history cleanly onto the restored revision
        hydrateDocumentIntoState(state, action.payload, { preserveHistory: false });
      })
      .addCase(restoreBoardRevision.rejected, (state, action) => {
        state.restoringRevision = false;
        if (action.payload?.status === 409) {
          state.saveStatus = 'conflict';
          state.conflictInfo = action.payload?.errors?.[0] || { conflict: true };
        }
      })
      .addCase(logoutUser.fulfilled, () => initialState)
      .addCase(logoutAllDevices.fulfilled, () => initialState)
      .addCase(clearSession, () => initialState);
  },
});

export const {
  setActivePanel,
  setSaveStatus,
  clearConflict,
  applyRecoveryDraft,
  clearRevisionPreview,
  syncBoardMetadata,
  setPreviewMode,
  setZoom,
  setPan,
  selectElements,
  toggleSelectElement,
  clearSelection,
  selectAllElements,
  recordHistorySnapshot,
  addElement,
  updateElementSilent,
  updateElementsBulkSilent,
  updateElement,
  deleteElements,
  duplicateSelected,
  nudgeSelected,
  reorderLayer,
  moveLayerToIndex,
  updateCanvasSettings,
  applyPalette,
  applyTypography,
  applyLayoutPreset,
  applyTemplateDocument,
  undo,
  redo,
  resetEditorState,
} = editorSlice.actions;

export default editorSlice.reducer;

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import appReducer from '@/store/slices/appSlice';
import authReducer, { clearSession } from '@/store/slices/authSlice';
import boardsReducer from '@/store/slices/boardsSlice';
import editorReducer, {
  addElement,
  applyRecoveryDraft,
  clearConflict,
  fetchBoardRevisions,
  fetchEditorDocument,
  fetchRevisionPreview,
  redo,
  restoreBoardRevision,
  saveEditorDocument,
  setSaveStatus,
  undo,
  updateElement,
} from '@/store/slices/editorSlice';
import mediaReducer from '@/store/slices/mediaSlice';
import notificationReducer from '@/store/slices/notificationSlice';
import themesReducer from '@/store/slices/themesSlice';
import {
  AUTOSAVE_DEBOUNCE_MS,
  computeDocumentSignature,
  createAutosaveCoordinator,
} from '@/features/editor/autosaveCoordinator';
import {
  clearRecoveryDraft,
  clearUserRecoveryDrafts,
  loadRecoveryDraft,
  saveRecoveryDraft,
} from '@/features/editor/draftStorage';
import { SaveStatusIndicator } from '@/features/editor/SaveStatusIndicator';
import { DraftRecoveryBanner } from '@/features/editor/DraftRecoveryBanner';
import { ConflictResolutionModal } from '@/features/editor/ConflictResolutionModal';
import { RevisionHistoryDrawer } from '@/features/editor/RevisionHistoryDrawer';
import { TEXT_PRESETS } from '@/features/editor/editorConstants';
import { createTextElementFromPreset } from '@/features/editor/editorUtils';

const USER_ID = '507f1f77bcf86cd799439001';
const OTHER_USER_ID = '507f1f77bcf86cd799439002';
const BOARD_ID = '507f1f77bcf86cd799439011';
const OTHER_BOARD_ID = '507f1f77bcf86cd799439012';

const BASE_DOC = {
  board: {
    _id: BOARD_ID,
    title: 'Autosave Studio Board',
    targetYear: 2027,
    visibility: 'private',
    status: 'active',
    version: 3,
    revision: 3,
    lastEditedAt: '2026-12-26T10:00:00.000Z',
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
  themes: [],
};

function makeStore(userId = USER_ID) {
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
        user: { _id: userId, name: 'QA User', email: 'qa@yopmail.com', role: 'user' },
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

describe('autosaveCoordinator', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('debounces rapid edits into a single save after AUTOSAVE_DEBOUNCE_MS', async () => {
    const saveFn = vi.fn().mockResolvedValue({ ok: true });
    const coordinator = createAutosaveCoordinator({ saveFn });

    coordinator.schedule('autosave');
    vi.advanceTimersByTime(AUTOSAVE_DEBOUNCE_MS - 300);
    coordinator.schedule('autosave');
    vi.advanceTimersByTime(AUTOSAVE_DEBOUNCE_MS - 300);
    coordinator.schedule('autosave');

    expect(saveFn).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(AUTOSAVE_DEBOUNCE_MS);
    });

    expect(saveFn).toHaveBeenCalledTimes(1);
    expect(saveFn).toHaveBeenCalledWith({ saveSource: 'autosave' });
    coordinator.cancel();
  });

  it('serializes overlapping saves and coalesces follow-up edits while in flight', async () => {
    let resolveFirst;
    const firstPromise = new Promise((resolve) => {
      resolveFirst = resolve;
    });
    const saveFn = vi
      .fn()
      .mockImplementationOnce(() => firstPromise)
      .mockResolvedValueOnce({ ok: true });

    const coordinator = createAutosaveCoordinator({ saveFn, debounceMs: 100 });

    // Start first save
    const flushPromise = coordinator.flush('autosave');
    expect(saveFn).toHaveBeenCalledTimes(1);
    expect(coordinator.isBusy()).toBe(true);

    // Queue multiple edits while first save is still in flight
    await coordinator.flush('autosave');
    await coordinator.flush('manual_save');
    expect(saveFn).toHaveBeenCalledTimes(1);

    // Complete first save -> exactly one coalesced follow-up runs with upgraded 'manual_save'
    await act(async () => {
      resolveFirst({ ok: true });
      await flushPromise;
    });

    expect(saveFn).toHaveBeenCalledTimes(2);
    expect(saveFn).toHaveBeenLastCalledWith({ saveSource: 'manual_save' });
    coordinator.cancel();
  });

  it('retries transient failures with exponential backoff up to maxRetries', async () => {
    const saveFn = vi
      .fn()
      .mockResolvedValueOnce({ error: { status: 503, message: 'Temporary' } })
      .mockResolvedValueOnce({ error: { status: 500, message: 'Still down' } })
      .mockResolvedValueOnce({ ok: true });

    const coordinator = createAutosaveCoordinator({
      saveFn,
      debounceMs: 50,
      baseRetryDelayMs: 500,
      maxRetries: 3,
    });

    await coordinator.flush('autosave');
    expect(saveFn).toHaveBeenCalledTimes(1);

    await act(async () => {
      vi.advanceTimersByTime(800); // 500ms + jitter
    });
    expect(saveFn).toHaveBeenCalledTimes(2);

    await act(async () => {
      vi.advanceTimersByTime(1400); // 1000ms + jitter
    });
    expect(saveFn).toHaveBeenCalledTimes(3);
    coordinator.cancel();
  });

  it('does not retry permanent 4xx errors or conflicts', async () => {
    const saveFn = vi.fn().mockResolvedValueOnce({ error: { status: 422, message: 'Invalid' } });
    const coordinator = createAutosaveCoordinator({
      saveFn,
      baseRetryDelayMs: 100,
      maxRetries: 3,
    });

    await coordinator.flush('autosave');
    await act(async () => {
      vi.advanceTimersByTime(5000);
    });
    expect(saveFn).toHaveBeenCalledTimes(1);

    const conflictSave = vi.fn().mockResolvedValueOnce({ conflict: true });
    const conflictCoord = createAutosaveCoordinator({
      saveFn: conflictSave,
      baseRetryDelayMs: 100,
      maxRetries: 3,
    });
    await conflictCoord.flush('autosave');
    await act(async () => {
      vi.advanceTimersByTime(5000);
    });
    expect(conflictSave).toHaveBeenCalledTimes(1);

    coordinator.cancel();
    conflictCoord.cancel();
  });

  it('pauses scheduling and marks offline when navigator is offline', async () => {
    const saveFn = vi.fn().mockResolvedValue({ ok: true });
    const onStatusChange = vi.fn();
    let online = false;

    const coordinator = createAutosaveCoordinator({
      saveFn,
      isOnlineFn: () => online,
      onStatusChange,
      debounceMs: 100,
    });

    coordinator.schedule('autosave');
    await act(async () => {
      vi.advanceTimersByTime(500);
    });
    expect(saveFn).not.toHaveBeenCalled();
    expect(onStatusChange).toHaveBeenCalledWith('offline');

    online = true;
    await coordinator.retryNow();
    expect(saveFn).toHaveBeenCalledTimes(1);
    coordinator.cancel();
  });
});

describe('draftStorage per-user / per-board isolation', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('saves, loads, strips image URLs, and rejects wrong-user / wrong-board / corrupt drafts', () => {
    const ok = saveRecoveryDraft({
      userId: USER_ID,
      boardId: BOARD_ID,
      baseVersion: 3,
      payload: {
        canvasSettings: BASE_DOC.canvasSettings,
        designSettings: {},
        elements: [
          {
            id: 'img-1',
            type: 'image',
            x: 10,
            y: 10,
            width: 200,
            height: 150,
            content: { url: 'https://secret.example.com/signed.png', alt: 'Pic', fit: 'cover' },
          },
        ],
      },
    });
    expect(ok).toBe(true);

    const loaded = loadRecoveryDraft({ userId: USER_ID, boardId: BOARD_ID });
    expect(loaded).not.toBeNull();
    expect(loaded.baseVersion).toBe(3);
    expect(loaded.document.elements[0].content.url).toBe('');

    // Isolation checks
    expect(loadRecoveryDraft({ userId: OTHER_USER_ID, boardId: BOARD_ID })).toBeNull();
    expect(loadRecoveryDraft({ userId: USER_ID, boardId: OTHER_BOARD_ID })).toBeNull();

    // Corrupt JSON is ignored safely
    window.localStorage.setItem(`vc_draft_v1:${USER_ID}:${OTHER_BOARD_ID}`, '{not-json');
    expect(loadRecoveryDraft({ userId: USER_ID, boardId: OTHER_BOARD_ID })).toBeNull();

    // Logout clears all drafts for that user only
    saveRecoveryDraft({
      userId: OTHER_USER_ID,
      boardId: BOARD_ID,
      baseVersion: 1,
      payload: { canvasSettings: BASE_DOC.canvasSettings, elements: [] },
    });
    const store = makeStore(USER_ID);
    store.dispatch(clearSession());
    expect(loadRecoveryDraft({ userId: USER_ID, boardId: BOARD_ID })).toBeNull();
    expect(loadRecoveryDraft({ userId: OTHER_USER_ID, boardId: BOARD_ID })).not.toBeNull();

    clearRecoveryDraft({ userId: OTHER_USER_ID, boardId: BOARD_ID });
    clearUserRecoveryDrafts(OTHER_USER_ID);
  });
});

describe('editorSlice dirty state, conflict & revision transitions', () => {
  it('restores saved status when undoing back to the last persisted signature', () => {
    const store = makeStore();
    store.dispatch({ type: fetchEditorDocument.fulfilled.type, payload: BASE_DOC });
    expect(store.getState().editor.saveStatus).toBe('saved');

    const el = createTextElementFromPreset(TEXT_PRESETS[0], BASE_DOC.canvasSettings, 0);
    store.dispatch(addElement(el));
    expect(store.getState().editor.isDirty).toBe(true);
    expect(store.getState().editor.saveStatus).toBe('unsaved');

    store.dispatch(undo());
    expect(store.getState().editor.isDirty).toBe(false);
    expect(store.getState().editor.saveStatus).toBe('saved');

    store.dispatch(redo());
    expect(store.getState().editor.isDirty).toBe(true);
    expect(store.getState().editor.saveStatus).toBe('unsaved');
  });

  it('keeps board dirty if edited again while a save was in flight', () => {
    const store = makeStore();
    store.dispatch({ type: fetchEditorDocument.fulfilled.type, payload: BASE_DOC });
    const el = createTextElementFromPreset(TEXT_PRESETS[0], BASE_DOC.canvasSettings, 0);
    store.dispatch(addElement(el));

    const submittedSignature = computeDocumentSignature(
      store.getState().editor.canvasSettings,
      store.getState().editor.designSettings,
      store.getState().editor.elements
    );

    // Edit occurs while save is in flight
    store.dispatch(updateElement({ id: el.id, patch: { x: el.x + 80 } }));

    store.dispatch({
      type: saveEditorDocument.fulfilled.type,
      payload: {
        data: { ...BASE_DOC, board: { ...BASE_DOC.board, version: 4, revision: 4 } },
        submittedSignature,
      },
    });

    expect(store.getState().editor.serverVersion).toBe(4);
    expect(store.getState().editor.isDirty).toBe(true);
    expect(store.getState().editor.saveStatus).toBe('unsaved');
  });

  it('handles 409 conflict, draft recovery, and revision history preview/restore rebase', () => {
    const store = makeStore();
    store.dispatch({ type: fetchEditorDocument.fulfilled.type, payload: BASE_DOC });
    const el = createTextElementFromPreset(TEXT_PRESETS[0], BASE_DOC.canvasSettings, 0);
    store.dispatch(addElement(el));

    // Server rejects with 409
    store.dispatch({
      type: saveEditorDocument.rejected.type,
      payload: {
        status: 409,
        message: 'Board version conflict.',
        errors: [{ conflict: true, serverVersion: 5 }],
      },
    });
    expect(store.getState().editor.saveStatus).toBe('conflict');
    expect(store.getState().editor.conflictInfo).toEqual({ conflict: true, serverVersion: 5 });

    // Clear conflict keeps dirty status
    store.dispatch(clearConflict());
    expect(store.getState().editor.conflictInfo).toBeNull();
    expect(store.getState().editor.saveStatus).toBe('unsaved');

    // Recover draft resets undo stack and marks unsaved
    store.dispatch(
      applyRecoveryDraft({
        canvasSettings: { ...BASE_DOC.canvasSettings, backgroundColor: '#EAE4DA' },
        designSettings: {},
        elements: [],
      })
    );
    expect(store.getState().editor.canvasSettings.backgroundColor).toBe('#EAE4DA');
    expect(store.getState().editor.isDirty).toBe(true);
    expect(store.getState().editor.past).toHaveLength(0);

    // Offline status
    store.dispatch(setSaveStatus('offline'));
    expect(store.getState().editor.saveStatus).toBe('offline');

    // Revisions list / preview / restore rebase history
    store.dispatch({
      type: fetchBoardRevisions.fulfilled.type,
      payload: {
        items: [
          {
            _id: 'rev-1',
            revisionNumber: 1,
            documentVersion: 1,
            source: 'manual_save',
            createdAt: '2026-12-26T09:00:00.000Z',
          },
        ],
        currentVersion: 5,
        meta: { page: 1, limit: 15, totalItems: 1, totalPages: 1, hasNextPage: false },
        append: false,
      },
    });
    expect(store.getState().editor.revisions).toHaveLength(1);

    store.dispatch({
      type: fetchRevisionPreview.fulfilled.type,
      payload: {
        revision: { _id: 'rev-1', revisionNumber: 1, documentVersion: 1 },
        snapshot: { canvasSettings: BASE_DOC.canvasSettings, elements: [] },
        removedAssetCount: 1,
      },
    });
    expect(store.getState().editor.revisionPreview.removedAssetCount).toBe(1);

    store.dispatch({
      type: restoreBoardRevision.fulfilled.type,
      payload: {
        ...BASE_DOC,
        board: { ...BASE_DOC.board, version: 6, revision: 6 },
      },
    });
    expect(store.getState().editor.serverVersion).toBe(6);
    expect(store.getState().editor.revisionPreview).toBeNull();
    expect(store.getState().editor.isDirty).toBe(false);
    expect(store.getState().editor.saveStatus).toBe('saved');
    expect(store.getState().editor.past).toHaveLength(0);
  });
});

describe('Autosave, recovery, conflict, and revision UI components', () => {
  it('renders SaveStatusIndicator states with retry and conflict review actions', () => {
    const onRetry = vi.fn();
    const onResolve = vi.fn();
    const { rerender } = render(
      <SaveStatusIndicator status="saved" lastSavedAt="2026-12-26T10:00:00.000Z" />
    );
    expect(screen.getByText('All changes saved')).toBeInTheDocument();

    rerender(<SaveStatusIndicator status="saving" />);
    expect(screen.getByText('Saving...')).toBeInTheDocument();

    rerender(<SaveStatusIndicator status="offline" />);
    expect(screen.getByText("You're offline")).toBeInTheDocument();

    rerender(<SaveStatusIndicator status="recovering" />);
    expect(screen.getByText('Recovering changes...')).toBeInTheDocument();

    rerender(<SaveStatusIndicator status="error" onRetry={onRetry} />);
    fireEvent.click(screen.getByRole('button', { name: /save failed/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    rerender(<SaveStatusIndicator status="conflict" onResolveConflict={onResolve} />);
    fireEvent.click(screen.getByRole('button', { name: /changes need attention/i }));
    expect(onResolve).toHaveBeenCalledTimes(1);
  });

  it('renders DraftRecoveryBanner recover and discard actions', () => {
    const onRecover = vi.fn();
    const onDiscard = vi.fn();
    render(
      <DraftRecoveryBanner
        draft={{
          updatedAt: '2026-12-26T10:00:00.000Z',
          document: { elements: [{ id: '1' }, { id: '2' }] },
        }}
        onRecover={onRecover}
        onDiscard={onDiscard}
      />
    );
    expect(
      screen.getByText(/unsaved changes from your previous session were found/i)
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /recover changes/i }));
    fireEvent.click(screen.getByRole('button', { name: /discard draft/i }));
    expect(onRecover).toHaveBeenCalledTimes(1);
    expect(onDiscard).toHaveBeenCalledTimes(1);
  });

  it('renders ConflictResolutionModal with all three resolution actions', () => {
    const onLoadServer = vi.fn();
    const onKeepLocal = vi.fn();
    const onReview = vi.fn();
    render(
      <ConflictResolutionModal
        open
        localVersion={3}
        conflictInfo={{ serverVersion: 5 }}
        onClose={vi.fn()}
        onLoadServerVersion={onLoadServer}
        onKeepLocalChanges={onKeepLocal}
        onReviewRevisions={onReview}
      />
    );
    expect(screen.getByText(/this board changed elsewhere/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /load latest server/i }));
    fireEvent.click(screen.getByRole('button', { name: /keep my local changes/i }));
    fireEvent.click(screen.getByRole('button', { name: /review versions/i }));
    expect(onLoadServer).toHaveBeenCalledTimes(1);
    expect(onKeepLocal).toHaveBeenCalledTimes(1);
    expect(onReview).toHaveBeenCalledTimes(1);
  });

  it('renders RevisionHistoryDrawer preview warning and restore confirmation flow', async () => {
    const onPreview = vi.fn();
    const onRestore = vi.fn();
    render(
      <MemoryRouter>
        <Provider store={makeStore()}>
          <RevisionHistoryDrawer
            open
            currentVersion={4}
            revisions={[
              {
                _id: 'rev-old',
                revisionNumber: 1,
                documentVersion: 2,
                source: 'manual_save',
                summary: 'Added heading',
                createdAt: '2026-12-26T09:00:00.000Z',
              },
              {
                _id: 'rev-cur',
                revisionNumber: 2,
                documentVersion: 4,
                source: 'autosave',
                createdAt: '2026-12-26T10:00:00.000Z',
              },
            ]}
            previewData={{
              revision: {
                _id: 'rev-old',
                revisionNumber: 1,
                documentVersion: 2,
                createdAt: '2026-12-26T09:00:00.000Z',
              },
              snapshot: {
                canvasSettings: BASE_DOC.canvasSettings,
                elements: [],
              },
              removedAssetCount: 1,
            }}
            onClose={vi.fn()}
            onPreviewRevision={onPreview}
            onClearPreview={vi.fn()}
            onRestoreRevision={onRestore}
          />
        </Provider>
      </MemoryRouter>
    );

    expect(screen.getByText(/1 image asset from this revision/i)).toBeInTheDocument();
    expect(screen.getByText('Current')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /restore this revision/i }));
    expect(await screen.findByText(/restore this revision\?/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /restore revision/i }));
    await waitFor(() => {
      expect(onRestore).toHaveBeenCalledWith('rev-old');
    });
  });
});

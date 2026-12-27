import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  addElement,
  applyLayoutPreset,
  applyPalette,
  applyRecoveryDraft,
  applyTemplateDocument,
  applyTypography,
  clearConflict,
  clearRevisionPreview,
  clearSelection,
  deleteElements,
  duplicateSelected,
  fetchBoardRevisions,
  fetchEditorDocument,
  fetchRevisionPreview,
  nudgeSelected,
  redo,
  reorderLayer,
  moveLayerToIndex,
  restoreBoardRevision,
  saveEditorDocument,
  selectAllElements,
  selectElements,
  setActivePanel,
  setPan,
  setPreviewMode,
  setSaveStatus,
  setZoom,
  syncBoardMetadata,
  undo,
  updateCanvasSettings,
  updateElement,
} from '@/store/slices/editorSlice';
import { Button, ConfirmDialog, Drawer, ErrorState, Modal, Spinner } from '@/components/ui';
import { MediaPickerModal } from '@/features/media/MediaPickerModal';
import { SaveAsTemplateModal } from '@/features/templates/SaveAsTemplateModal';
import { createPersonalTemplate } from '@/store/slices/templatesSlice';
import { getTemplateByIdRequest } from '@/services/templateService';
import { updateBoardRequest } from '@/services/boardService';
import { fetchAiStatus } from '@/store/slices/aiSlice';
import { AIAssistModal } from '@/features/ai/AIAssistModal';
import { ExportModal } from '@/features/export/ExportModal';
import { SocialMediaResizer } from '@/features/resizer/SocialMediaResizer';
import { CaptionGenerator } from '@/features/captions/CaptionGenerator';
import { BoardWebsiteBuilder } from '@/features/website/BoardWebsiteBuilder';
import { getEditorDocumentRequest } from '@/services/editorService';
import { useNotification } from '@/hooks/useNotification';
import { computeDocumentSignature, createAutosaveCoordinator } from './autosaveCoordinator';
import { clearRecoveryDraft, loadRecoveryDraft, saveRecoveryDraft } from './draftStorage';
import { ConflictResolutionModal } from './ConflictResolutionModal';
import { DraftRecoveryBanner } from './DraftRecoveryBanner';
import { EditorCanvas } from './EditorCanvas';
import { EditorPropertiesPanel } from './EditorPropertiesPanel';
import { EditorSidebar } from './EditorSidebar';
import { EditorToolbar } from './EditorToolbar';
import { RevisionHistoryDrawer } from './RevisionHistoryDrawer';
import { COLOR_PALETTES, TYPOGRAPHY_PAIRINGS } from '@/features/templates/designPresets';
import {
  buildSavePayload,
  createImageElementFromAsset,
  createShapeElement,
  createStickerElement,
  createTextElementFromPreset,
} from './editorUtils';

const SHORTCUTS = [
  ['Cmd/Ctrl + S', 'Save board'],
  ['Cmd/Ctrl + Z', 'Undo'],
  ['Cmd/Ctrl + Shift + Z', 'Redo'],
  ['Cmd/Ctrl + D', 'Duplicate selection'],
  ['Cmd/Ctrl + A', 'Select all elements'],
  ['Arrow keys', 'Nudge selected (2px)'],
  ['Shift + Arrow', 'Nudge selected (16px)'],
  ['Cmd/Ctrl + ] / [', 'Bring forward / send back'],
  ['Delete / Backspace', 'Delete selected'],
  ['Space + Drag', 'Pan canvas'],
  ['Ctrl/Cmd + Scroll / Pinch', 'Zoom toward cursor'],
  ['Cmd/Ctrl + + / -', 'Zoom in / out'],
  ['Cmd/Ctrl + 0 / 1', 'Reset 100% / fit to screen'],
  ['Double-click text', 'Edit text inline'],
  ['Escape', 'Clear selection / close dialog'],
  ['?', 'Toggle shortcut legend'],
];

export function VisionEditor({ boardId }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const notification = useNotification();
  const viewportRef = useRef(null);
  const coordinatorRef = useRef(null);
  const recoveryCheckedBoardRef = useRef(null);
  const latestStateRef = useRef(null);

  const userId = useSelector((state) => state.auth.user?._id);

  const {
    board,
    serverVersion,
    canvasSettings,
    designSettings,
    elements,
    themes,
    selectedIds,
    activePanel,
    zoom,
    previewMode,
    loading,
    loadError,
    saving,
    saveStatus,
    conflictInfo,
    pendingSaveSource,
    lastSavedAt,
    isDirty,
    past,
    future,
    revisions,
    revisionsMeta,
    loadingRevisions,
    revisionsError,
    revisionPreview,
    loadingRevisionPreview,
    restoringRevision,
  } = useSelector((state) => state.editor);

  latestStateRef.current = {
    isDirty,
    serverVersion,
    saveStatus,
    canvasSettings,
    designSettings,
    elements,
    userId,
    boardId,
  };

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [rightPanelCollapsed, setRightPanelCollapsed] = useState(false);
  const [leftDrawerOpen, setLeftDrawerOpen] = useState(false);
  const [rightDrawerOpen, setRightDrawerOpen] = useState(false);
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
  const [bgPickerOpen, setBgPickerOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [saveTemplateOpen, setSaveTemplateOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [resizerOpen, setResizerOpen] = useState(false);
  const [captionOpen, setCaptionOpen] = useState(false);
  const [websiteOpen, setWebsiteOpen] = useState(false);
  const [conflictModalOpen, setConflictModalOpen] = useState(false);
  const [pendingRecoveryDraft, setPendingRecoveryDraft] = useState(null);
  const [pendingTemplate, setPendingTemplate] = useState(null);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [aiAssist, setAiAssist] = useState({
    open: false,
    feature: null,
    elementId: null,
    context: {},
  });
  const [editingTextId, setEditingTextId] = useState(null);
  const [spacePressed, setSpacePressed] = useState(false);

  const selectedElements = elements.filter((el) => selectedIds.includes(el.id));

  const handleFitScreen = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const rect = vp.getBoundingClientRect();
    const availW = Math.max(240, rect.width - 72);
    const availH = Math.max(240, rect.height - 72);
    const nextZoom = Math.min(availW / canvasSettings.width, availH / canvasSettings.height, 1.25);
    dispatch(setZoom(Math.max(0.2, Number(nextZoom.toFixed(2)))));
    dispatch(setPan({ x: 0, y: 0 }));
  }, [dispatch, canvasSettings.width, canvasSettings.height]);

  // Load editor document on mount
  useEffect(() => {
    recoveryCheckedBoardRef.current = null;
    setPendingRecoveryDraft(null);
    setConflictModalOpen(false);
    const promise = dispatch(fetchEditorDocument(boardId));
    dispatch(fetchAiStatus());
    return () => promise.abort();
  }, [dispatch, boardId]);

  // Create serialized single-flight autosave coordinator per board session
  useEffect(() => {
    const coordinator = createAutosaveCoordinator({
      saveFn: async ({ saveSource }) => {
        const snap = latestStateRef.current;
        if (!snap?.isDirty && saveSource !== 'manual_save') {
          return { skipped: true };
        }
        const result = await dispatch(saveEditorDocument({ saveSource }));
        if (saveEditorDocument.fulfilled.match(result)) {
          if (snap?.userId) {
            clearRecoveryDraft({ userId: snap.userId, boardId: snap.boardId });
          }
          if (saveSource === 'manual_save') {
            notification.success('Your vision board has been saved.', 'Saved');
          }
          return { ok: true, data: result.payload?.data };
        }
        if (result.payload?.status === 409) {
          setConflictModalOpen(true);
          return { conflict: true, error: result.payload };
        }
        if (saveSource === 'manual_save' && result.payload?.message) {
          notification.error(result.payload.message, 'Save error');
        }
        return { error: result.payload };
      },
      onStatusChange: (status) => dispatch(setSaveStatus(status)),
    });
    coordinatorRef.current = coordinator;

    return () => {
      coordinator.cancel();
      coordinatorRef.current = null;
    };
  }, [dispatch, boardId, notification]);

  // Check for local unsaved draft once the server board finishes loading
  useEffect(() => {
    if (loading || board?._id !== boardId || !userId) return;
    if (recoveryCheckedBoardRef.current === boardId) return;
    recoveryCheckedBoardRef.current = boardId;

    const draft = loadRecoveryDraft({ userId, boardId });
    if (!draft) return;

    const serverSig = computeDocumentSignature(canvasSettings, designSettings, elements);
    const draftSig = computeDocumentSignature(
      draft.document.canvasSettings,
      draft.document.designSettings,
      draft.document.elements
    );

    if (draftSig === serverSig) {
      clearRecoveryDraft({ userId, boardId });
      return;
    }

    setPendingRecoveryDraft(draft);
    if (Number(draft.baseVersion) !== Number(serverVersion)) {
      dispatch(setSaveStatus('conflict'));
    }
  }, [
    loading,
    board?._id,
    boardId,
    userId,
    serverVersion,
    canvasSettings,
    designSettings,
    elements,
    dispatch,
  ]);

  // Persist local recovery draft & schedule debounced autosave on persistent document edits
  const docSignature = computeDocumentSignature(canvasSettings, designSettings, elements);
  useEffect(() => {
    if (loading || board?._id !== boardId) return;
    if (!isDirty) {
      if (userId && !pendingRecoveryDraft) {
        clearRecoveryDraft({ userId, boardId });
      }
      return;
    }
    if (pendingRecoveryDraft) return;

    if (userId) {
      saveRecoveryDraft({
        userId,
        boardId,
        baseVersion: serverVersion,
        payload: buildSavePayload(canvasSettings, designSettings, elements),
      });
    }

    if (saveStatus === 'conflict' || saveStatus === 'offline') return;
    coordinatorRef.current?.schedule(pendingSaveSource || 'autosave');
  }, [
    docSignature,
    isDirty,
    loading,
    board?._id,
    boardId,
    userId,
    serverVersion,
    saveStatus,
    pendingSaveSource,
    pendingRecoveryDraft,
    canvasSettings,
    designSettings,
    elements,
  ]);

  // Online / offline detection with server-version check on reconnect
  useEffect(() => {
    const handleOffline = () => {
      dispatch(setSaveStatus('offline'));
    };

    const handleOnline = async () => {
      const snap = latestStateRef.current;
      if (!snap?.isDirty) {
        dispatch(setSaveStatus('saved'));
        return;
      }
      try {
        const res = await getEditorDocumentRequest(boardId);
        const latestVersion = res?.data?.board?.version ?? res?.data?.board?.revision;
        if (latestVersion && Number(latestVersion) !== Number(snap.serverVersion)) {
          dispatch(setSaveStatus('conflict'));
          setConflictModalOpen(true);
          return;
        }
        dispatch(setSaveStatus('unsaved'));
        coordinatorRef.current?.retryNow();
      } catch {
        dispatch(setSaveStatus('error'));
      }
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [dispatch, boardId]);

  // Auto-fit once board loads
  useEffect(() => {
    if (!loading && board?._id === boardId) {
      requestAnimationFrame(handleFitScreen);
    }
  }, [loading, board?._id, boardId, handleFitScreen]);

  // Browser tab unload guard when unsaved changes exist
  useEffect(() => {
    if (!isDirty) return undefined;
    const handler = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty]);

  const handleSave = useCallback(async () => {
    if (saving) return;
    if (coordinatorRef.current) {
      await coordinatorRef.current.flush('manual_save');
      return;
    }
    const result = await dispatch(saveEditorDocument({ saveSource: 'manual_save' }));
    if (saveEditorDocument.fulfilled.match(result)) {
      if (userId) clearRecoveryDraft({ userId, boardId });
      notification.success('Your vision board has been saved.', 'Saved');
    } else if (result.payload?.status === 409) {
      setConflictModalOpen(true);
    } else {
      notification.error(
        result.payload?.message || 'Save failed. Your local changes are preserved.',
        'Save error'
      );
    }
  }, [dispatch, saving, notification, userId, boardId]);

  const handleRetrySave = useCallback(() => {
    coordinatorRef.current?.retryNow();
  }, []);

  const handleOpenHistory = useCallback(() => {
    setHistoryOpen(true);
    dispatch(fetchBoardRevisions({ boardId, page: 1, limit: 15 }));
  }, [dispatch, boardId]);

  const handleRecoverDraft = useCallback(() => {
    if (!pendingRecoveryDraft) return;
    const draft = pendingRecoveryDraft;
    dispatch(setSaveStatus('recovering'));
    dispatch(applyRecoveryDraft(draft.document));
    setPendingRecoveryDraft(null);
    if (Number(draft.baseVersion) !== Number(serverVersion)) {
      dispatch(setSaveStatus('conflict'));
      setConflictModalOpen(true);
      notification.info(
        'This draft came from an older server version. Review how to proceed.',
        'Version conflict'
      );
    } else {
      notification.info('Recovered your unsaved local changes.', 'Draft recovered');
    }
  }, [dispatch, pendingRecoveryDraft, serverVersion, notification]);

  const handleDiscardDraft = useCallback(() => {
    if (userId) clearRecoveryDraft({ userId, boardId });
    setPendingRecoveryDraft(null);
    if (saveStatus === 'conflict' && !isDirty) {
      dispatch(clearConflict());
    }
    notification.info('Discarded local recovery draft.', 'Draft discarded');
  }, [dispatch, userId, boardId, saveStatus, isDirty, notification]);

  const handleLoadServerVersion = useCallback(async () => {
    if (userId) clearRecoveryDraft({ userId, boardId });
    setPendingRecoveryDraft(null);
    setConflictModalOpen(false);
    coordinatorRef.current?.resetRetries();
    await dispatch(fetchEditorDocument(boardId));
    notification.info('Loaded the latest version from the server.', 'Board refreshed');
  }, [dispatch, userId, boardId, notification]);

  const handleKeepLocalChanges = useCallback(async () => {
    if (pendingRecoveryDraft) {
      dispatch(applyRecoveryDraft(pendingRecoveryDraft.document));
      setPendingRecoveryDraft(null);
    }
    const result = await dispatch(
      saveEditorDocument({ saveSource: 'conflict_resolution', forceOverwrite: true })
    );
    if (saveEditorDocument.fulfilled.match(result)) {
      if (userId) clearRecoveryDraft({ userId, boardId });
      setConflictModalOpen(false);
      coordinatorRef.current?.resetRetries();
      notification.success(
        'Saved your local changes after creating a safety checkpoint.',
        'Conflict resolved'
      );
    } else {
      notification.error(
        result.payload?.message || 'Unable to overwrite server version.',
        'Save error'
      );
    }
  }, [dispatch, pendingRecoveryDraft, userId, boardId, notification]);

  const handleRestoreRevision = useCallback(
    async (revisionId) => {
      const result = await dispatch(restoreBoardRevision({ boardId, revisionId }));
      if (restoreBoardRevision.fulfilled.match(result)) {
        if (userId) clearRecoveryDraft({ userId, boardId });
        setPendingRecoveryDraft(null);
        setConflictModalOpen(false);
        const removed = result.payload?.removedAssetCount || 0;
        if (removed > 0) {
          notification.warning(
            `Revision restored. ${removed} deleted image ${removed === 1 ? 'asset' : 'assets'} will show as placeholders.`,
            'Revision restored'
          );
        } else {
          notification.success(
            'Revision restored. Your previous board was saved as a checkpoint.',
            'Revision restored'
          );
        }
        dispatch(fetchBoardRevisions({ boardId, page: 1, limit: 15 }));
      } else if (result.payload?.status === 409) {
        setHistoryOpen(false);
        setConflictModalOpen(true);
      } else {
        notification.error(result.payload?.message || 'Unable to restore revision.', 'Error');
      }
    },
    [dispatch, boardId, userId, notification]
  );

  const handleBackClick = () => {
    if (isDirty) {
      setLeaveConfirmOpen(true);
    } else {
      navigate(`/boards/${boardId}`);
    }
  };

  // Global keyboard shortcuts (never intercepts while typing in inputs or editing text)
  useEffect(() => {
    const isTypingTarget = (target) => {
      if (!target) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    };

    const onKeyDown = (e) => {
      if (isTypingTarget(e.target) || editingTextId) return;
      const mod = e.metaKey || e.ctrlKey;

      if (e.code === 'Space' && !spacePressed) {
        e.preventDefault();
        setSpacePressed(true);
        return;
      }

      if (e.key === '?') {
        setShortcutsOpen((prev) => !prev);
        return;
      }

      if (e.key === 'Escape') {
        setShortcutsOpen(false);
        setLeftDrawerOpen(false);
        setRightDrawerOpen(false);
        dispatch(clearSelection());
        return;
      }

      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSave();
        return;
      }

      if (mod && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        dispatch(setZoom(Number((zoom + 0.1).toFixed(2))));
        return;
      }
      if (mod && e.key === '-') {
        e.preventDefault();
        dispatch(setZoom(Number((zoom - 0.1).toFixed(2))));
        return;
      }
      if (mod && e.key === '0') {
        e.preventDefault();
        dispatch(setZoom(1));
        dispatch(setPan({ x: 0, y: 0 }));
        return;
      }
      if (mod && e.key === '1') {
        e.preventDefault();
        handleFitScreen();
        return;
      }

      if (previewMode) return;

      if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        dispatch(undo());
      } else if (
        (mod && e.key.toLowerCase() === 'z' && e.shiftKey) ||
        (mod && e.key.toLowerCase() === 'y')
      ) {
        e.preventDefault();
        dispatch(redo());
      } else if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        dispatch(duplicateSelected());
      } else if (mod && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        dispatch(selectAllElements());
      } else if (mod && e.key === ']' && selectedIds.length === 1) {
        e.preventDefault();
        dispatch(reorderLayer({ id: selectedIds[0], direction: 'forward' }));
      } else if (mod && e.key === '[' && selectedIds.length === 1) {
        e.preventDefault();
        dispatch(reorderLayer({ id: selectedIds[0], direction: 'backward' }));
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIds.length > 0) {
        e.preventDefault();
        dispatch(deleteElements(selectedIds));
      } else if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) &&
        selectedIds.length > 0
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 16 : 2;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        dispatch(nudgeSelected({ dx, dy }));
      }
    };

    const onKeyUp = (e) => {
      if (e.code === 'Space') setSpacePressed(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    dispatch,
    editingTextId,
    previewMode,
    selectedIds,
    spacePressed,
    handleSave,
    zoom,
    handleFitScreen,
  ]);

  if (loading && board?._id !== boardId) {
    return (
      <div className="flex h-screen items-center justify-center bg-[var(--color-canvas)]">
        <Spinner size="lg" tone="accent" label="Loading vision board editor" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex h-screen items-center justify-center bg-[var(--color-canvas)] p-6">
        <div className="w-full max-w-md">
          <ErrorState
            title="Could not open editor"
            message={loadError}
            retryLabel="Back to My Boards"
            onRetry={() => navigate('/boards')}
          />
        </div>
      </div>
    );
  }

  const handleAddImagesFromPicker = (assets) => {
    setMediaPickerOpen(false);
    setLeftDrawerOpen(false);
    assets.forEach((asset, index) => {
      const el = createImageElementFromAsset(asset, canvasSettings, elements.length + index);
      dispatch(addElement(el));
    });
  };

  const handleSelectBgFromPicker = (assets) => {
    setBgPickerOpen(false);
    const asset = assets[0];
    if (!asset) return;
    dispatch(
      updateCanvasSettings({
        backgroundType: 'image',
        backgroundImageAssetId: asset._id,
        backgroundImageUrl: asset.previewUrl || asset.secureUrl,
      })
    );
  };

  const sidebarProps = {
    activePanel,
    onSelectPanel: (panel) => dispatch(setActivePanel(panel)),
    elements,
    selectedIds,
    themes,
    canvasSettings,
    onOpenMediaPicker: () => setMediaPickerOpen(true),
    onOpenBgPicker: () => setBgPickerOpen(true),
    onAddText: (preset) => {
      const el = createTextElementFromPreset(preset, canvasSettings, elements.length);
      dispatch(addElement(el));
      setLeftDrawerOpen(false);
    },
    onAddShape: (spec) => {
      const el = createShapeElement(spec, canvasSettings, elements.length);
      dispatch(addElement(el));
      setLeftDrawerOpen(false);
    },
    onAddSticker: (sticker) => {
      const el = createStickerElement(sticker, canvasSettings, elements.length);
      dispatch(addElement(el));
      setLeftDrawerOpen(false);
    },
    onUpdateCanvas: (patch) => dispatch(updateCanvasSettings(patch)),
    onSelectElement: (id) => dispatch(selectElements([id])),
    onToggleLock: (el) => dispatch(updateElement({ id: el.id, patch: { locked: !el.locked } })),
    onToggleHidden: (el) => dispatch(updateElement({ id: el.id, patch: { hidden: !el.hidden } })),
    onMoveLayer: (id, direction) => dispatch(reorderLayer({ id, direction })),
    onReorderLayerIndex: (fromIndex, toIndex) => dispatch(moveLayerToIndex({ fromIndex, toIndex })),
    onDeleteElement: (id) => dispatch(deleteElements([id])),
    onLinkThemeToSelected: (themeId) => {
      if (selectedIds.length === 1) {
        dispatch(updateElement({ id: selectedIds[0], patch: { themeId } }));
        notification.success('Linked goal to selected element.', 'Goal linked');
      }
    },
    designSettings,
    onApplyPalette: (palette, scope) => {
      const resolved =
        typeof palette === 'string' ? COLOR_PALETTES.find((p) => p.id === palette) : palette;
      if (!resolved) return;
      dispatch(applyPalette({ palette: resolved, scope }));
      notification.info(
        scope === 'selected'
          ? `Applied "${resolved.name}" to selected elements.`
          : `Applied "${resolved.name}" palette to board.`,
        'Palette updated'
      );
    },
    onApplyTypography: (pairing, scope) => {
      const resolved =
        typeof pairing === 'string' ? TYPOGRAPHY_PAIRINGS.find((t) => t.id === pairing) : pairing;
      if (!resolved) return;
      dispatch(applyTypography({ pairing: resolved, scope }));
      notification.info(`Applied "${resolved.name}" typography.`, 'Typography updated');
    },
    onApplyLayout: (presetId) => {
      dispatch(applyLayoutPreset({ presetId }));
      notification.info('Applied layout preset (press Cmd/Ctrl+Z to undo).', 'Layout updated');
    },
    onSelectTemplate: (template) => setPendingTemplate(template),
    onOpenSaveAsTemplate: () => setSaveTemplateOpen(true),
    boardId,
    boardTitle: board?.title || '',
    selectedElement: selectedElements.length === 1 ? selectedElements[0] : null,
    onInsertAiText: (text, fontSize = 22) => {
      const clean = text?.trim();
      if (!clean) return;
      const preset = {
        label: clean.slice(0, 22),
        sample: clean,
        width: 420,
        height: fontSize >= 36 ? 96 : 120,
        styles: {
          fontFamily: designSettings?.fontFamily || 'Poppins',
          fontSize,
          fontWeight: fontSize >= 36 ? 800 : 600,
          color: '#1C1917',
          textAlign: 'left',
        },
      };
      const el = createTextElementFromPreset(preset, canvasSettings, elements.length);
      el.metadata = { ...(el.metadata || {}), aiGenerated: true };
      dispatch(addElement(el));
      notification.success('Inserted AI text onto your canvas. Autosaving…', 'Text added');
    },
    onReplaceSelectedAiText: (text) => {
      const target = selectedElements.length === 1 ? selectedElements[0] : null;
      if (!target || target.type !== 'text' || !text?.trim()) return;
      dispatch(
        updateElement({
          id: target.id,
          patch: { content: { text: text.trim() }, metadata: { aiGenerated: true } },
        })
      );
      notification.success('Updated selected text element. Autosaving…', 'Text updated');
    },
    onUpdateBoardMeta: async (patch) => {
      try {
        const res = await updateBoardRequest(boardId, {
          ...patch,
          expectedRevision: serverVersion,
        });
        if (res?.data?.board) {
          dispatch(syncBoardMetadata(res.data.board));
        }
        notification.success('Board details saved.', 'Saved');
      } catch (err) {
        notification.error(err?.message || 'Could not update board details.', 'Update failed');
      }
    },
    onApplyTemplateById: async (templateId) => {
      try {
        const res = await getTemplateByIdRequest(templateId);
        if (res?.data?.template) {
          setPendingTemplate(res.data.template);
        }
      } catch {
        notification.error('Could not load the recommended template.', 'Template unavailable');
      }
    },
  };

  const handleApplyPendingTemplate = (mode) => {
    if (!pendingTemplate) return;
    dispatch(applyTemplateDocument({ template: pendingTemplate, mode }));
    const name = pendingTemplate.name;
    setPendingTemplate(null);
    setLeftDrawerOpen(false);
    notification.success(
      mode === 'replace'
        ? `Replaced canvas with "${name}". Use Undo if you change your mind.`
        : `Added elements from "${name}" to your board.`,
      'Template applied'
    );
  };

  const handleSaveAsTemplate = async (meta) => {
    setSavingTemplate(true);
    const result = await dispatch(
      createPersonalTemplate({
        ...meta,
        canvasSettings: {
          width: canvasSettings.width,
          height: canvasSettings.height,
          backgroundColor: canvasSettings.backgroundColor,
          backgroundType: canvasSettings.backgroundType,
          backgroundImageAssetId: canvasSettings.backgroundImageAssetId,
          backgroundOpacity: canvasSettings.backgroundOpacity,
          showGrid: canvasSettings.showGrid,
          snapToGrid: canvasSettings.snapToGrid,
          gridSize: canvasSettings.gridSize,
        },
        designSettings,
        elements: elements.map((el) => ({
          id: el.id,
          type: el.type,
          x: Math.round(el.x),
          y: Math.round(el.y),
          width: Math.max(1, Math.round(el.width)),
          height: Math.max(1, Math.round(el.height)),
          rotation: el.rotation || 0,
          zIndex: el.zIndex ?? 0,
          opacity: el.opacity ?? 1,
          locked: Boolean(el.locked),
          hidden: Boolean(el.hidden),
          content: {
            text: el.content?.text ?? '',
            caption: el.content?.caption ?? '',
            url: '',
            alt: el.content?.alt ?? '',
            fit: el.content?.fit || 'cover',
            shapeKind: el.content?.shapeKind ?? null,
            stickerKey: el.content?.stickerKey ?? null,
          },
          assetId: meta.includeOwnedImages && el.type === 'image' ? el.assetId || null : null,
          themeId: null,
          styles: el.styles || {},
          metadata: el.metadata || {},
        })),
      })
    );
    setSavingTemplate(false);
    if (createPersonalTemplate.fulfilled.match(result)) {
      setSaveTemplateOpen(false);
      notification.success(`Saved "${result.payload.name}" to My Templates.`, 'Template saved');
      return {};
    }
    return { error: result.payload?.message || 'Unable to save personal template.' };
  };

  const propertiesProps = {
    selectedElements,
    canvasSettings,
    themes,
    onUpdateElement: (id, patch) => dispatch(updateElement({ id, patch })),
    onUpdateCanvas: (patch) => dispatch(updateCanvasSettings(patch)),
    onDuplicate: () => dispatch(duplicateSelected()),
    onDelete: () => dispatch(deleteElements(selectedIds)),
    onMoveLayer: (id, direction) => dispatch(reorderLayer({ id, direction })),
    onOpenAiAssist: ({ feature, elementId, context }) =>
      setAiAssist({
        open: true,
        feature,
        elementId,
        context: { ...(context || {}), boardId },
      }),
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[var(--color-canvas)] text-[var(--color-ink)]">
      <EditorToolbar
        boardTitle={board?.title}
        saveStatus={saveStatus}
        lastSavedAt={lastSavedAt}
        saving={saving}
        canUndo={past.length > 0}
        canRedo={future.length > 0}
        zoom={zoom}
        showGrid={Boolean(canvasSettings.showGrid)}
        snapToGrid={Boolean(canvasSettings.snapToGrid)}
        previewMode={previewMode}
        onBack={handleBackClick}
        onUndo={() => dispatch(undo())}
        onRedo={() => dispatch(redo())}
        onZoomIn={() => dispatch(setZoom(zoom + 0.1))}
        onZoomOut={() => dispatch(setZoom(zoom - 0.1))}
        onFitScreen={handleFitScreen}
        onResetZoom={() => {
          dispatch(setZoom(1));
          dispatch(setPan({ x: 0, y: 0 }));
        }}
        onToggleGrid={() => dispatch(updateCanvasSettings({ showGrid: !canvasSettings.showGrid }))}
        onToggleSnap={() =>
          dispatch(updateCanvasSettings({ snapToGrid: !canvasSettings.snapToGrid }))
        }
        onTogglePreview={() => {
          setEditingTextId(null);
          dispatch(setPreviewMode(!previewMode));
        }}
        onSave={handleSave}
        onRetrySave={handleRetrySave}
        onOpenConflict={() => setConflictModalOpen(true)}
        onOpenHistory={handleOpenHistory}
        onOpenExport={() => setExportOpen(true)}
        onOpenResizer={() => setResizerOpen(true)}
        onOpenCaptions={() => setCaptionOpen(true)}
        onOpenWebsite={() => setWebsiteOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onToggleLeftDrawer={() => setLeftDrawerOpen(true)}
        onToggleRightDrawer={() => setRightDrawerOpen(true)}
      />

      {pendingRecoveryDraft && !previewMode && (
        <DraftRecoveryBanner
          draft={pendingRecoveryDraft}
          onRecover={handleRecoverDraft}
          onDiscard={handleDiscardDraft}
        />
      )}

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Desktop Left Sidebar */}
        {!previewMode && (
          <div className="hidden lg:flex">
            <EditorSidebar
              {...sidebarProps}
              collapsed={sidebarCollapsed}
              onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
            />
          </div>
        )}

        {/* Interactive Canvas */}
        <EditorCanvas
          viewportRef={viewportRef}
          spacePressed={spacePressed}
          editingTextId={editingTextId}
          onEnterTextEdit={(id) => setEditingTextId(id)}
          onExitTextEdit={() => setEditingTextId(null)}
          onFitScreen={handleFitScreen}
        />

        {/* Desktop Right Properties Panel */}
        {!previewMode && (
          <div className="hidden xl:flex">
            <EditorPropertiesPanel
              {...propertiesProps}
              collapsed={rightPanelCollapsed}
              onToggleCollapse={() => setRightPanelCollapsed((c) => !c)}
            />
          </div>
        )}
      </div>

      {/* Tablet / Mobile Left Tools Drawer */}
      <Drawer
        open={leftDrawerOpen}
        onClose={() => setLeftDrawerOpen(false)}
        side="left"
        title="Editor Tools"
      >
        <EditorSidebar {...sidebarProps} inDrawer />
      </Drawer>

      {/* Tablet / Mobile Right Properties Drawer */}
      <Drawer
        open={rightDrawerOpen}
        onClose={() => setRightDrawerOpen(false)}
        side="right"
        title="Properties"
      >
        <EditorPropertiesPanel {...propertiesProps} inDrawer />
      </Drawer>

      {/* Media Library Picker for Canvas Images */}
      <MediaPickerModal
        open={mediaPickerOpen}
        multiple
        title="Add images to canvas"
        description="Choose one or more uploaded images to place on your vision board."
        confirmLabel="Add to canvas"
        onClose={() => setMediaPickerOpen(false)}
        onConfirm={handleAddImagesFromPicker}
      />

      {/* Media Library Picker for Canvas Background */}
      <MediaPickerModal
        open={bgPickerOpen}
        multiple={false}
        title="Choose background image"
        description="Select one image from your Media Library as the canvas background."
        confirmLabel="Set background"
        onClose={() => setBgPickerOpen(false)}
        onConfirm={handleSelectBgFromPicker}
      />

      {/* Keyboard Shortcuts Modal */}
      <Modal
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
        title="Keyboard shortcuts"
        description="Quick controls to keep editing effortless."
        size="md"
      >
        <ul className="divide-y divide-[var(--color-border)] text-sm">
          {SHORTCUTS.map(([keys, desc]) => (
            <li key={keys} className="flex items-center justify-between gap-4 py-2.5">
              <span className="text-[var(--color-muted)]">{desc}</span>
              <kbd className="rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-2 py-0.5 text-xs font-semibold text-[var(--color-ink)]">
                {keys}
              </kbd>
            </li>
          ))}
        </ul>
      </Modal>

      {/* Unsaved Changes Leave Confirmation */}
      <ConfirmDialog
        open={leaveConfirmOpen}
        onClose={() => setLeaveConfirmOpen(false)}
        onConfirm={() => {
          setLeaveConfirmOpen(false);
          navigate(`/boards/${boardId}`);
        }}
        title="Leave with unsaved changes?"
        description="You have unsaved edits on this vision board. Leaving now will discard changes since your last save."
        confirmLabel="Discard & leave"
      />

      {/* Apply Template Choice Modal (Replace vs Append) */}
      <Modal
        open={Boolean(pendingTemplate)}
        onClose={() => setPendingTemplate(null)}
        size="md"
        title={`Apply "${pendingTemplate?.name || 'Template'}"`}
        description="Choose whether to replace your current canvas arrangement or append the template elements."
        footer={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setPendingTemplate(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => handleApplyPendingTemplate('append')}
            >
              Add to canvas
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={() => handleApplyPendingTemplate('replace')}
            >
              Replace canvas
            </Button>
          </div>
        }
      >
        <div className="space-y-3 text-sm text-[var(--color-muted)]">
          <p>
            <strong className="text-[var(--color-ink)]">Add to canvas</strong> keeps all existing
            elements and appends the template with fresh element IDs.
          </p>
          <p>
            <strong className="text-[var(--color-ink)]">Replace canvas</strong> replaces the current
            canvas layout while preserving your board title, goals, and Media Library files.
            {isDirty
              ? ' Save your current changes first if you want to keep them on the server.'
              : ''}
          </p>
          <p className="rounded-[var(--radius-md)] bg-[var(--color-canvas)] p-2.5 text-xs">
            A checkpoint is saved in Revision History when you apply a template. You can also undo
            locally via Cmd/Ctrl+Z.
          </p>
        </div>
      </Modal>

      {/* Save Current Board as Personal Template */}
      <SaveAsTemplateModal
        open={saveTemplateOpen}
        mode="create"
        defaultName={board?.title || ''}
        loading={savingTemplate}
        onClose={() => setSaveTemplateOpen(false)}
        onSubmit={handleSaveAsTemplate}
      />

      {/* Conflict Resolution Modal */}
      <ConflictResolutionModal
        open={conflictModalOpen}
        conflictInfo={
          conflictInfo ||
          (pendingRecoveryDraft &&
          Number(pendingRecoveryDraft.baseVersion) !== Number(serverVersion)
            ? { serverVersion, expectedVersion: pendingRecoveryDraft.baseVersion }
            : null)
        }
        localVersion={
          pendingRecoveryDraft && Number(pendingRecoveryDraft.baseVersion) !== Number(serverVersion)
            ? pendingRecoveryDraft.baseVersion
            : serverVersion
        }
        loading={saving}
        onClose={() => setConflictModalOpen(false)}
        onLoadServerVersion={handleLoadServerVersion}
        onKeepLocalChanges={handleKeepLocalChanges}
        onReviewRevisions={() => {
          setConflictModalOpen(false);
          handleOpenHistory();
        }}
      />

      {/* Revision History Drawer */}
      <RevisionHistoryDrawer
        open={historyOpen}
        revisions={revisions}
        meta={revisionsMeta}
        currentVersion={serverVersion}
        loading={loadingRevisions}
        error={revisionsError}
        previewData={revisionPreview}
        loadingPreview={loadingRevisionPreview}
        restoring={restoringRevision}
        onClose={() => {
          setHistoryOpen(false);
          dispatch(clearRevisionPreview());
        }}
        onRetry={() => dispatch(fetchBoardRevisions({ boardId, page: 1, limit: 15 }))}
        onLoadMore={() =>
          dispatch(
            fetchBoardRevisions({
              boardId,
              page: (revisionsMeta?.page || 1) + 1,
              limit: 15,
            })
          )
        }
        onPreviewRevision={(revisionId) => dispatch(fetchRevisionPreview({ boardId, revisionId }))}
        onClearPreview={() => dispatch(clearRevisionPreview())}
        onRestoreRevision={handleRestoreRevision}
      />

      {/* Contextual AI Assist Modal (applies via Redux so undo/redo, autosave & revisions stay intact) */}
      {aiAssist.open && (
        <AIAssistModal
          open={aiAssist.open}
          feature={aiAssist.feature || 'generateCaptions'}
          context={aiAssist.context}
          onClose={() => setAiAssist({ open: false, feature: null, elementId: null, context: {} })}
          onAccept={(acceptedText) => {
            if (
              (aiAssist.feature === 'generateCaptions' ||
                aiAssist.feature === 'generateAffirmations') &&
              aiAssist.elementId &&
              typeof acceptedText === 'string' &&
              acceptedText.trim()
            ) {
              dispatch(
                updateElement({
                  id: aiAssist.elementId,
                  patch: { content: { text: acceptedText.trim() } },
                })
              );
              notification.success(
                'Applied AI suggestion to the selected text element. Use Undo anytime.',
                'Suggestion applied'
              );
            }
            setAiAssist({ open: false, feature: null, elementId: null, context: {} });
          }}
        />
      )}

      {/* Non-destructive Export Modal (PNG, JPG, Social, Wallpaper, Standalone HTML) */}
      {exportOpen && (
        <ExportModal
          open={exportOpen}
          boardTitle={board?.title}
          canvasSettings={canvasSettings}
          elements={elements}
          hasUnsavedConflict={saveStatus === 'conflict'}
          onFlushAutosave={
            isDirty && saveStatus !== 'conflict' && coordinatorRef.current
              ? () => coordinatorRef.current.flush('autosave')
              : undefined
          }
          onClose={() => setExportOpen(false)}
          onExportSuccess={(res) =>
            notification.success(`Exported ${res.filename}.`, 'Export complete')
          }
        />
      )}

      {/* Non-destructive AI-Powered Social Media Resizer */}
      {resizerOpen && (
        <SocialMediaResizer
          open={resizerOpen}
          boardId={boardId}
          boardTitle={board?.title}
          targetYear={board?.targetYear}
          canvasSettings={canvasSettings}
          elements={elements}
          onClose={() => setResizerOpen(false)}
          onExportSuccess={(res) =>
            notification.success(`Exported ${res.filename}.`, 'Social export complete')
          }
          onSavedAsNewBoard={(created) => {
            notification.success(
              `Saved resized copy "${created?.title || 'New board'}". Your original board is untouched.`,
              'New board created'
            );
          }}
        />
      )}
      {/* Non-destructive AI Social Caption Generator */}
      {captionOpen && (
        <CaptionGenerator
          open={captionOpen}
          boardId={boardId}
          boardTitle={board?.title}
          onClose={() => setCaptionOpen(false)}
          onNotify={(msg, isErr) => (isErr ? notification.error(msg) : notification.success(msg))}
        />
      )}

      {/* Non-destructive Board-to-Website Converter */}
      {websiteOpen && (
        <BoardWebsiteBuilder
          open={websiteOpen}
          boardId={boardId}
          boardTitle={board?.title}
          onClose={() => setWebsiteOpen(false)}
          onNotify={(msg, isErr) => (isErr ? notification.error(msg) : notification.success(msg))}
        />
      )}
    </div>
  );
}

export default VisionEditor;

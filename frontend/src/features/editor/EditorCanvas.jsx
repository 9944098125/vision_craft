import { useCallback, useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Maximize2, Minus, Plus } from 'lucide-react';
import {
  clearSelection,
  recordHistorySnapshot,
  selectElements,
  setPan,
  setZoom,
  toggleSelectElement,
  updateElement,
  updateElementSilent,
  updateElementsBulkSilent,
} from '@/store/slices/editorSlice';
import { CanvasElement } from './CanvasElement';
import { MIN_ELEMENT_SIZE } from './editorConstants';
import { computeSnapAndGuides } from './editorUtils';
import { cn } from '@/utils/cn';

export function EditorCanvas({
  viewportRef,
  spacePressed = false,
  editingTextId,
  onEnterTextEdit,
  onExitTextEdit,
  onFitScreen,
}) {
  const dispatch = useDispatch();
  const { canvasSettings, elements, selectedIds, zoom, pan, previewMode } = useSelector(
    (state) => state.editor
  );

  const [guides, setGuides] = useState([]);
  const [panning, setPanning] = useState(false);
  const gestureRef = useRef(null);
  const zoomPanRef = useRef({ zoom, pan });
  zoomPanRef.current = { zoom, pan };

  // Figma-style cursor-anchored wheel/pinch zoom + scroll pan inside the canvas viewport
  useEffect(() => {
    const vp = viewportRef?.current;
    if (!vp) return undefined;

    const handleWheel = (e) => {
      if (e.ctrlKey || e.metaKey) {
        // Pinch-to-zoom on trackpads or Ctrl/Cmd + mouse wheel
        e.preventDefault();
        const { zoom: curZoom, pan: curPan } = zoomPanRef.current;
        const rect = vp.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const factor = Math.exp(-e.deltaY * 0.0025);
        const nextZoom = Math.max(0.2, Math.min(2.5, Number((curZoom * factor).toFixed(3))));
        if (nextZoom === curZoom) return;

        const ratio = nextZoom / curZoom;
        const nextPanX = e.clientX - cx - (e.clientX - cx - curPan.x) * ratio;
        const nextPanY = e.clientY - cy - (e.clientY - cy - curPan.y) * ratio;

        dispatch(setZoom(nextZoom));
        dispatch(setPan({ x: nextPanX, y: nextPanY }));
      } else {
        // Two-finger trackpad scroll / regular wheel pans inside the viewport
        e.preventDefault();
        const { pan: curPan } = zoomPanRef.current;
        dispatch(
          setPan({
            x: curPan.x - e.deltaX,
            y: curPan.y - e.deltaY,
          })
        );
      }
    };

    vp.addEventListener('wheel', handleWheel, { passive: false });
    return () => vp.removeEventListener('wheel', handleWheel);
  }, [dispatch, viewportRef]);

  // Two-finger touch pinch zoom inside the canvas viewport
  const touchPinchRef = useRef(null);
  const handleTouchStart = (e) => {
    if (e.touches.length !== 2) return;
    const [a, b] = e.touches;
    touchPinchRef.current = {
      dist: Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY),
      midX: (a.clientX + b.clientX) / 2,
      midY: (a.clientY + b.clientY) / 2,
      startZoom: zoomPanRef.current.zoom,
      startPan: zoomPanRef.current.pan,
    };
  };
  const handleTouchMove = (e) => {
    const p = touchPinchRef.current;
    const vp = viewportRef?.current;
    if (!p || !vp || e.touches.length !== 2) return;
    e.preventDefault();
    const [a, b] = e.touches;
    const dist = Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY);
    const nextZoom = Math.max(
      0.2,
      Math.min(2.5, Number((p.startZoom * (dist / p.dist)).toFixed(3)))
    );
    const rect = vp.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const ratio = nextZoom / p.startZoom;
    dispatch(setZoom(nextZoom));
    dispatch(
      setPan({
        x: p.midX - cx - (p.midX - cx - p.startPan.x) * ratio,
        y: p.midY - cy - (p.midY - cy - p.startPan.y) * ratio,
      })
    );
  };
  const handleTouchEnd = () => {
    touchPinchRef.current = null;
  };

  const handleBackgroundPointerDown = (e) => {
    if (previewMode) return;
    if (spacePressed || e.button === 1) {
      e.preventDefault();
      setPanning(true);
      gestureRef.current = {
        mode: 'pan',
        startClientX: e.clientX,
        startClientY: e.clientY,
        startPanX: pan.x,
        startPanY: pan.y,
      };
      return;
    }

    if (e.target === e.currentTarget || e.target.dataset?.canvasSurface === 'true') {
      onExitTextEdit?.();
      dispatch(clearSelection());
    }
  };

  const handleSelect = useCallback(
    (id, shiftKey) => {
      if (editingTextId && editingTextId !== id) {
        onExitTextEdit?.();
      }
      if (shiftKey) {
        dispatch(toggleSelectElement(id));
      } else if (!selectedIds.includes(id)) {
        dispatch(selectElements([id]));
      }
    },
    [dispatch, selectedIds, editingTextId, onExitTextEdit]
  );

  const handleStartDrag = useCallback(
    (e, element) => {
      if (previewMode || element.locked) return;
      const activeIds = selectedIds.includes(element.id) ? selectedIds : [element.id];
      const movingItems = elements
        .filter((el) => activeIds.includes(el.id) && !el.locked)
        .map((el) => ({
          id: el.id,
          startX: el.x,
          startY: el.y,
          width: el.width,
          height: el.height,
        }));

      if (!movingItems.length) return;
      dispatch(recordHistorySnapshot());
      gestureRef.current = {
        mode: 'drag',
        leadId: element.id,
        leadStartX: element.x,
        leadStartY: element.y,
        leadWidth: element.width,
        leadHeight: element.height,
        startClientX: e.clientX,
        startClientY: e.clientY,
        movingItems,
      };
    },
    [dispatch, previewMode, selectedIds, elements]
  );

  const handleStartResize = useCallback(
    (e, element, handleId) => {
      if (previewMode || element.locked) return;
      dispatch(recordHistorySnapshot());
      gestureRef.current = {
        mode: 'resize',
        id: element.id,
        handleId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startX: element.x,
        startY: element.y,
        startWidth: element.width,
        startHeight: element.height,
        aspectRatio: element.width / Math.max(1, element.height),
        isImage: element.type === 'image',
      };
    },
    [dispatch, previewMode]
  );

  const handleStartRotate = useCallback(
    (e, element) => {
      if (previewMode || element.locked) return;
      const elNode = viewportRef?.current?.querySelector(`[data-element-id="${element.id}"]`);
      if (!elNode) return;
      const rect = elNode.getBoundingClientRect();
      dispatch(recordHistorySnapshot());
      gestureRef.current = {
        mode: 'rotate',
        id: element.id,
        centerX: rect.left + rect.width / 2,
        centerY: rect.top + rect.height / 2,
      };
    },
    [dispatch, previewMode, viewportRef]
  );

  const handleCommitText = useCallback(
    (id, text) => {
      dispatch(updateElement({ id, patch: { content: { text } } }));
    },
    [dispatch]
  );

  useEffect(() => {
    const handlePointerMove = (e) => {
      const g = gestureRef.current;
      if (!g) return;

      if (g.mode === 'pan') {
        dispatch(
          setPan({
            x: g.startPanX + (e.clientX - g.startClientX),
            y: g.startPanY + (e.clientY - g.startClientY),
          })
        );
        return;
      }

      if (g.mode === 'drag') {
        const rawDx = (e.clientX - g.startClientX) / zoom;
        const rawDy = (e.clientY - g.startClientY) / zoom;
        const snap = computeSnapAndGuides({
          movingIds: g.movingItems.map((m) => m.id),
          targetX: g.leadStartX + rawDx,
          targetY: g.leadStartY + rawDy,
          width: g.leadWidth,
          height: g.leadHeight,
          canvas: canvasSettings,
          elements,
          snapEnabled: canvasSettings.snapToGrid && !e.altKey,
          gridSize: canvasSettings.gridSize || 20,
        });

        const dx = snap.x - g.leadStartX;
        const dy = snap.y - g.leadStartY;
        setGuides(snap.guides);
        dispatch(
          updateElementsBulkSilent(
            g.movingItems.map((item) => ({
              id: item.id,
              patch: { x: Math.round(item.startX + dx), y: Math.round(item.startY + dy) },
            }))
          )
        );
        return;
      }

      if (g.mode === 'resize') {
        const dx = (e.clientX - g.startClientX) / zoom;
        const dy = (e.clientY - g.startClientY) / zoom;
        let { startX: x, startY: y, startWidth: width, startHeight: height } = g;

        if (g.handleId.includes('e')) width = Math.max(MIN_ELEMENT_SIZE, g.startWidth + dx);
        if (g.handleId.includes('s')) height = Math.max(MIN_ELEMENT_SIZE, g.startHeight + dy);
        if (g.handleId.includes('w')) {
          const nextW = Math.max(MIN_ELEMENT_SIZE, g.startWidth - dx);
          x = g.startX + (g.startWidth - nextW);
          width = nextW;
        }
        if (g.handleId.includes('n')) {
          const nextH = Math.max(MIN_ELEMENT_SIZE, g.startHeight - dy);
          y = g.startY + (g.startHeight - nextH);
          height = nextH;
        }

        const isCorner = g.handleId.length === 2;
        if (isCorner && e.shiftKey) {
          if (Math.abs(dx) >= Math.abs(dy)) {
            height = Math.max(MIN_ELEMENT_SIZE, width / g.aspectRatio);
          } else {
            width = Math.max(MIN_ELEMENT_SIZE, height * g.aspectRatio);
          }
        }

        dispatch(
          updateElementSilent({
            id: g.id,
            patch: {
              x: Math.round(x),
              y: Math.round(y),
              width: Math.round(width),
              height: Math.round(height),
            },
          })
        );
        return;
      }

      if (g.mode === 'rotate') {
        const angleRad = Math.atan2(e.clientY - g.centerY, e.clientX - g.centerX);
        let deg = Math.round((angleRad * 180) / Math.PI + 90);
        if (deg > 180) deg -= 360;
        if (e.shiftKey) {
          deg = Math.round(deg / 15) * 15;
        }
        dispatch(updateElementSilent({ id: g.id, patch: { rotation: deg } }));
      }
    };

    const handlePointerUp = () => {
      if (!gestureRef.current) return;
      gestureRef.current = null;
      setGuides([]);
      setPanning(false);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [dispatch, zoom, canvasSettings, elements]);

  const showDotGrid = !previewMode && canvasSettings.showGrid;
  const gridStep = canvasSettings.gridSize || 20;

  return (
    <div
      ref={viewportRef}
      onPointerDown={handleBackgroundPointerDown}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      data-canvas-surface="true"
      className={cn(
        'relative flex flex-1 items-center justify-center overflow-hidden bg-[#EAE6DE] p-6 sm:p-10',
        spacePressed && (panning ? 'cursor-grabbing' : 'cursor-grab')
      )}
    >
      <div
        data-canvas-surface="true"
        style={{
          transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
          transformOrigin: 'center center',
        }}
        className="transition-none"
      >
        <div
          id="visioncraft-editor-canvas"
          data-canvas-surface="true"
          style={{
            position: 'relative',
            width: `${canvasSettings.width}px`,
            height: `${canvasSettings.height}px`,
            backgroundColor: canvasSettings.backgroundColor || '#F7F5F0',
            backgroundImage: showDotGrid
              ? 'radial-gradient(rgba(28, 25, 23, 0.14) 1px, transparent 1px)'
              : 'none',
            backgroundSize: showDotGrid ? `${gridStep}px ${gridStep}px` : undefined,
          }}
          className={cn(
            'overflow-hidden rounded-[6px]',
            previewMode
              ? 'shadow-[0_24px_60px_rgba(28,25,23,0.16)]'
              : 'ring-1 ring-black/10 shadow-[0_18px_48px_rgba(28,25,23,0.12)]'
          )}
        >
          {/* Optional Background Image Layer */}
          {canvasSettings.backgroundType === 'image' && canvasSettings.backgroundImageUrl && (
            <img
              src={canvasSettings.backgroundImageUrl}
              alt="Canvas background"
              draggable={false}
              data-canvas-surface="true"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
              style={{ opacity: canvasSettings.backgroundOpacity ?? 1 }}
            />
          )}

          {/* Elements */}
          {elements.map((element) => (
            <CanvasElement
              key={element.id}
              element={element}
              selected={selectedIds.includes(element.id)}
              showHandles={selectedIds.length === 1 && selectedIds[0] === element.id}
              previewMode={previewMode}
              isEditingText={editingTextId === element.id}
              onSelect={handleSelect}
              onStartDrag={handleStartDrag}
              onStartResize={handleStartResize}
              onStartRotate={handleStartRotate}
              onEnterTextEdit={onEnterTextEdit}
              onCommitText={handleCommitText}
              onExitTextEdit={onExitTextEdit}
            />
          ))}

          {/* Live Alignment Guides (only rendered while snapping during drag) */}
          {!previewMode &&
            guides.map((guide, idx) =>
              guide.orientation === 'vertical' ? (
                <div
                  key={`v-${idx}`}
                  className="pointer-events-none absolute top-0 bottom-0 z-[9999] w-px bg-[var(--color-accent)]"
                  style={{ left: `${guide.position}px` }}
                />
              ) : (
                <div
                  key={`h-${idx}`}
                  className="pointer-events-none absolute right-0 left-0 z-[9999] h-px bg-[var(--color-accent)]"
                  style={{ top: `${guide.position}px` }}
                />
              )
            )}
        </div>
      </div>

      {/* Floating Figma-style Zoom Controls (bottom-left inside canvas viewport) */}
      <div
        className="absolute bottom-3 left-3 z-20 flex items-center gap-0.5 rounded-full border border-[var(--color-border)] bg-white/90 px-1.5 py-1 shadow-sm backdrop-blur-xs"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          aria-label="Canvas zoom out"
          title="Zoom out (Ctrl/Cmd -)"
          onClick={() => dispatch(setZoom(Number((zoom - 0.1).toFixed(2))))}
          className="vc-focus-ring flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-[var(--color-muted)] transition hover:bg-[var(--color-canvas)] hover:text-[var(--color-ink)]"
        >
          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Reset canvas zoom to 100%"
          title="Click to reset zoom to 100% (Ctrl/Cmd 0)"
          onClick={() => {
            dispatch(setZoom(1));
            dispatch(setPan({ x: 0, y: 0 }));
          }}
          className="vc-focus-ring min-w-[44px] cursor-pointer rounded-full px-1.5 py-0.5 text-center text-[11px] font-semibold text-[var(--color-ink)] tabular-nums transition hover:bg-[var(--color-canvas)]"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          type="button"
          aria-label="Canvas zoom in"
          title="Zoom in (Ctrl/Cmd +)"
          onClick={() => dispatch(setZoom(Number((zoom + 0.1).toFixed(2))))}
          className="vc-focus-ring flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-[var(--color-muted)] transition hover:bg-[var(--color-canvas)] hover:text-[var(--color-ink)]"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        {onFitScreen && (
          <button
            type="button"
            aria-label="Fit canvas to viewport"
            title="Fit to screen (Ctrl/Cmd 1)"
            onClick={onFitScreen}
            className="vc-focus-ring ml-0.5 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border-l border-[var(--color-border)] pl-1 text-[var(--color-muted)] transition hover:bg-[var(--color-canvas)] hover:text-[var(--color-ink)]"
          >
            <Maximize2 className="h-3 w-3" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Subtle Canvas Size Indicator */}
      {!previewMode && (
        <div className="pointer-events-none absolute right-3 bottom-3 rounded-full bg-white/85 px-2.5 py-1 text-[11px] font-medium text-[var(--color-muted)] shadow-xs backdrop-blur-xs tabular-nums">
          {canvasSettings.width} &times; {canvasSettings.height} px
        </div>
      )}
    </div>
  );
}

export default EditorCanvas;

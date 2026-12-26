/**
 * Centralized autosave timing & retry constants.
 */
export const AUTOSAVE_DEBOUNCE_MS = 1200;
export const AUTOSAVE_MAX_RETRIES = 3;
export const AUTOSAVE_BASE_RETRY_DELAY_MS = 1000;

/**
 * Computes a deterministic JSON signature for dirty-state detection so undo/redo
 * back to the last persisted state restores `saved` cleanly without redundant saves.
 */
export function computeDocumentSignature(canvasSettings, designSettings, elements) {
  if (!canvasSettings) return '';
  return JSON.stringify({
    c: {
      w: Math.round(canvasSettings.width || 1600),
      h: Math.round(canvasSettings.height || 1200),
      bg: String(canvasSettings.backgroundColor || '#f7f5f0').toLowerCase(),
      bt: canvasSettings.backgroundType || 'color',
      bi: canvasSettings.backgroundImageAssetId || null,
      bo: canvasSettings.backgroundOpacity ?? 1,
      g: Boolean(canvasSettings.showGrid),
      s: Boolean(canvasSettings.snapToGrid),
      gs: Math.round(canvasSettings.gridSize || 20),
    },
    d: designSettings || {},
    e: (elements || []).map((el) => ({
      id: el.id,
      t: el.type,
      x: Math.round(el.x || 0),
      y: Math.round(el.y || 0),
      w: Math.round(el.width || 0),
      h: Math.round(el.height || 0),
      r: Number(el.rotation || 0),
      z: el.zIndex ?? 0,
      o: el.opacity ?? 1,
      l: Boolean(el.locked),
      hi: Boolean(el.hidden),
      a: el.assetId || null,
      th: el.themeId || null,
      ct: {
        tx: el.content?.text ?? '',
        al: el.content?.alt ?? '',
        f: el.content?.fit || 'cover',
        sh: el.content?.shapeKind ?? null,
        st: el.content?.stickerKey ?? null,
      },
      st: el.styles || {},
    })),
  });
}

function isPermanentError(error) {
  const status = error?.status ?? error?.response?.status;
  return (
    status === 400 ||
    status === 401 ||
    status === 403 ||
    status === 404 ||
    status === 409 ||
    status === 422
  );
}

/**
 * Serialized single-flight autosave queue with debounce, exponential backoff + jitter retry,
 * coalescing of rapid edits, and safe flush/cancel hooks.
 * No timers or promises are stored inside Redux state.
 */
export function createAutosaveCoordinator({
  saveFn,
  isOnlineFn = () => (typeof navigator === 'undefined' ? true : navigator.onLine),
  onStatusChange,
  debounceMs = AUTOSAVE_DEBOUNCE_MS,
  maxRetries = AUTOSAVE_MAX_RETRIES,
  baseRetryDelayMs = AUTOSAVE_BASE_RETRY_DELAY_MS,
}) {
  let debounceTimer = null;
  let retryTimer = null;
  let inFlight = false;
  let pendingRun = false;
  let retryCount = 0;
  let cancelled = false;
  let pendingSource = 'autosave';

  const clearTimers = () => {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
  };

  const execute = async (source = pendingSource) => {
    if (cancelled) return { skipped: true };

    if (!isOnlineFn()) {
      onStatusChange?.('offline');
      return { offline: true };
    }

    if (inFlight) {
      pendingRun = true;
      pendingSource = source === 'manual_save' ? 'manual_save' : pendingSource;
      return { queued: true };
    }

    inFlight = true;
    pendingRun = false;
    let lastResult = null;

    try {
      lastResult = await saveFn({ saveSource: source });
      if (cancelled) return { cancelled: true };

      if (lastResult?.conflict) {
        retryCount = 0;
        clearTimers();
        return lastResult;
      }

      if (lastResult?.error) {
        if (!isPermanentError(lastResult.error) && retryCount < maxRetries && isOnlineFn()) {
          retryCount += 1;
          const jitter = Math.floor(Math.random() * 250);
          const delay = baseRetryDelayMs * 2 ** (retryCount - 1) + jitter;
          retryTimer = setTimeout(() => {
            retryTimer = null;
            execute('autosave');
          }, delay);
        }
        return lastResult;
      }

      retryCount = 0;
      return lastResult;
    } finally {
      inFlight = false;
      if (pendingRun && !cancelled && !lastResult?.conflict && isOnlineFn()) {
        const nextSource = pendingSource;
        pendingSource = 'autosave';
        execute(nextSource);
      }
    }
  };

  return {
    schedule(source = 'autosave') {
      if (cancelled) return;
      pendingSource = source;
      if (retryTimer) {
        clearTimeout(retryTimer);
        retryTimer = null;
      }
      if (!isOnlineFn()) {
        onStatusChange?.('offline');
        return;
      }
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        debounceTimer = null;
        execute(pendingSource);
      }, debounceMs);
    },
    async flush(source = 'manual_save') {
      clearTimers();
      retryCount = 0;
      return execute(source);
    },
    retryNow() {
      clearTimers();
      retryCount = 0;
      return execute('autosave');
    },
    cancel() {
      cancelled = true;
      clearTimers();
      pendingRun = false;
    },
    resetRetries() {
      retryCount = 0;
    },
    isBusy() {
      return inFlight || Boolean(debounceTimer) || pendingRun;
    },
  };
}

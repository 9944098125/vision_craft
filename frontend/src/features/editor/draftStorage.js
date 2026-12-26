const DRAFT_PREFIX = 'vc_draft_v1';

/**
 * Per-user and per-board local recovery draft storage.
 * Stores structured editor documents only (never auth tokens, secrets, or base64 binaries).
 * Gracefully tolerates storage quota errors, private browsing restrictions, and corrupt JSON.
 */
function buildDraftKey(userId, boardId) {
  return `${DRAFT_PREFIX}:${userId}:${boardId}`;
}

export function saveRecoveryDraft({ userId, boardId, baseVersion, payload }) {
  if (!userId || !boardId || !payload) return false;
  try {
    const key = buildDraftKey(userId, boardId);
    const record = {
      schemaVersion: 1,
      userId: String(userId),
      boardId: String(boardId),
      baseVersion: Number(baseVersion) || 1,
      updatedAt: new Date().toISOString(),
      document: {
        canvasSettings: payload.canvasSettings,
        designSettings: payload.designSettings || {},
        elements: (payload.elements || []).map((el) => ({
          ...el,
          content: {
            ...(el.content || {}),
            url: el.type === 'image' ? '' : el.content?.url || '',
          },
        })),
      },
    };
    window.localStorage.setItem(key, JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
}

export function loadRecoveryDraft({ userId, boardId }) {
  if (!userId || !boardId) return null;
  try {
    const key = buildDraftKey(userId, boardId);
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);

    // Strictly verify ownership & board match before returning
    if (
      !parsed ||
      parsed.schemaVersion !== 1 ||
      String(parsed.userId) !== String(userId) ||
      String(parsed.boardId) !== String(boardId) ||
      !parsed.document?.canvasSettings ||
      !Array.isArray(parsed.document?.elements)
    ) {
      window.localStorage.removeItem(key);
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

export function clearRecoveryDraft({ userId, boardId }) {
  if (!userId || !boardId) return;
  try {
    window.localStorage.removeItem(buildDraftKey(userId, boardId));
  } catch {
    // Ignore storage access errors
  }
}

export function clearUserRecoveryDrafts(userId) {
  if (!userId) return;
  try {
    const prefix = `${DRAFT_PREFIX}:${userId}:`;
    const toRemove = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith(prefix)) {
        toRemove.push(key);
      }
    }
    for (const key of toRemove) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access errors
  }
}

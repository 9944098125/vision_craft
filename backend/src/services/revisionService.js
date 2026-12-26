import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { AUTOSAVE_REVISION_INTERVAL_MS, MAX_REVISIONS_PER_BOARD } from '../constants/domain.js';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { BoardRevision, MediaAsset, VisionBoard, VisionTheme } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { buildPaginationResult, parsePagination } from '../utils/pagination.js';

const ASSET_SELECT_FIELDS =
  'originalName displayName secureUrl thumbnailUrl previewUrl format dimensions size altText isFavorite';

function canonicalizeObject(obj = {}) {
  const out = {};
  for (const key of Object.keys(obj).sort()) {
    const val = obj[key];
    if (val === undefined || val === null || val === '') continue;
    out[key] = val;
  }
  return out;
}

export function computeDocumentHash({ canvasSettings, designSettings, elements }) {
  const canonical = JSON.stringify({
    canvasSettings: {
      width: canvasSettings?.width ?? 1600,
      height: canvasSettings?.height ?? 1200,
      backgroundColor: String(canvasSettings?.backgroundColor || '#f7f5f0').toLowerCase(),
      backgroundType: canvasSettings?.backgroundType || 'color',
      backgroundImageAssetId: canvasSettings?.backgroundImageAssetId
        ? String(canvasSettings.backgroundImageAssetId)
        : null,
      backgroundOpacity: canvasSettings?.backgroundOpacity ?? 1,
      showGrid: Boolean(canvasSettings?.showGrid),
      snapToGrid: Boolean(canvasSettings?.snapToGrid),
      gridSize: canvasSettings?.gridSize ?? 20,
    },
    designSettings: canonicalizeObject(designSettings || {}),
    elements: (elements || []).map((el) => ({
      id: el.id,
      type: el.type,
      x: Math.round(el.x || 0),
      y: Math.round(el.y || 0),
      width: Math.round(el.width || 0),
      height: Math.round(el.height || 0),
      rotation: Number(el.rotation || 0),
      zIndex: el.zIndex ?? 0,
      opacity: el.opacity ?? 1,
      locked: Boolean(el.locked),
      hidden: Boolean(el.hidden),
      assetId: el.assetId ? String(el.assetId) : null,
      themeId: el.themeId ? String(el.themeId) : null,
      content: canonicalizeObject({
        text: el.content?.text,
        caption: el.content?.caption,
        alt: el.content?.alt,
        fit: el.content?.fit || 'cover',
        shapeKind: el.content?.shapeKind,
        stickerKey: el.content?.stickerKey,
      }),
      styles: canonicalizeObject({
        color: el.styles?.color,
        backgroundColor: el.styles?.backgroundColor,
        borderColor: el.styles?.borderColor,
        borderWidth: el.styles?.borderWidth ?? 0,
        borderRadius: el.styles?.borderRadius ?? 0,
        fontFamily: el.styles?.fontFamily || 'Poppins',
        fontSize: el.styles?.fontSize ?? 16,
        fontWeight: el.styles?.fontWeight ?? 600,
        textAlign: el.styles?.textAlign || 'left',
        lineHeight: el.styles?.lineHeight ?? 1.4,
        letterSpacing: el.styles?.letterSpacing ?? 0,
        padding: el.styles?.padding ?? 0,
        shadow: el.styles?.shadow || 'none',
      }),
      metadata: canonicalizeObject({
        label: el.metadata?.label,
        aiGenerated: Boolean(el.metadata?.aiGenerated),
      }),
    })),
  });
  return crypto.createHash('sha256').update(canonical).digest('hex');
}

function toPlainSnapshot(doc) {
  const canvas = doc.canvasSettings?.toObject
    ? doc.canvasSettings.toObject()
    : { ...(doc.canvasSettings || {}) };
  const design = doc.designSettings?.toObject
    ? doc.designSettings.toObject()
    : { ...(doc.designSettings || {}) };
  const elements = (doc.elements || []).map((el) => (el.toObject ? el.toObject() : { ...el }));
  return {
    canvasSettings: canvas,
    designSettings: design,
    elements,
  };
}

/**
 * Enforces `MAX_REVISIONS_PER_BOARD` retention per board without ever touching the active board.
 */
export async function pruneOldRevisions({ boardId, ownerId, maxKeep = MAX_REVISIONS_PER_BOARD }) {
  const excess = await BoardRevision.find({ board: boardId, owner: ownerId })
    .sort({ revisionNumber: -1 })
    .skip(maxKeep)
    .select('_id')
    .lean();

  if (excess.length > 0) {
    await BoardRevision.deleteMany({
      _id: { $in: excess.map((r) => r._id) },
      board: boardId,
      owner: ownerId,
    });
  }
}

/**
 * Creates a server-side revision checkpoint honoring deduplication and autosave throttling.
 */
export async function createRevisionIfNeeded({
  boardId,
  ownerId,
  documentVersion,
  snapshot,
  source = 'manual_save',
  summary = '',
  forceCreate = false,
  session = null,
}) {
  const hash = computeDocumentHash(snapshot);

  const query = BoardRevision.findOne({ board: boardId, owner: ownerId })
    .sort({ revisionNumber: -1 })
    .select('revisionNumber documentHash source createdAt')
    .lean();
  const latest = session ? await query.session(session) : await query;

  // Never create duplicate snapshots for unchanged content
  if (latest && latest.documentHash === hash) {
    return null;
  }

  // Group frequent autosaves into meaningful revision intervals
  if (
    !forceCreate &&
    source === 'autosave' &&
    latest &&
    latest.source === 'autosave' &&
    Date.now() - new Date(latest.createdAt).getTime() < AUTOSAVE_REVISION_INTERVAL_MS
  ) {
    return null;
  }

  const nextRevisionNumber = (latest?.revisionNumber || 0) + 1;
  const payload = {
    board: boardId,
    owner: ownerId,
    revisionNumber: nextRevisionNumber,
    documentVersion,
    source,
    summary: summary || defaultSummaryForSource(source, snapshot.elements.length),
    elementCount: snapshot.elements.length,
    documentHash: hash,
    snapshot,
  };

  let created;
  if (session) {
    [created] = await BoardRevision.create([payload], { session });
  } else {
    created = await BoardRevision.create(payload);
    // Keep retention bounded outside transaction
    await pruneOldRevisions({ boardId, ownerId }).catch(() => {});
  }
  return created;
}

function defaultSummaryForSource(source, elementCount) {
  const countLabel = `${elementCount} ${elementCount === 1 ? 'element' : 'elements'}`;
  switch (source) {
    case 'autosave':
      return `Autosaved (${countLabel})`;
    case 'template_apply':
      return `Applied template (${countLabel})`;
    case 'conflict_resolution':
      return `Resolved conflict (${countLabel})`;
    case 'restore':
      return `Restored revision (${countLabel})`;
    case 'checkpoint':
      return `Safety checkpoint (${countLabel})`;
    default:
      return `Manual save (${countLabel})`;
  }
}

export async function listBoardRevisions({ boardId, ownerId, query }) {
  const board = await VisionBoard.findOne({
    _id: boardId,
    owner: ownerId,
    status: { $ne: 'deleted' },
  })
    .select('_id revision')
    .lean();

  if (!board) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Vision board not found', [], ERROR_CODES.NOT_FOUND);
  }

  const { page, limit, skip } = parsePagination({ page: query.page, limit: query.limit });
  const sortDir = query.sort === 'oldest' ? 1 : -1;

  const [items, totalItems] = await Promise.all([
    BoardRevision.find({ board: board._id, owner: ownerId })
      .sort({ revisionNumber: sortDir })
      .skip(skip)
      .limit(limit)
      .select('-snapshot -documentHash')
      .lean(),
    BoardRevision.countDocuments({ board: board._id, owner: ownerId }),
  ]);

  const result = buildPaginationResult({ items, page, limit, totalItems });
  return {
    ...result,
    currentVersion: board.revision,
  };
}

async function hydrateSnapshot(snapshot, boardId, ownerId) {
  const canvas = snapshot.canvasSettings || {};
  const elements = snapshot.elements || [];

  const assetIds = [
    ...new Set(
      [
        canvas.backgroundImageAssetId ? String(canvas.backgroundImageAssetId) : null,
        ...elements
          .filter((el) => el.type === 'image' && el.assetId)
          .map((el) => String(el.assetId)),
      ].filter(Boolean)
    ),
  ];

  const themeIds = [
    ...new Set(elements.map((el) => (el.themeId ? String(el.themeId) : null)).filter(Boolean)),
  ];

  const [assets, themes] = await Promise.all([
    assetIds.length > 0
      ? MediaAsset.find({ _id: { $in: assetIds }, owner: ownerId, deleteStatus: 'active' })
          .select(ASSET_SELECT_FIELDS)
          .lean()
      : [],
    themeIds.length > 0
      ? VisionTheme.find({ _id: { $in: themeIds }, board: boardId, owner: ownerId })
          .select('_id')
          .lean()
      : [],
  ]);

  const assetMap = new Map(assets.map((a) => [String(a._id), a]));
  const validThemeIds = new Set(themes.map((t) => String(t._id)));
  let removedAssetCount = 0;

  const hydratedElements = elements.map((el) => {
    const safeThemeId = el.themeId && validThemeIds.has(String(el.themeId)) ? el.themeId : null;
    if (el.type !== 'image') {
      return { ...el, themeId: safeThemeId };
    }
    const asset = el.assetId ? assetMap.get(String(el.assetId)) : null;
    if (asset) {
      return {
        ...el,
        themeId: safeThemeId,
        content: {
          ...(el.content || {}),
          url: asset.previewUrl || asset.secureUrl,
          fit: el.content?.fit || 'cover',
        },
        metadata: { ...(el.metadata || {}), assetRemoved: false },
      };
    }
    if (el.assetId) removedAssetCount += 1;
    return {
      ...el,
      themeId: safeThemeId,
      assetId: asset ? el.assetId : null,
      content: { ...(el.content || {}), url: '', fit: el.content?.fit || 'cover' },
      metadata: { ...(el.metadata || {}), assetRemoved: Boolean(el.assetId) },
    };
  });

  const bgAsset = canvas.backgroundImageAssetId
    ? assetMap.get(String(canvas.backgroundImageAssetId)) || null
    : null;
  if (canvas.backgroundImageAssetId && !bgAsset) removedAssetCount += 1;

  return {
    canvasSettings: {
      width: canvas.width ?? 1600,
      height: canvas.height ?? 1200,
      backgroundColor: canvas.backgroundColor || '#F7F5F0',
      backgroundType: bgAsset ? 'image' : 'color',
      backgroundImageAssetId: bgAsset ? canvas.backgroundImageAssetId : null,
      backgroundImageUrl: bgAsset ? bgAsset.previewUrl || bgAsset.secureUrl : null,
      backgroundOpacity: canvas.backgroundOpacity ?? 1,
      showGrid: canvas.showGrid ?? true,
      snapToGrid: canvas.snapToGrid ?? true,
      gridSize: canvas.gridSize ?? 20,
    },
    designSettings: snapshot.designSettings || {},
    elements: hydratedElements,
    removedAssetCount,
  };
}

export async function getBoardRevisionDetail({ boardId, revisionId, ownerId }) {
  const board = await VisionBoard.findOne({
    _id: boardId,
    owner: ownerId,
    status: { $ne: 'deleted' },
  })
    .select('_id revision title')
    .lean();

  if (!board) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Vision board not found', [], ERROR_CODES.NOT_FOUND);
  }

  const rev = await BoardRevision.findOne({
    _id: revisionId,
    board: board._id,
    owner: ownerId,
  }).lean();

  if (!rev) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Revision not found', [], ERROR_CODES.NOT_FOUND);
  }

  const hydrated = await hydrateSnapshot(rev.snapshot || {}, board._id, ownerId);

  return {
    revision: {
      _id: rev._id,
      board: rev.board,
      revisionNumber: rev.revisionNumber,
      documentVersion: rev.documentVersion,
      source: rev.source,
      summary: rev.summary,
      elementCount: rev.elementCount,
      createdAt: rev.createdAt,
    },
    snapshot: hydrated,
    currentVersion: board.revision,
    removedAssetCount: hydrated.removedAssetCount,
  };
}

export async function restoreBoardRevision({
  boardId,
  revisionId,
  ownerId,
  expectedVersion,
  hydrateBoardFn,
}) {
  const board = await VisionBoard.findOne({
    _id: boardId,
    owner: ownerId,
    status: { $ne: 'deleted' },
  });

  if (!board) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Vision board not found', [], ERROR_CODES.NOT_FOUND);
  }

  if (board.revision !== expectedVersion) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      'This board was updated elsewhere before the revision could be restored.',
      [{ conflict: true, serverVersion: board.revision, lastEditedAt: board.lastEditedAt }],
      ERROR_CODES.CONFLICT
    );
  }

  const rev = await BoardRevision.findOne({
    _id: revisionId,
    board: board._id,
    owner: ownerId,
  }).lean();

  if (!rev) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Revision not found', [], ERROR_CODES.NOT_FOUND);
  }

  const currentSnapshot = toPlainSnapshot(board);
  const restored = await hydrateSnapshot(rev.snapshot || {}, board._id, ownerId);

  const runRestore = async (session = null) => {
    // 1. Always checkpoint the current board before restoring so history is never lost
    await createRevisionIfNeeded({
      boardId: board._id,
      ownerId,
      documentVersion: board.revision,
      snapshot: currentSnapshot,
      source: 'checkpoint',
      summary: `Before restoring revision #${rev.revisionNumber}`,
      forceCreate: true,
      session,
    });

    // 2. Atomically apply restored snapshot with optimistic concurrency check
    const sanitizedElements = restored.elements.map((el, index) => ({
      ...el,
      zIndex: index,
      content: {
        ...(el.content || {}),
        url: el.type === 'image' ? '' : el.content?.url || '',
      },
    }));

    const updateOpts = { returnDocument: 'after', ...(session ? { session } : {}) };
    const updatedBoard = await VisionBoard.findOneAndUpdate(
      { _id: board._id, owner: ownerId, revision: expectedVersion, status: { $ne: 'deleted' } },
      {
        $set: {
          canvasSettings: {
            ...restored.canvasSettings,
            backgroundImageAssetId:
              restored.canvasSettings.backgroundType === 'image'
                ? restored.canvasSettings.backgroundImageAssetId
                : null,
          },
          designSettings: restored.designSettings,
          elements: sanitizedElements,
          lastEditedAt: new Date(),
        },
        $inc: { revision: 1 },
      },
      updateOpts
    );

    if (!updatedBoard) {
      throw new ApiError(
        HTTP_STATUS.CONFLICT,
        'This board changed while restoring. Please refresh and try again.',
        [{ conflict: true }],
        ERROR_CODES.CONFLICT
      );
    }

    // 3. Record the restoration itself as a new revision entry
    await createRevisionIfNeeded({
      boardId: board._id,
      ownerId,
      documentVersion: updatedBoard.revision,
      snapshot: toPlainSnapshot(updatedBoard),
      source: 'restore',
      summary: `Restored revision #${rev.revisionNumber}`,
      forceCreate: true,
      session,
    });

    return updatedBoard;
  };

  let session = null;
  let updatedBoard;
  try {
    session = await mongoose.startSession();
    await session.withTransaction(async () => {
      updatedBoard = await runRestore(session);
    });
  } catch (err) {
    const isStandalone =
      err?.code === 20 ||
      /Transaction numbers are only allowed on a replica set|deployment does not support retryable writes/i.test(
        err?.message || ''
      );
    if (!isStandalone) throw err;
    updatedBoard = await runRestore(null);
  } finally {
    await session?.endSession();
  }

  await pruneOldRevisions({ boardId: board._id, ownerId }).catch(() => {});

  const document = await hydrateBoardFn(updatedBoard, ownerId);
  return {
    ...document,
    restoredFromRevisionNumber: rev.revisionNumber,
    removedAssetCount: restored.removedAssetCount,
  };
}

import { ERROR_CODES } from '../constants/errorCodes.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { MediaAsset, VisionBoard, VisionTheme } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import {
  computeDocumentHash,
  createRevisionIfNeeded,
  pruneOldRevisions,
} from './revisionService.js';

const ASSET_SELECT_FIELDS =
  'originalName displayName secureUrl thumbnailUrl previewUrl format dimensions size altText isFavorite';

function buildAssetMap(assets) {
  const map = new Map();
  for (const asset of assets) {
    map.set(String(asset._id), asset);
  }
  return map;
}

/**
 * Resolves fresh MediaAsset delivery URLs strictly from MongoDB records owned by `ownerId`.
 * Never trusts persisted/client-supplied URLs for owned asset elements.
 */
export async function hydrateEditorResponse(board, ownerId) {
  const rawElements = (board.elements || []).map((el) => (el.toObject ? el.toObject() : { ...el }));
  const canvas = board.canvasSettings?.toObject
    ? board.canvasSettings.toObject()
    : { ...(board.canvasSettings || {}) };
  const design = board.designSettings?.toObject
    ? board.designSettings.toObject()
    : { ...(board.designSettings || {}) };

  const assetIds = [
    ...new Set(
      [
        canvas.backgroundImageAssetId ? String(canvas.backgroundImageAssetId) : null,
        ...rawElements.map((el) => (el.assetId ? String(el.assetId) : null)),
      ].filter(Boolean)
    ),
  ];

  const [assets, themes] = await Promise.all([
    assetIds.length > 0
      ? MediaAsset.find({
          _id: { $in: assetIds },
          owner: ownerId,
          deleteStatus: 'active',
        })
          .select(ASSET_SELECT_FIELDS)
          .lean()
      : [],
    VisionTheme.find({
      board: board._id,
      owner: ownerId,
      status: { $ne: 'archived' },
    })
      .select(
        'name category customCategoryName priority status targetYear sceneDescription caption affirmation'
      )
      .sort({ position: 1, createdAt: 1 })
      .lean(),
  ]);

  const assetMap = buildAssetMap(assets);

  const backgroundAsset = canvas.backgroundImageAssetId
    ? assetMap.get(String(canvas.backgroundImageAssetId)) || null
    : null;

  const elements = rawElements.map((el) => {
    if (el.type !== 'image') return el;
    const asset = el.assetId ? assetMap.get(String(el.assetId)) : null;
    if (asset) {
      return {
        ...el,
        content: {
          ...(el.content || {}),
          url: asset.previewUrl || asset.secureUrl,
          alt: el.content?.alt || asset.altText || asset.displayName || asset.originalName || '',
          fit: el.content?.fit || 'cover',
        },
        metadata: {
          ...(el.metadata || {}),
          assetRemoved: false,
        },
        resolvedAsset: {
          _id: asset._id,
          displayName: asset.displayName || asset.originalName,
          secureUrl: asset.secureUrl,
          thumbnailUrl: asset.thumbnailUrl,
          previewUrl: asset.previewUrl,
          dimensions: asset.dimensions,
          format: asset.format,
        },
      };
    }

    return {
      ...el,
      content: {
        ...(el.content || {}),
        url: '',
        fit: el.content?.fit || 'cover',
      },
      metadata: {
        ...(el.metadata || {}),
        assetRemoved: Boolean(el.assetId || el.metadata?.assetRemoved),
      },
      resolvedAsset: null,
    };
  });

  const canvasSettings = {
    width: canvas.width ?? 1600,
    height: canvas.height ?? 1200,
    backgroundColor: canvas.backgroundColor || '#f7f5f0',
    backgroundType: canvas.backgroundType || 'color',
    backgroundImageAssetId: canvas.backgroundImageAssetId || null,
    backgroundOpacity: canvas.backgroundOpacity ?? 1,
    backgroundImageUrl: backgroundAsset
      ? backgroundAsset.previewUrl || backgroundAsset.secureUrl
      : null,
    showGrid: canvas.showGrid ?? true,
    snapToGrid: canvas.snapToGrid ?? true,
    gridSize: canvas.gridSize ?? 20,
  };

  return {
    board: {
      _id: board._id,
      title: board.title,
      description: board.description,
      targetYear: board.targetYear,
      visibility: board.visibility,
      status: board.status,
      revision: board.revision,
      version: board.revision,
      lastEditedAt: board.lastEditedAt,
      updatedAt: board.updatedAt,
    },
    canvasSettings,
    designSettings: design,
    elements: elements.sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0)),
    themes,
  };
}

export async function getEditorDocument({ boardId, ownerId }) {
  const board = await VisionBoard.findOne({
    _id: boardId,
    owner: ownerId,
    status: { $ne: 'deleted' },
  });

  if (!board) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Vision board not found', [], ERROR_CODES.NOT_FOUND);
  }

  return hydrateEditorResponse(board, ownerId);
}

/**
 * Atomically saves the editor document with optimistic concurrency control (`expectedVersion`),
 * asset/theme ownership checks, URL stripping, revision checkpointing, and retention pruning.
 */
export async function saveEditorDocument({ boardId, ownerId, payload }) {
  const existing = await VisionBoard.findOne({
    _id: boardId,
    owner: ownerId,
    status: { $ne: 'deleted' },
  });

  if (!existing) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Vision board not found', [], ERROR_CODES.NOT_FOUND);
  }

  if (
    payload.expectedVersion !== undefined &&
    !payload.forceOverwrite &&
    existing.revision !== payload.expectedVersion
  ) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      'This board has newer changes saved elsewhere. Review the conflict before saving.',
      [
        {
          conflict: true,
          expectedVersion: payload.expectedVersion,
          serverVersion: existing.revision,
          lastEditedAt: existing.lastEditedAt,
        },
      ],
      ERROR_CODES.CONFLICT
    );
  }

  const requestedAssetIds = [
    ...new Set(
      [
        payload.canvasSettings.backgroundImageAssetId
          ? String(payload.canvasSettings.backgroundImageAssetId)
          : null,
        ...payload.elements
          .filter((el) => el.type === 'image' && el.assetId)
          .map((el) => String(el.assetId)),
      ].filter(Boolean)
    ),
  ];

  if (requestedAssetIds.length > 0) {
    const ownedAssets = await MediaAsset.find({
      _id: { $in: requestedAssetIds },
      owner: ownerId,
      deleteStatus: 'active',
    })
      .select('_id')
      .lean();

    if (ownedAssets.length !== requestedAssetIds.length) {
      throw new ApiError(
        HTTP_STATUS.NOT_FOUND,
        'One or more referenced media assets do not exist or are not owned by your account.',
        [],
        ERROR_CODES.NOT_FOUND
      );
    }
  }

  const requestedThemeIds = [
    ...new Set(
      payload.elements.map((el) => (el.themeId ? String(el.themeId) : null)).filter(Boolean)
    ),
  ];

  if (requestedThemeIds.length > 0) {
    const validThemes = await VisionTheme.find({
      _id: { $in: requestedThemeIds },
      board: existing._id,
      owner: ownerId,
    })
      .select('_id')
      .lean();

    if (validThemes.length !== requestedThemeIds.length) {
      throw new ApiError(
        HTTP_STATUS.UNPROCESSABLE_ENTITY,
        'One or more theme associations do not belong to this vision board.',
        [{ field: 'elements', message: 'Invalid themeId association for this board.' }],
        ERROR_CODES.VALIDATION_ERROR
      );
    }
  }

  // Never persist arbitrary client-supplied image URLs — store only verified MediaAsset references
  const sanitizedElements = [...payload.elements]
    .sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0))
    .map((el, index) => {
      const content = { ...(el.content || {}) };
      if (el.type === 'image') {
        content.url = '';
        content.fit = content.fit || 'cover';
      }
      return {
        ...el,
        zIndex: index,
        content,
        assetId: el.type === 'image' ? el.assetId || null : null,
        themeId: el.themeId || null,
      };
    });

  const nextCanvas = {
    ...(existing.canvasSettings?.toObject?.() || {}),
    ...payload.canvasSettings,
    backgroundImageAssetId:
      payload.canvasSettings.backgroundType === 'image'
        ? payload.canvasSettings.backgroundImageAssetId || null
        : null,
  };

  const nextDesign = payload.designSettings
    ? { ...(existing.designSettings?.toObject?.() || {}), ...payload.designSettings }
    : existing.designSettings?.toObject?.() || {};

  // Skip version bump & revision creation when the normalized document is completely identical
  const previousSnapshot = {
    canvasSettings: existing.canvasSettings?.toObject?.() || {},
    designSettings: existing.designSettings?.toObject?.() || {},
    elements: (existing.elements || []).map((el) => (el.toObject ? el.toObject() : el)),
  };
  const nextSnapshot = {
    canvasSettings: nextCanvas,
    designSettings: nextDesign,
    elements: sanitizedElements,
  };

  if (computeDocumentHash(previousSnapshot) === computeDocumentHash(nextSnapshot)) {
    const unchanged = await hydrateEditorResponse(existing, ownerId);
    return { ...unchanged, unchanged: true };
  }

  // Checkpoint the previous state before major replacements / conflict overwrites
  if (payload.saveSource === 'template_apply' || payload.saveSource === 'conflict_resolution') {
    await createRevisionIfNeeded({
      boardId: existing._id,
      ownerId,
      documentVersion: existing.revision,
      snapshot: previousSnapshot,
      source: 'checkpoint',
      summary:
        payload.saveSource === 'conflict_resolution'
          ? 'Before resolving save conflict'
          : 'Before applying template',
      forceCreate: true,
    });
  }

  // Atomic conditional write prevents two concurrent requests from overwriting the same version
  const conditionalFilter = {
    _id: existing._id,
    owner: ownerId,
    status: { $ne: 'deleted' },
    ...(payload.expectedVersion !== undefined && !payload.forceOverwrite
      ? { revision: payload.expectedVersion }
      : {}),
  };

  const updated = await VisionBoard.findOneAndUpdate(
    conditionalFilter,
    {
      $set: {
        canvasSettings: nextCanvas,
        designSettings: nextDesign,
        elements: sanitizedElements,
        lastEditedAt: new Date(),
      },
      $inc: { revision: 1 },
    },
    { returnDocument: 'after' }
  );

  if (!updated) {
    const latest = await VisionBoard.findOne({ _id: existing._id, owner: ownerId })
      .select('revision lastEditedAt')
      .lean();
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      'This board was updated concurrently. Please resolve the conflict.',
      [
        {
          conflict: true,
          expectedVersion: payload.expectedVersion,
          serverVersion: latest?.revision ?? null,
          lastEditedAt: latest?.lastEditedAt ?? null,
        },
      ],
      ERROR_CODES.CONFLICT
    );
  }

  const createdRev = await createRevisionIfNeeded({
    boardId: updated._id,
    ownerId,
    documentVersion: updated.revision,
    snapshot: nextSnapshot,
    source: payload.saveSource || 'manual_save',
    summary: payload.summary || '',
    forceCreate: payload.saveSource !== 'autosave',
  });

  if (createdRev) {
    await pruneOldRevisions({ boardId: updated._id, ownerId }).catch(() => {});
  }

  const hydrated = await hydrateEditorResponse(updated, ownerId);
  return {
    ...hydrated,
    revisionCreated: Boolean(createdRev),
    revisionNumber: createdRev?.revisionNumber ?? null,
  };
}

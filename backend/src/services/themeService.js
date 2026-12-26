import mongoose from 'mongoose';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { VISION_CATEGORIES } from '../constants/visionCategories.js';
import { MediaAsset, VisionBoard, VisionTheme } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';

function toSlug(text, fallback = 'goal') {
  const base = String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
  return base || fallback;
}

async function assertOwnedBoard(boardId, ownerId) {
  const board = await VisionBoard.findOne({
    _id: boardId,
    owner: ownerId,
    status: { $ne: 'deleted' },
  });

  if (!board) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Vision board not found', [], ERROR_CODES.NOT_FOUND);
  }
  return board;
}

async function filterOwnedAssets(assetIds = [], ownerId) {
  if (!assetIds.length) return [];
  const owned = await MediaAsset.find({
    _id: { $in: assetIds },
    owner: ownerId,
  })
    .select('_id')
    .lean();
  const validSet = new Set(owned.map((a) => String(a._id)));
  return assetIds.filter((id) => validSet.has(String(id)));
}

function buildThemePayload(input, { boardId, ownerId, position }) {
  return {
    board: boardId,
    owner: ownerId,
    name: input.name,
    slug: input.slug || `${toSlug(input.name)}-${Math.random().toString(36).slice(2, 7)}`,
    description: input.description ?? '',
    category: input.category,
    customCategoryName: input.category === 'Custom' ? input.customCategoryName.trim() : '',
    goal: input.goal || input.name,
    goalDescription: input.goalDescription ?? input.description ?? '',
    targetYear: input.targetYear,
    targetDate: input.targetDate ? new Date(input.targetDate) : null,
    priority: input.priority ?? 'medium',
    motivation: input.motivation ?? '',
    measurableOutcome: input.measurableOutcome ?? '',
    sceneDescription: input.sceneDescription ?? '',
    caption: input.caption ?? '',
    affirmation: input.affirmation ?? '',
    imageAssets: input.imageAssets ?? [],
    position: input.position ?? position,
    status: input.status ?? 'active',
  };
}

export function getVisionCategories() {
  return VISION_CATEGORIES;
}

export async function listBoardThemes({ boardId, ownerId }) {
  await assertOwnedBoard(boardId, ownerId);

  return VisionTheme.find({
    board: boardId,
    owner: ownerId,
    status: { $ne: 'archived' },
  })
    .populate({
      path: 'imageAssets',
      select:
        'originalName displayName secureUrl thumbnailUrl previewUrl format dimensions size altText isFavorite',
    })
    .sort({ position: 1, createdAt: 1 });
}

export async function getBoardThemeById({ boardId, themeId, ownerId }) {
  await assertOwnedBoard(boardId, ownerId);

  const theme = await VisionTheme.findOne({
    _id: themeId,
    board: boardId,
    owner: ownerId,
  }).populate({
    path: 'imageAssets',
    select:
      'originalName displayName secureUrl thumbnailUrl previewUrl format dimensions size altText isFavorite',
  });

  if (!theme) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Vision theme not found', [], ERROR_CODES.NOT_FOUND);
  }
  return theme;
}

export async function createBoardTheme({ boardId, ownerId, payload }) {
  const board = await assertOwnedBoard(boardId, ownerId);

  const nextPosition =
    payload.position !== undefined
      ? payload.position
      : await VisionTheme.countDocuments({ board: board._id, owner: ownerId });

  const safeAssets = await filterOwnedAssets(payload.imageAssets, ownerId);
  const doc = buildThemePayload(
    { ...payload, imageAssets: safeAssets },
    { boardId: board._id, ownerId, position: nextPosition }
  );

  const theme = await VisionTheme.create(doc);
  board.lastEditedAt = new Date();
  await board.save();

  return theme;
}

export async function updateBoardTheme({ boardId, themeId, ownerId, payload }) {
  const board = await assertOwnedBoard(boardId, ownerId);

  const theme = await VisionTheme.findOne({
    _id: themeId,
    board: board._id,
    owner: ownerId,
  });

  if (!theme) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Vision theme not found', [], ERROR_CODES.NOT_FOUND);
  }

  const updatable = [
    'name',
    'slug',
    'description',
    'category',
    'customCategoryName',
    'goal',
    'goalDescription',
    'targetYear',
    'priority',
    'motivation',
    'measurableOutcome',
    'sceneDescription',
    'caption',
    'affirmation',
    'position',
    'status',
  ];

  for (const field of updatable) {
    if (payload[field] !== undefined) {
      theme[field] = payload[field];
    }
  }

  if (payload.category && payload.category !== 'Custom') {
    theme.customCategoryName = '';
  }

  if (theme.category === 'Custom' && !String(theme.customCategoryName || '').trim()) {
    throw new ApiError(
      HTTP_STATUS.UNPROCESSABLE_ENTITY,
      'Please provide a name for your custom category',
      [{ path: 'customCategoryName', message: 'Please provide a name for your custom category' }],
      ERROR_CODES.VALIDATION_ERROR
    );
  }

  if (payload.targetDate !== undefined) {
    theme.targetDate = payload.targetDate ? new Date(payload.targetDate) : null;
  }

  if (payload.imageAssets !== undefined) {
    theme.imageAssets = await filterOwnedAssets(payload.imageAssets, ownerId);
  }

  await theme.save();
  board.lastEditedAt = new Date();
  await board.save();

  return theme.populate({
    path: 'imageAssets',
    select:
      'originalName displayName secureUrl thumbnailUrl previewUrl format dimensions size altText isFavorite',
  });
}

export async function deleteBoardTheme({ boardId, themeId, ownerId }) {
  const board = await assertOwnedBoard(boardId, ownerId);

  const deleted = await VisionTheme.findOneAndDelete({
    _id: themeId,
    board: board._id,
    owner: ownerId,
  });

  if (!deleted) {
    return {
      deleted: true,
      alreadyDeleted: true,
      themeId: String(themeId),
    };
  }

  // Clear stale themeId links on embedded board elements
  await VisionBoard.updateOne(
    { _id: board._id, owner: ownerId, 'elements.themeId': deleted._id },
    {
      $set: {
        'elements.$[elem].themeId': null,
        lastEditedAt: new Date(),
      },
    },
    { arrayFilters: [{ 'elem.themeId': deleted._id }] }
  );

  return {
    deleted: true,
    alreadyDeleted: false,
    themeId: String(deleted._id),
  };
}

export async function bulkCreateBoardThemes({ boardId, ownerId, themes }) {
  const board = await assertOwnedBoard(boardId, ownerId);
  const startPosition = await VisionTheme.countDocuments({ board: board._id, owner: ownerId });

  const allAssetIds = [...new Set(themes.flatMap((t) => t.imageAssets || []))];
  const validAssets = new Set((await filterOwnedAssets(allAssetIds, ownerId)).map(String));

  const docs = themes.map((item, idx) =>
    buildThemePayload(
      {
        ...item,
        imageAssets: (item.imageAssets || []).filter((id) => validAssets.has(String(id))),
      },
      { boardId: board._id, ownerId, position: startPosition + idx }
    )
  );

  // Use a MongoDB transaction when supported (Atlas / replica set); fall back cleanly on standalone mongod.
  let session = null;
  try {
    session = await mongoose.startSession();
    let created = [];
    await session.withTransaction(async () => {
      created = await VisionTheme.insertMany(docs, { session, ordered: true });
      await VisionBoard.updateOne(
        { _id: board._id, owner: ownerId },
        { $set: { lastEditedAt: new Date() } },
        { session }
      );
    });
    return created;
  } catch (err) {
    const isStandaloneError =
      err?.code === 20 ||
      /Transaction numbers are only allowed on a replica set|deployment does not support retryable writes/i.test(
        err?.message || ''
      );
    if (!isStandaloneError) {
      throw err;
    }
    const created = await VisionTheme.insertMany(docs, { ordered: true });
    await VisionBoard.updateOne(
      { _id: board._id, owner: ownerId },
      { $set: { lastEditedAt: new Date() } }
    );
    return created;
  } finally {
    await session?.endSession();
  }
}

export async function reorderBoardThemes({ boardId, ownerId, orderedThemeIds }) {
  const board = await assertOwnedBoard(boardId, ownerId);

  const existing = await VisionTheme.find({
    _id: { $in: orderedThemeIds },
    board: board._id,
    owner: ownerId,
  })
    .select('_id')
    .lean();

  if (existing.length !== orderedThemeIds.length) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'One or more themes do not belong to this vision board',
      [],
      ERROR_CODES.BAD_REQUEST
    );
  }

  const ops = orderedThemeIds.map((id, position) => ({
    updateOne: {
      filter: { _id: id, board: board._id, owner: ownerId },
      update: { $set: { position } },
    },
  }));

  await VisionTheme.bulkWrite(ops);
  board.lastEditedAt = new Date();
  await board.save();

  return listBoardThemes({ boardId: board._id, ownerId });
}

export async function updateDiscoveryProgress({ boardId, ownerId, payload }) {
  const board = await assertOwnedBoard(boardId, ownerId);

  const current = board.discovery?.toObject?.() || {
    currentStep: 0,
    selectedCategories: [],
    completionStatus: 'not_started',
    lastCompletedStep: -1,
    updatedAt: null,
  };

  board.discovery = {
    currentStep: payload.currentStep ?? current.currentStep,
    selectedCategories: payload.selectedCategories ?? current.selectedCategories,
    completionStatus: payload.completionStatus ?? current.completionStatus,
    lastCompletedStep: payload.lastCompletedStep ?? current.lastCompletedStep,
    updatedAt: new Date(),
  };
  board.lastEditedAt = new Date();
  await board.save();

  return board.discovery;
}

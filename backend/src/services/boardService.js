import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { DEFAULT_TARGET_YEAR } from '../constants/domain.js';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { MediaAsset, VisionBoard, VisionTheme } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { buildPaginationResult, parsePagination } from '../utils/pagination.js';
import { softDeleteBoard } from './dataIntegrityService.js';

const SORT_MAP = Object.freeze({
  updated_desc: { updatedAt: -1, _id: -1 },
  created_desc: { createdAt: -1, _id: -1 },
  created_asc: { createdAt: 1, _id: 1 },
  title_asc: { title: 1, _id: 1 },
  title_desc: { title: -1, _id: -1 },
  year_asc: { targetYear: 1, updatedAt: -1 },
  year_desc: { targetYear: -1, updatedAt: -1 },
});

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function toObjectId(id) {
  return new mongoose.Types.ObjectId(String(id));
}

async function getThemeCountsByBoardIds(boardIds, ownerId) {
  if (!boardIds.length) return new Map();

  const rows = await VisionTheme.aggregate([
    {
      $match: {
        owner: toObjectId(ownerId),
        board: { $in: boardIds.map(toObjectId) },
        status: { $ne: 'archived' },
      },
    },
    { $group: { _id: '$board', count: { $sum: 1 } } },
  ]);

  const counts = new Map();
  for (const row of rows) {
    counts.set(String(row._id), row.count);
  }
  return counts;
}

function formatBoardSummary(board, themeCount = 0) {
  const obj = typeof board.toJSON === 'function' ? board.toJSON() : { ...board };
  const elements = Array.isArray(obj.elements) ? obj.elements : [];
  const elementCount = typeof obj.elementCount === 'number' ? obj.elementCount : elements.length;
  const coverUrl =
    obj.coverUrl ||
    elements.find((el) => el.type === 'image' && el.content?.url && !el.metadata?.assetRemoved)
      ?.content?.url ||
    null;

  return {
    ...obj,
    elementCount,
    themeCount,
    coverUrl,
  };
}

/**
 * Returns real database-driven board and theme statistics scoped strictly to `ownerId`.
 */
export async function getBoardStats({ ownerId, defaultTargetYear = DEFAULT_TARGET_YEAR }) {
  const ownerObjectId = toObjectId(ownerId);

  const [boardAgg] = await VisionBoard.aggregate([
    { $match: { owner: ownerObjectId, status: { $ne: 'deleted' } } },
    {
      $facet: {
        totals: [
          {
            $group: {
              _id: null,
              totalBoards: { $sum: 1 },
              activeBoards: { $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] } },
              archivedBoards: { $sum: { $cond: [{ $eq: ['$status', 'archived'] }, 1, 0] } },
              privateBoards: { $sum: { $cond: [{ $eq: ['$visibility', 'private'] }, 1, 0] } },
              publicBoards: { $sum: { $cond: [{ $eq: ['$visibility', 'public'] }, 1, 0] } },
              targetYearBoards: {
                $sum: { $cond: [{ $eq: ['$targetYear', defaultTargetYear] }, 1, 0] },
              },
            },
          },
        ],
        activeBoardIds: [{ $match: { status: 'active' } }, { $project: { _id: 1 } }],
      },
    },
  ]);

  const totals = boardAgg?.totals?.[0] || {
    totalBoards: 0,
    activeBoards: 0,
    archivedBoards: 0,
    privateBoards: 0,
    publicBoards: 0,
    targetYearBoards: 0,
  };

  const activeBoardIds = (boardAgg?.activeBoardIds || []).map((row) => row._id);
  const totalThemes =
    activeBoardIds.length > 0
      ? await VisionTheme.countDocuments({
          owner: ownerObjectId,
          board: { $in: activeBoardIds },
          status: { $ne: 'archived' },
        })
      : 0;

  return {
    totalBoards: totals.totalBoards,
    activeBoards: totals.activeBoards,
    archivedBoards: totals.archivedBoards,
    privateBoards: totals.privateBoards,
    publicBoards: totals.publicBoards,
    targetYearBoards: totals.targetYearBoards,
    targetYear: defaultTargetYear,
    totalThemes,
  };
}

/**
 * Lists authenticated user's vision boards with safe search, filters, sorting, and pagination.
 */
export async function listBoards({ ownerId, query }) {
  const { page, limit, skip } = parsePagination({ page: query.page, limit: query.limit });
  const filter = { owner: toObjectId(ownerId) };

  if (query.status === 'all') {
    filter.status = { $ne: 'deleted' };
  } else {
    filter.status = query.status || 'active';
  }

  if (query.visibility) {
    filter.visibility = query.visibility;
  }

  if (query.targetYear) {
    filter.targetYear = query.targetYear;
  }

  if (query.templateId) {
    filter.templateId = query.templateId;
  }

  if (query.search) {
    const safePattern = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ title: safePattern }, { description: safePattern }];
  }

  const sortSpec = SORT_MAP[query.sort] || SORT_MAP.updated_desc;

  const [rows, totalItems] = await Promise.all([
    VisionBoard.aggregate([
      { $match: filter },
      { $sort: sortSpec },
      { $skip: skip },
      { $limit: limit },
      {
        $project: {
          owner: 1,
          title: 1,
          description: 1,
          targetYear: 1,
          visibility: 1,
          status: 1,
          templateId: 1,
          designSettings: 1,
          canvasSettings: 1,
          discovery: 1,
          revision: 1,
          lastEditedAt: 1,
          createdAt: 1,
          updatedAt: 1,
          elementCount: { $size: { $ifNull: ['$elements', []] } },
          coverCandidate: {
            $first: {
              $filter: {
                input: { $ifNull: ['$elements', []] },
                as: 'el',
                cond: {
                  $and: [
                    { $eq: ['$$el.type', 'image'] },
                    { $ne: ['$$el.content.url', ''] },
                    { $ne: ['$$el.metadata.assetRemoved', true] },
                  ],
                },
              },
            },
          },
        },
      },
    ]),
    VisionBoard.countDocuments(filter),
  ]);

  const themeCounts = await getThemeCountsByBoardIds(
    rows.map((row) => row._id),
    ownerId
  );

  const items = rows.map((row) => {
    const coverUrl = row.coverCandidate?.content?.url || null;
    const rest = { ...row };
    delete rest.coverCandidate;
    return formatBoardSummary({ ...rest, coverUrl }, themeCounts.get(String(row._id)) || 0);
  });

  return buildPaginationResult({ items, page, limit, totalItems });
}

/**
 * Creates a new VisionBoard strictly owned by the authenticated user.
 */
export async function createBoard({ user, payload }) {
  const targetYear =
    payload.targetYear ?? user.preferences?.defaultTargetYear ?? DEFAULT_TARGET_YEAR;
  const visibility = 'private';

  const board = await VisionBoard.create({
    owner: user._id,
    title: payload.title,
    description: payload.description ?? '',
    targetYear,
    visibility,
    status: 'active',
    templateId: payload.templateId ?? null,
    designSettings: payload.designSettings ?? {},
    canvasSettings: payload.canvasSettings ?? {},
    elements: payload.elements ?? [],
    revision: 1,
    lastEditedAt: new Date(),
  });

  return formatBoardSummary(board, 0);
}

/**
 * Fetches a single non-deleted board owned by `ownerId`.
 */
export async function getBoardById({ boardId, ownerId }) {
  const board = await VisionBoard.findOne({
    _id: boardId,
    owner: ownerId,
    status: { $ne: 'deleted' },
  });

  if (!board) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Vision board not found', [], ERROR_CODES.NOT_FOUND);
  }

  const themeCount = await VisionTheme.countDocuments({
    board: board._id,
    owner: ownerId,
    status: { $ne: 'archived' },
  });

  return formatBoardSummary(board, themeCount);
}

/**
 * Updates allowed board metadata/design fields with ownership & optional revision conflict checks.
 */
export async function updateBoard({ boardId, ownerId, payload }) {
  const existing = await VisionBoard.findOne({
    _id: boardId,
    owner: ownerId,
    status: { $ne: 'deleted' },
  });

  if (!existing) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Vision board not found', [], ERROR_CODES.NOT_FOUND);
  }

  if (payload.expectedRevision !== undefined && existing.revision !== payload.expectedRevision) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      'This board was updated elsewhere. Please refresh and try again.',
      [{ field: 'revision', message: `Server revision is ${existing.revision}` }],
      ERROR_CODES.CONFLICT
    );
  }

  const allowedUpdates = [
    'title',
    'description',
    'targetYear',
    'templateId',
    'elements',
  ];

  for (const field of allowedUpdates) {
    if (payload[field] !== undefined) {
      existing[field] = payload[field];
    }
  }

  if (payload.designSettings) {
    existing.designSettings = {
      ...existing.designSettings.toObject(),
      ...payload.designSettings,
    };
  }

  if (payload.canvasSettings) {
    existing.canvasSettings = {
      ...existing.canvasSettings.toObject(),
      ...payload.canvasSettings,
    };
  }

  existing.revision += 1;
  existing.lastEditedAt = new Date();
  await existing.save();

  const themeCount = await VisionTheme.countDocuments({
    board: existing._id,
    owner: ownerId,
    status: { $ne: 'archived' },
  });

  return formatBoardSummary(existing, themeCount);
}

/**
 * Duplicates a board independently with fresh element IDs, verified references,
 * private visibility, reset revision, and zero copied share credentials.
 */
export async function duplicateBoard({ boardId, ownerId }) {
  const source = await VisionBoard.findOne({
    _id: boardId,
    owner: ownerId,
    status: { $ne: 'deleted' },
  });

  if (!source) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Vision board not found', [], ERROR_CODES.NOT_FOUND);
  }

  const assetIds = [
    ...new Set(
      source.elements.map((el) => (el.assetId ? String(el.assetId) : null)).filter(Boolean)
    ),
  ];

  const validAssetIds = new Set();
  if (assetIds.length > 0) {
    const ownedAssets = await MediaAsset.find({
      _id: { $in: assetIds },
      owner: ownerId,
    })
      .select('_id')
      .lean();
    for (const asset of ownedAssets) {
      validAssetIds.add(String(asset._id));
    }
  }

  const clonedElements = source.elements.map((el) => {
    const raw = el.toObject();
    const safeAssetId = raw.assetId && validAssetIds.has(String(raw.assetId)) ? raw.assetId : null;
    return {
      ...raw,
      id: `el-${crypto.randomUUID()}`,
      assetId: safeAssetId,
      themeId: null, // Reset theme link on duplicate to keep themes decoupled from original board
    };
  });

  const baseTitle = `Copy of ${source.title}`;
  const duplicateTitle = baseTitle.length > 120 ? baseTitle.slice(0, 117) + '...' : baseTitle;

  const duplicate = await VisionBoard.create({
    owner: ownerId,
    title: duplicateTitle,
    description: source.description,
    targetYear: source.targetYear,
    visibility: 'private',
    status: 'active',
    templateId: source.templateId,
    designSettings: source.designSettings?.toObject() || {},
    canvasSettings: source.canvasSettings?.toObject() || {},
    elements: clonedElements,
    revision: 1,
    lastEditedAt: new Date(),
  });

  return formatBoardSummary(duplicate, 0);
}

/**
 * Archives an owned board without deleting its data (idempotent).
 */
export async function archiveBoard({ boardId, ownerId }) {
  const board = await VisionBoard.findOne({
    _id: boardId,
    owner: ownerId,
    status: { $ne: 'deleted' },
  });

  if (!board) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Vision board not found', [], ERROR_CODES.NOT_FOUND);
  }

  if (board.status !== 'archived') {
    board.status = 'archived';
    board.lastEditedAt = new Date();
    await board.save();
  }

  const themeCount = await VisionTheme.countDocuments({
    board: board._id,
    owner: ownerId,
    status: { $ne: 'archived' },
  });

  return formatBoardSummary(board, themeCount);
}

/**
 * Restores an archived board back to active status (idempotent).
 */
export async function restoreBoard({ boardId, ownerId }) {
  const board = await VisionBoard.findOne({
    _id: boardId,
    owner: ownerId,
    status: { $ne: 'deleted' },
  });

  if (!board) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Vision board not found', [], ERROR_CODES.NOT_FOUND);
  }

  if (board.status !== 'active') {
    board.status = 'active';
    board.lastEditedAt = new Date();
    await board.save();
  }

  const themeCount = await VisionTheme.countDocuments({
    board: board._id,
    owner: ownerId,
    status: { $ne: 'archived' },
  });

  return formatBoardSummary(board, themeCount);
}

/**
 * Safely soft-deletes an owned board, archives themes, revokes shares,
 * and preserves reusable MediaAssets. Safe on repeated calls by the same owner.
 */
export async function deleteBoard({ boardId, ownerId }) {
  const alreadyOwned = await VisionBoard.findOne({ _id: boardId, owner: ownerId })
    .select('_id status')
    .lean();

  if (!alreadyOwned) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Vision board not found', [], ERROR_CODES.NOT_FOUND);
  }

  if (alreadyOwned.status === 'deleted') {
    return {
      deleted: true,
      alreadyDeleted: true,
      boardId: String(alreadyOwned._id),
      archivedThemes: 0,
      revokedShares: 0,
    };
  }

  const result = await softDeleteBoard({ boardId, ownerId });
  return {
    deleted: true,
    alreadyDeleted: false,
    boardId: String(result.board._id),
    archivedThemes: result.archivedThemes,
    revokedShares: result.revokedShares,
  };
}

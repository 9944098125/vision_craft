import { HTTP_STATUS } from '../constants/httpStatus.js';
import {
  archiveBoard,
  createBoard,
  deleteBoard,
  duplicateBoard,
  getBoardById,
  getBoardStats,
  listBoards,
  restoreBoard,
  updateBoard,
} from '../services/boardService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getStats = asyncHandler(async (req, res) => {
  const stats = await getBoardStats({
    ownerId: req.user._id,
    defaultTargetYear: req.user.preferences?.defaultTargetYear,
  });

  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Dashboard statistics loaded',
    data: { stats },
  });
});

export const list = asyncHandler(async (req, res) => {
  const query = req.validated?.query || req.query;
  const result = await listBoards({ ownerId: req.user._id, query });

  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Vision boards loaded',
    data: { items: result.items },
    meta: {
      page: result.page,
      limit: result.limit,
      totalItems: result.totalItems,
      totalPages: result.totalPages,
      hasNextPage: result.hasNextPage,
      hasPreviousPage: result.hasPreviousPage,
    },
  });
});

export const create = asyncHandler(async (req, res) => {
  const board = await createBoard({ user: req.user, payload: req.body });

  return sendSuccess(res, {
    statusCode: HTTP_STATUS.CREATED,
    message: 'Vision board created successfully',
    data: { board },
  });
});

export const getOne = asyncHandler(async (req, res) => {
  const { boardId } = req.validated?.params || req.params;
  const board = await getBoardById({ boardId, ownerId: req.user._id });

  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Vision board loaded',
    data: { board },
  });
});

export const update = asyncHandler(async (req, res) => {
  const { boardId } = req.validated?.params || req.params;
  const board = await updateBoard({
    boardId,
    ownerId: req.user._id,
    payload: req.body,
  });

  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Vision board updated successfully',
    data: { board },
  });
});

export const duplicate = asyncHandler(async (req, res) => {
  const { boardId } = req.validated?.params || req.params;
  const board = await duplicateBoard({ boardId, ownerId: req.user._id });

  return sendSuccess(res, {
    statusCode: HTTP_STATUS.CREATED,
    message: 'Vision board duplicated successfully',
    data: { board },
  });
});

export const archive = asyncHandler(async (req, res) => {
  const { boardId } = req.validated?.params || req.params;
  const board = await archiveBoard({ boardId, ownerId: req.user._id });

  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Vision board archived successfully',
    data: { board },
  });
});

export const restore = asyncHandler(async (req, res) => {
  const { boardId } = req.validated?.params || req.params;
  const board = await restoreBoard({ boardId, ownerId: req.user._id });

  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Vision board restored successfully',
    data: { board },
  });
});

export const remove = asyncHandler(async (req, res) => {
  const { boardId } = req.validated?.params || req.params;
  const result = await deleteBoard({ boardId, ownerId: req.user._id });

  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: result.alreadyDeleted
      ? 'Vision board was already deleted'
      : 'Vision board deleted successfully',
    data: result,
  });
});

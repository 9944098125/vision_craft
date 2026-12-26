import { HTTP_STATUS } from '../constants/httpStatus.js';
import {
  bulkCreateBoardThemes,
  createBoardTheme,
  deleteBoardTheme,
  getBoardThemeById,
  getVisionCategories,
  listBoardThemes,
  reorderBoardThemes,
  updateBoardTheme,
  updateDiscoveryProgress,
} from '../services/themeService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listCategories = asyncHandler(async (_req, res) => {
  const categories = getVisionCategories();
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Vision categories loaded',
    data: { categories },
  });
});

export const listThemes = asyncHandler(async (req, res) => {
  const { boardId } = req.validated?.params || req.params;
  const themes = await listBoardThemes({ boardId, ownerId: req.user._id });
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Vision themes loaded',
    data: { items: themes },
    meta: { totalItems: themes.length },
  });
});

export const getTheme = asyncHandler(async (req, res) => {
  const { boardId, themeId } = req.validated?.params || req.params;
  const theme = await getBoardThemeById({ boardId, themeId, ownerId: req.user._id });
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Vision theme loaded',
    data: { theme },
  });
});

export const createTheme = asyncHandler(async (req, res) => {
  const { boardId } = req.validated?.params || req.params;
  const theme = await createBoardTheme({
    boardId,
    ownerId: req.user._id,
    payload: req.body,
  });
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.CREATED,
    message: 'Vision theme created successfully',
    data: { theme },
  });
});

export const updateTheme = asyncHandler(async (req, res) => {
  const { boardId, themeId } = req.validated?.params || req.params;
  const theme = await updateBoardTheme({
    boardId,
    themeId,
    ownerId: req.user._id,
    payload: req.body,
  });
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Vision theme updated successfully',
    data: { theme },
  });
});

export const removeTheme = asyncHandler(async (req, res) => {
  const { boardId, themeId } = req.validated?.params || req.params;
  const result = await deleteBoardTheme({ boardId, themeId, ownerId: req.user._id });
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: result.alreadyDeleted
      ? 'Vision theme was already deleted'
      : 'Vision theme deleted successfully',
    data: result,
  });
});

export const bulkCreateThemes = asyncHandler(async (req, res) => {
  const { boardId } = req.validated?.params || req.params;
  const items = await bulkCreateBoardThemes({
    boardId,
    ownerId: req.user._id,
    themes: req.body.themes,
  });
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.CREATED,
    message: `${items.length} vision themes created successfully`,
    data: { items },
    meta: { totalItems: items.length },
  });
});

export const reorderThemes = asyncHandler(async (req, res) => {
  const { boardId } = req.validated?.params || req.params;
  const items = await reorderBoardThemes({
    boardId,
    ownerId: req.user._id,
    orderedThemeIds: req.body.orderedThemeIds,
  });
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Vision themes reordered successfully',
    data: { items },
    meta: { totalItems: items.length },
  });
});

export const saveDiscovery = asyncHandler(async (req, res) => {
  const { boardId } = req.validated?.params || req.params;
  const discovery = await updateDiscoveryProgress({
    boardId,
    ownerId: req.user._id,
    payload: req.body,
  });
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Discovery progress saved',
    data: { discovery },
  });
});

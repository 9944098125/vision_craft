import { HTTP_STATUS } from '../constants/httpStatus.js';
import {
  attachAssetsToTheme,
  bulkDeleteMediaAssets,
  deleteMediaAsset,
  detachAssetFromTheme,
  getMediaAssetById,
  getMediaStats,
  listMediaAssets,
  updateMediaAsset,
  uploadMediaAssets,
} from '../services/mediaService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const uploadMedia = asyncHandler(async (req, res) => {
  const result = await uploadMediaAssets({
    ownerId: req.user._id,
    files: req.files || [],
  });

  const message =
    result.duplicateCount > 0 && result.createdCount === 0
      ? 'Selected image already exists in your Media Library'
      : result.createdCount === 1
        ? 'Image uploaded successfully'
        : `${result.createdCount} images uploaded successfully`;

  return sendSuccess(res, {
    statusCode: result.createdCount > 0 ? HTTP_STATUS.CREATED : HTTP_STATUS.OK,
    message,
    data: result,
    meta: { totalItems: result.items.length },
  });
});

export const listMedia = asyncHandler(async (req, res) => {
  const query = req.validated?.query || req.query;
  const result = await listMediaAssets({ ownerId: req.user._id, query });
  const { items, ...meta } = result;
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Media assets loaded',
    data: { items },
    meta,
  });
});

export const getStats = asyncHandler(async (req, res) => {
  const stats = await getMediaStats({ ownerId: req.user._id });
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Media statistics loaded',
    data: { stats },
  });
});

export const getOne = asyncHandler(async (req, res) => {
  const { assetId } = req.validated?.params || req.params;
  const result = await getMediaAssetById({ assetId, ownerId: req.user._id });
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Media asset loaded',
    data: result,
  });
});

export const updateOne = asyncHandler(async (req, res) => {
  const { assetId } = req.validated?.params || req.params;
  const asset = await updateMediaAsset({
    assetId,
    ownerId: req.user._id,
    payload: req.body,
  });
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Media asset updated',
    data: { asset },
  });
});

export const removeOne = asyncHandler(async (req, res) => {
  const { assetId } = req.validated?.params || req.params;
  const { force } = req.validated?.query || {};
  const result = await deleteMediaAsset({
    assetId,
    ownerId: req.user._id,
    force: Boolean(force),
  });
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Media asset deleted',
    data: result,
  });
});

export const bulkRemove = asyncHandler(async (req, res) => {
  const result = await bulkDeleteMediaAssets({
    assetIds: req.body.assetIds,
    ownerId: req.user._id,
    force: Boolean(req.body.force),
  });
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: `Deleted ${result.summary.deletedCount} of ${result.summary.requested} selected assets`,
    data: result,
  });
});

export const attachThemeAssets = asyncHandler(async (req, res) => {
  const { boardId, themeId } = req.validated?.params || req.params;
  const theme = await attachAssetsToTheme({
    boardId,
    themeId,
    ownerId: req.user._id,
    assetIds: req.body.assetIds,
  });
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Media attached to goal',
    data: { theme },
  });
});

export const detachThemeAsset = asyncHandler(async (req, res) => {
  const { boardId, themeId, assetId } = req.validated?.params || req.params;
  const theme = await detachAssetFromTheme({
    boardId,
    themeId,
    assetId,
    ownerId: req.user._id,
  });
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Media detached from goal',
    data: { theme },
  });
});

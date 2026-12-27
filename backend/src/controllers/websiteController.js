import { HTTP_STATUS } from '../constants/httpStatus.js';
import {
  createBoardWebsite,
  getOwnerBoardWebsite,
  getPublicWebsiteBySlug,
  publishBoardWebsite,
  unpublishBoardWebsite,
  updateBoardWebsite,
} from '../services/websiteService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function setPrivateHeaders(res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
}

export const createWebsite = asyncHandler(async (req, res) => {
  setPrivateHeaders(res);
  const data = await createBoardWebsite({
    boardId: req.params.boardId,
    ownerId: req.user._id,
    body: req.body,
  });
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.CREATED,
    message: 'Website draft created',
    data,
  });
});

export const getWebsite = asyncHandler(async (req, res) => {
  setPrivateHeaders(res);
  const data = await getOwnerBoardWebsite({
    boardId: req.params.boardId,
    ownerId: req.user._id,
  });
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: data.website ? 'Website configuration retrieved' : 'No website configuration yet',
    data,
  });
});

export const updateWebsite = asyncHandler(async (req, res) => {
  setPrivateHeaders(res);
  const data = await updateBoardWebsite({
    boardId: req.params.boardId,
    ownerId: req.user._id,
    body: req.body,
  });
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Website draft saved',
    data,
  });
});

export const publishWebsite = asyncHandler(async (req, res) => {
  setPrivateHeaders(res);
  const data = await publishBoardWebsite({
    boardId: req.params.boardId,
    ownerId: req.user._id,
  });
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Website published',
    data,
  });
});

export const unpublishWebsite = asyncHandler(async (req, res) => {
  setPrivateHeaders(res);
  const data = await unpublishBoardWebsite({
    boardId: req.params.boardId,
    ownerId: req.user._id,
  });
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Website unpublished',
    data,
  });
});

export const getPublicWebsite = asyncHandler(async (req, res) => {
  try {
    const data = await getPublicWebsiteBySlug(req.params.slug);
    res.setHeader('Cache-Control', 'public, max-age=60');
    return sendSuccess(res, {
      statusCode: HTTP_STATUS.OK,
      message: 'Published website retrieved',
      data,
    });
  } catch (err) {
    setPrivateHeaders(res);
    throw err;
  }
});

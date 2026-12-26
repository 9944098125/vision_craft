import { HTTP_STATUS } from '../constants/httpStatus.js';
import {
  createBoardShare,
  getPublicBoardShare,
  listBoardShares,
  regenerateBoardShare,
  revokeBoardShare,
  updateBoardPrivacy,
  updateBoardShare,
  verifyBoardSharePassword,
} from '../services/sharingService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';

function noStore(res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
}

export const createShare = asyncHandler(async (req, res) => {
  const result = await createBoardShare({
    boardId: req.validated.params.boardId,
    ownerId: req.user._id,
    body: req.body,
  });
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.CREATED,
    message: 'Share link created.',
    data: result,
  });
});

export const listShares = asyncHandler(async (req, res) => {
  const result = await listBoardShares({
    boardId: req.validated.params.boardId,
    ownerId: req.user._id,
  });
  return sendSuccess(res, { message: 'Sharing settings loaded.', data: result });
});

export const updateShare = asyncHandler(async (req, res) => {
  const share = await updateBoardShare({
    boardId: req.validated.params.boardId,
    shareId: req.validated.params.shareId,
    ownerId: req.user._id,
    body: req.body,
  });
  return sendSuccess(res, { message: 'Share settings updated.', data: { share } });
});

export const revokeShare = asyncHandler(async (req, res) => {
  const share = await revokeBoardShare({
    boardId: req.validated.params.boardId,
    shareId: req.validated.params.shareId,
    ownerId: req.user._id,
  });
  return sendSuccess(res, { message: 'Share link revoked.', data: { share } });
});

export const regenerateShare = asyncHandler(async (req, res) => {
  const result = await regenerateBoardShare({
    boardId: req.validated.params.boardId,
    shareId: req.validated.params.shareId,
    ownerId: req.user._id,
  });
  return sendSuccess(res, { message: 'Share link regenerated.', data: result });
});

export const updatePrivacy = asyncHandler(async (req, res) => {
  const result = await updateBoardPrivacy({
    boardId: req.validated.params.boardId,
    ownerId: req.user._id,
    mode: req.body.mode,
    confirmPublic: req.body.confirmPublic,
  });
  return sendSuccess(res, { message: 'Board privacy updated.', data: result });
});

export const getSharedBoard = asyncHandler(async (req, res) => {
  noStore(res);
  const result = await getPublicBoardShare({
    token: req.validated.params.token,
    accessToken: req.get('x-board-share-access'),
  });
  return sendSuccess(res, { message: 'Shared board loaded.', data: result });
});

export const verifySharePassword = asyncHandler(async (req, res) => {
  noStore(res);
  const result = await verifyBoardSharePassword({
    token: req.validated.params.token,
    password: req.body.password,
  });
  return sendSuccess(res, { message: 'Share password verified.', data: result });
});

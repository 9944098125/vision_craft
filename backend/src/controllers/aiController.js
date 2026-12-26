import { HTTP_STATUS } from '../constants/httpStatus.js';
import {
  generateAffirmationsWithAi,
  generateCaptionsWithAi,
  generateImagePromptWithAi,
  getPublicAiStatus,
  getUserAiUsage,
  refineGoalWithAi,
  suggestScenesWithAi,
  suggestThemesWithAi,
} from '../services/aiService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function createAbortSignalForRequest(req, res) {
  const controller = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) controller.abort();
  });
  return controller.signal;
}

export const getStatus = asyncHandler(async (_req, res) => {
  const data = getPublicAiStatus();
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: data.enabled ? 'AI assistance is available' : 'AI assistance is currently disabled',
    data,
  });
});

export const getUsage = asyncHandler(async (req, res) => {
  const data = await getUserAiUsage(req.user._id);
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'AI usage retrieved successfully',
    data,
  });
});

export const refineGoal = asyncHandler(async (req, res) => {
  const data = await refineGoalWithAi(
    req.user._id,
    req.body,
    createAbortSignalForRequest(req, res)
  );
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Goal refinement suggestions ready',
    data,
  });
});

export const suggestThemes = asyncHandler(async (req, res) => {
  const data = await suggestThemesWithAi(
    req.user._id,
    req.body,
    createAbortSignalForRequest(req, res)
  );
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Theme recommendations ready',
    data,
  });
});

export const suggestScenes = asyncHandler(async (req, res) => {
  const data = await suggestScenesWithAi(
    req.user._id,
    req.body,
    createAbortSignalForRequest(req, res)
  );
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Scene suggestions ready',
    data,
  });
});

export const generateCaptions = asyncHandler(async (req, res) => {
  const data = await generateCaptionsWithAi(
    req.user._id,
    req.body,
    createAbortSignalForRequest(req, res)
  );
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Caption suggestions ready',
    data,
  });
});

export const generateAffirmations = asyncHandler(async (req, res) => {
  const data = await generateAffirmationsWithAi(
    req.user._id,
    req.body,
    createAbortSignalForRequest(req, res)
  );
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Affirmation suggestions ready',
    data,
  });
});

export const generateImagePrompt = asyncHandler(async (req, res) => {
  const data = await generateImagePromptWithAi(
    req.user._id,
    req.body,
    createAbortSignalForRequest(req, res)
  );
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Image prompt ready',
    data,
  });
});

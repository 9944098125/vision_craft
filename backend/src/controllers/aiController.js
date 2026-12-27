import { HTTP_STATUS } from '../constants/httpStatus.js';
import {
  analyzeImageWithAi,
  assistTextWithAi,
  breakdownGoalWithAi,
  chatWithAi,
  createSavedPrompt,
  deleteSavedPrompt,
  generateAffirmationsWithAi,
  generateBoardContentWithAi,
  generateBoardDraftWithAi,
  generateCaptionsWithAi,
  generateGoalsWithAi,
  generateImagePromptWithAi,
  getPublicAiStatus,
  getUserAiUsage,
  listSavedPrompts,
  organizeBoardWithAi,
  recommendDesignWithAi,
  recommendResizeLayoutWithAi,
  recommendTemplatesWithAi,
  refineGoalWithAi,
  reviewBoardWithAi,
  generateSocialCaptionsWithAi,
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

export const generateGoals = asyncHandler(async (req, res) => {
  const data = await generateGoalsWithAi(
    req.user._id,
    req.body,
    createAbortSignalForRequest(req, res)
  );
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Goal suggestions ready',
    data,
  });
});

export const breakdownGoal = asyncHandler(async (req, res) => {
  const data = await breakdownGoalWithAi(
    req.user._id,
    req.body,
    createAbortSignalForRequest(req, res)
  );
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Goal action plan ready',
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

export const boardContent = asyncHandler(async (req, res) => {
  const data = await generateBoardContentWithAi(
    req.user._id,
    req.body,
    createAbortSignalForRequest(req, res)
  );
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Board content suggestions ready',
    data,
  });
});

export const textAssist = asyncHandler(async (req, res) => {
  const data = await assistTextWithAi(
    req.user._id,
    req.body,
    createAbortSignalForRequest(req, res)
  );
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Text suggestions ready',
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

export const analyzeImage = asyncHandler(async (req, res) => {
  const data = await analyzeImageWithAi(
    req.user._id,
    req.body,
    createAbortSignalForRequest(req, res)
  );
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Image analysis ready',
    data,
  });
});

export const recommendDesign = asyncHandler(async (req, res) => {
  const data = await recommendDesignWithAi(
    req.user._id,
    req.body,
    createAbortSignalForRequest(req, res)
  );
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Design recommendations ready',
    data,
  });
});

export const recommendTemplates = asyncHandler(async (req, res) => {
  const data = await recommendTemplatesWithAi(
    req.user._id,
    req.body,
    createAbortSignalForRequest(req, res)
  );
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Template recommendations ready',
    data,
  });
});

export const organizeBoard = asyncHandler(async (req, res) => {
  const data = await organizeBoardWithAi(
    req.user._id,
    req.body,
    createAbortSignalForRequest(req, res)
  );
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Board organization suggestions ready',
    data,
  });
});

export const reviewBoard = asyncHandler(async (req, res) => {
  const data = await reviewBoardWithAi(
    req.user._id,
    req.body,
    createAbortSignalForRequest(req, res)
  );
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Board review ready',
    data,
  });
});

export const recommendResizeLayout = asyncHandler(async (req, res) => {
  const data = await recommendResizeLayoutWithAi(
    req.user._id,
    req.body,
    createAbortSignalForRequest(req, res)
  );
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Resize layout recommendations ready',
    data,
  });
});

export const socialCaptions = asyncHandler(async (req, res) => {
  const data = await generateSocialCaptionsWithAi(
    req.user._id,
    req.body,
    createAbortSignalForRequest(req, res)
  );
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Social captions ready',
    data,
  });
});

export const boardGeneration = asyncHandler(async (req, res) => {
  const data = await generateBoardDraftWithAi(
    req.user._id,
    req.body,
    createAbortSignalForRequest(req, res)
  );
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Vision board draft generated',
    data,
  });
});

export const chat = asyncHandler(async (req, res) => {
  const data = await chatWithAi(req.user._id, req.body, createAbortSignalForRequest(req, res));
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Assistant reply ready',
    data,
  });
});

export const getSavedPrompts = asyncHandler(async (req, res) => {
  const items = await listSavedPrompts(req.user._id);
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Saved prompts retrieved successfully',
    data: { prompts: items },
  });
});

export const savePrompt = asyncHandler(async (req, res) => {
  const prompt = await createSavedPrompt(req.user._id, req.body);
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.CREATED,
    message: 'Prompt saved successfully',
    data: { prompt },
  });
});

export const removeSavedPrompt = asyncHandler(async (req, res) => {
  const data = await deleteSavedPrompt(req.user._id, req.params.promptId);
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Saved prompt deleted',
    data,
  });
});

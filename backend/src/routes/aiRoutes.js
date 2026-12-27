import { Router } from 'express';
import {
  analyzeImage,
  boardContent,
  boardGeneration,
  breakdownGoal,
  chat,
  generateAffirmations,
  generateCaptions,
  generateGoals,
  generateImagePrompt,
  getSavedPrompts,
  getStatus,
  getUsage,
  organizeBoard,
  recommendDesign,
  recommendResizeLayout,
  recommendTemplates,
  refineGoal,
  removeSavedPrompt,
  reviewBoard,
  savePrompt,
  socialCaptions,
  suggestScenes,
  suggestThemes,
  textAssist,
} from '../controllers/aiController.js';
import { requireAuth } from '../middleware/auth.js';
import { createRateLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import {
  analyzeImageBodySchema,
  boardContentBodySchema,
  boardGenerationBodySchema,
  boardIdOnlyBodySchema,
  breakdownGoalBodySchema,
  chatBodySchema,
  generateAffirmationsBodySchema,
  generateCaptionsBodySchema,
  generateGoalsBodySchema,
  generateImagePromptBodySchema,
  recommendDesignBodySchema,
  recommendTemplatesBodySchema,
  refineGoalBodySchema,
  resizeRecommendationsBodySchema,
  savedPromptParamsSchema,
  savePromptBodySchema,
  socialCaptionsBodySchema,
  suggestScenesBodySchema,
  suggestThemesBodySchema,
  textAssistBodySchema,
} from '../validators/aiSchemas.js';

export function createAiRouter({ enableAiRateLimit = true } = {}) {
  const router = Router();

  const aiRateLimiter = enableAiRateLimit
    ? createRateLimiter({
        windowMs: 60 * 1000,
        max: 12,
        message: 'Too many AI requests. Please pause for a moment and try again.',
        keyGenerator: (req) =>
          req.user?._id ? `user:${req.user._id}` : req.ip || req.socket?.remoteAddress || 'unknown',
      })
    : (_req, _res, next) => next();

  router.get('/status', getStatus);

  router.use(requireAuth);

  router.get('/usage', getUsage);

  router.get('/saved-prompts', getSavedPrompts);
  router.post('/saved-prompts', validate({ body: savePromptBodySchema }), savePrompt);
  router.delete(
    '/saved-prompts/:promptId',
    validate({ params: savedPromptParamsSchema }),
    removeSavedPrompt
  );

  router.post('/refine-goal', aiRateLimiter, validate({ body: refineGoalBodySchema }), refineGoal);
  router.post(
    '/generate-goals',
    aiRateLimiter,
    validate({ body: generateGoalsBodySchema }),
    generateGoals
  );
  router.post(
    '/breakdown-goal',
    aiRateLimiter,
    validate({ body: breakdownGoalBodySchema }),
    breakdownGoal
  );
  router.post(
    '/suggest-themes',
    aiRateLimiter,
    validate({ body: suggestThemesBodySchema }),
    suggestThemes
  );
  router.post(
    '/suggest-scenes',
    aiRateLimiter,
    validate({ body: suggestScenesBodySchema }),
    suggestScenes
  );
  router.post(
    '/board-content',
    aiRateLimiter,
    validate({ body: boardContentBodySchema }),
    boardContent
  );
  router.post('/text-assist', aiRateLimiter, validate({ body: textAssistBodySchema }), textAssist);
  router.post(
    '/generate-captions',
    aiRateLimiter,
    validate({ body: generateCaptionsBodySchema }),
    generateCaptions
  );
  router.post(
    '/generate-affirmations',
    aiRateLimiter,
    validate({ body: generateAffirmationsBodySchema }),
    generateAffirmations
  );
  router.post(
    '/generate-image-prompt',
    aiRateLimiter,
    validate({ body: generateImagePromptBodySchema }),
    generateImagePrompt
  );
  router.post(
    '/analyze-image',
    aiRateLimiter,
    validate({ body: analyzeImageBodySchema }),
    analyzeImage
  );
  router.post(
    '/recommend-design',
    aiRateLimiter,
    validate({ body: recommendDesignBodySchema }),
    recommendDesign
  );
  router.post(
    '/recommend-templates',
    aiRateLimiter,
    validate({ body: recommendTemplatesBodySchema }),
    recommendTemplates
  );
  router.post(
    '/organize-board',
    aiRateLimiter,
    validate({ body: boardIdOnlyBodySchema }),
    organizeBoard
  );
  router.post(
    '/review-board',
    aiRateLimiter,
    validate({ body: boardIdOnlyBodySchema }),
    reviewBoard
  );
  router.post(
    '/resize-recommendations',
    aiRateLimiter,
    validate({ body: resizeRecommendationsBodySchema }),
    recommendResizeLayout
  );
  router.post(
    '/captions',
    aiRateLimiter,
    validate({ body: socialCaptionsBodySchema }),
    socialCaptions
  );
  router.post(
    '/board-generation',
    aiRateLimiter,
    validate({ body: boardGenerationBodySchema }),
    boardGeneration
  );
  router.post('/chat', aiRateLimiter, validate({ body: chatBodySchema }), chat);

  return router;
}

export default createAiRouter();

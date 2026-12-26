import { Router } from 'express';
import {
  generateAffirmations,
  generateCaptions,
  generateImagePrompt,
  getStatus,
  getUsage,
  refineGoal,
  suggestScenes,
  suggestThemes,
} from '../controllers/aiController.js';
import { requireAuth } from '../middleware/auth.js';
import { createRateLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import {
  generateAffirmationsBodySchema,
  generateCaptionsBodySchema,
  generateImagePromptBodySchema,
  refineGoalBodySchema,
  suggestScenesBodySchema,
  suggestThemesBodySchema,
} from '../validators/aiSchemas.js';

export function createAiRouter({ enableAiRateLimit = true } = {}) {
  const router = Router();

  const aiRateLimiter = enableAiRateLimit
    ? createRateLimiter({
        windowMs: 60 * 1000,
        max: 10,
        message: 'Too many AI requests. Please pause for a moment and try again.',
        keyGenerator: (req) =>
          req.user?._id ? `user:${req.user._id}` : req.ip || req.socket?.remoteAddress || 'unknown',
      })
    : (_req, _res, next) => next();

  // Safe public availability endpoint (no secrets, no auth required)
  router.get('/status', getStatus);

  // Authenticated endpoints
  router.use(requireAuth);

  router.get('/usage', getUsage);

  router.post('/refine-goal', aiRateLimiter, validate({ body: refineGoalBodySchema }), refineGoal);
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

  return router;
}

export default createAiRouter();

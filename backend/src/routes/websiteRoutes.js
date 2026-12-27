import { Router } from 'express';
import {
  createWebsite,
  getPublicWebsite,
  getWebsite,
  publishWebsite,
  unpublishWebsite,
  updateWebsite,
} from '../controllers/websiteController.js';
import { requireAuth } from '../middleware/auth.js';
import { createRateLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema } from '../validators/commonSchemas.js';
import {
  createWebsiteBodySchema,
  publishWebsiteBodySchema,
  updateWebsiteBodySchema,
  websiteSlugParamsSchema,
} from '../validators/websiteSchemas.js';

const boardIdParams = idParamSchema('boardId');

export const ownerWebsiteRouter = Router();
ownerWebsiteRouter.use('/boards/:boardId/website', requireAuth);

ownerWebsiteRouter.post(
  '/boards/:boardId/website',
  validate({ params: boardIdParams, body: createWebsiteBodySchema }),
  createWebsite
);
ownerWebsiteRouter.get('/boards/:boardId/website', validate({ params: boardIdParams }), getWebsite);
ownerWebsiteRouter.patch(
  '/boards/:boardId/website',
  validate({ params: boardIdParams, body: updateWebsiteBodySchema }),
  updateWebsite
);
ownerWebsiteRouter.post(
  '/boards/:boardId/website/publish',
  validate({ params: boardIdParams, body: publishWebsiteBodySchema }),
  publishWebsite
);
ownerWebsiteRouter.post(
  '/boards/:boardId/website/unpublish',
  validate({ params: boardIdParams }),
  unpublishWebsite
);

export function createPublicWebsiteRouter({ enableRateLimit = true } = {}) {
  const router = Router();
  const limiter = enableRateLimit
    ? createRateLimiter({
        windowMs: 60 * 1000,
        max: 60,
        message: 'Too many requests for this website. Please try again shortly.',
        keyGenerator: (req) =>
          `site:${req.params.slug || 'unknown'}:${req.ip || req.socket?.remoteAddress || 'unknown'}`,
      })
    : (_req, _res, next) => next();

  router.get(
    '/websites/:slug',
    limiter,
    validate({ params: websiteSlugParamsSchema }),
    getPublicWebsite
  );

  return router;
}

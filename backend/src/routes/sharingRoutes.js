import { Router } from 'express';
import crypto from 'node:crypto';
import {
  createShare,
  getSharedBoard,
  listShares,
  regenerateShare,
  revokeShare,
  updatePrivacy,
  updateShare,
  verifySharePassword,
} from '../controllers/sharingController.js';
import { requireAuth } from '../middleware/auth.js';
import { createRateLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import {
  boardPrivacyBodySchema,
  boardShareIdParamsSchema,
  boardShareParamsSchema,
  createBoardShareBodySchema,
  publicShareParamsSchema,
  updateBoardShareBodySchema,
  verifySharePasswordBodySchema,
} from '../validators/sharingSchemas.js';

export const ownerSharingRouter = Router();
ownerSharingRouter.use('/boards/:boardId/shares', requireAuth);
ownerSharingRouter.use('/boards/:boardId/privacy', requireAuth);
ownerSharingRouter.post(
  '/boards/:boardId/shares',
  validate({ params: boardShareParamsSchema, body: createBoardShareBodySchema }),
  createShare
);
ownerSharingRouter.get(
  '/boards/:boardId/shares',
  validate({ params: boardShareParamsSchema }),
  listShares
);
ownerSharingRouter.patch(
  '/boards/:boardId/shares/:shareId',
  validate({ params: boardShareIdParamsSchema, body: updateBoardShareBodySchema }),
  updateShare
);
ownerSharingRouter.delete(
  '/boards/:boardId/shares/:shareId',
  validate({ params: boardShareIdParamsSchema }),
  revokeShare
);
ownerSharingRouter.post(
  '/boards/:boardId/shares/:shareId/regenerate',
  validate({ params: boardShareIdParamsSchema }),
  regenerateShare
);
ownerSharingRouter.patch(
  '/boards/:boardId/privacy',
  validate({ params: boardShareParamsSchema, body: boardPrivacyBodySchema }),
  updatePrivacy
);

export function createPublicSharingRouter({ enableRateLimit = true } = {}) {
  const router = Router();
  if (enableRateLimit) {
    router.use(
      '/shares/:token/verify-password',
      createRateLimiter({
        windowMs: 15 * 60 * 1000,
        max: 8,
        message: 'Too many password attempts. Please try again later.',
        // Keep raw share tokens out of the limiter's in-memory key table.
        keyGenerator: (req) =>
          crypto
            .createHash('sha256')
            .update(`${req.params.token}:${req.ip || 'unknown'}`)
            .digest('hex'),
      })
    );
  }
  router.get('/shares/:token', validate({ params: publicShareParamsSchema }), getSharedBoard);
  router.post(
    '/shares/:token/verify-password',
    validate({ params: publicShareParamsSchema, body: verifySharePasswordBodySchema }),
    verifySharePassword
  );
  return router;
}

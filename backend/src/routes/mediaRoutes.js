import { Router } from 'express';
import {
  bulkRemove,
  getOne,
  getStats,
  listMedia,
  removeOne,
  updateOne,
  uploadMedia,
} from '../controllers/mediaController.js';
import { requireAuth } from '../middleware/auth.js';
import { createRateLimiter } from '../middleware/rateLimiter.js';
import { handleImageUpload } from '../middleware/uploadMiddleware.js';
import { validate } from '../middleware/validate.js';
import {
  bulkDeleteMediaBodySchema,
  deleteMediaQuerySchema,
  idParamSchema,
  listMediaQuerySchema,
  updateMediaBodySchema,
} from '../validators/index.js';

export function createMediaRouter({ enableUploadRateLimit = true } = {}) {
  const router = Router();
  const assetIdParams = idParamSchema('assetId');
  const uploadLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 40,
    message: 'Too many image uploads in a short period. Please wait a few minutes.',
  });

  router.use(requireAuth);

  // Static subpaths before /:assetId
  router.get('/stats', getStats);
  router.post(
    '/upload',
    ...(enableUploadRateLimit ? [uploadLimiter] : []),
    handleImageUpload,
    uploadMedia
  );
  router.post('/bulk-delete', validate({ body: bulkDeleteMediaBodySchema }), bulkRemove);

  router.get('/', validate({ query: listMediaQuerySchema }), listMedia);
  router.get('/:assetId', validate({ params: assetIdParams }), getOne);
  router.patch(
    '/:assetId',
    validate({ params: assetIdParams, body: updateMediaBodySchema }),
    updateOne
  );
  router.delete(
    '/:assetId',
    validate({ params: assetIdParams, query: deleteMediaQuerySchema }),
    removeOne
  );

  return router;
}

export default createMediaRouter();

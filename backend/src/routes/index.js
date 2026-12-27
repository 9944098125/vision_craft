import { Router } from 'express';
import healthRoutes from './healthRoutes.js';
import { createAuthRouter } from './authRoutes.js';
import boardRoutes from './boardRoutes.js';
import { createMediaRouter } from './mediaRoutes.js';
import templateRoutes from './templateRoutes.js';
import visionRoutes from './visionRoutes.js';
import { createAiRouter } from './aiRoutes.js';
import { createPublicSharingRouter, ownerSharingRouter } from './sharingRoutes.js';
import { createPublicWebsiteRouter, ownerWebsiteRouter } from './websiteRoutes.js';

export function createApiRouter(options = {}) {
  const router = Router();

  router.use('/health', healthRoutes);
  router.use('/auth', createAuthRouter({ enableAuthRateLimit: options.enableRateLimit !== false }));
  router.use('/', ownerSharingRouter);
  router.use('/', ownerWebsiteRouter);
  router.use(
    '/public',
    createPublicSharingRouter({ enableRateLimit: options.enableRateLimit !== false })
  );
  router.use(
    '/public',
    createPublicWebsiteRouter({ enableRateLimit: options.enableRateLimit !== false })
  );
  router.use('/boards', boardRoutes);
  router.use('/vision', visionRoutes);
  router.use('/templates', templateRoutes);
  router.use('/ai', createAiRouter({ enableAiRateLimit: options.enableRateLimit !== false }));
  router.use(
    '/media',
    createMediaRouter({ enableUploadRateLimit: options.enableRateLimit !== false })
  );

  return router;
}

export default createApiRouter();

import { env } from '../config/env.js';
import { getDatabaseStatus } from '../config/database.js';
import { getCloudinaryStatus } from '../config/cloudinary.js';
import { getAiProviderStatus } from '../integrations/ai/aiProvider.js';
import { getImageProviderStatus } from '../integrations/ai/imageProvider.js';
import { getEmailProviderStatus } from '../integrations/email/emailProvider.js';

/**
 * Gathers real-time runtime and integration status for the API health check.
 */
export function getHealthStatus() {
  const database = getDatabaseStatus();

  return {
    service: 'visioncraft-api',
    version: 'v1',
    status: 'ok',
    environment: env.NODE_ENV,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    integrations: {
      database,
      cloudinary: getCloudinaryStatus(),
      ai: getAiProviderStatus(),
      imageGeneration: getImageProviderStatus(),
      email: getEmailProviderStatus(),
    },
  };
}

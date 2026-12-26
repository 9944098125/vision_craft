import { env } from '../../config/env.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { ApiError } from '../../utils/apiError.js';

/**
 * Separate optional image-generation provider adapter interface.
 */
export function getImageProviderStatus() {
  return {
    enabled: env.IMAGE_GEN_ENABLED,
    provider: env.IMAGE_GEN_PROVIDER || null,
    configured: env.integrations.imageGenConfigured,
    model: env.IMAGE_GEN_MODEL || null,
  };
}

export function createImageAiProvider() {
  const status = getImageProviderStatus();

  return {
    ...status,
    async generateImage() {
      if (!status.enabled || !status.configured) {
        throw new ApiError(
          HTTP_STATUS.SERVICE_UNAVAILABLE,
          'AI image generation provider is not enabled or configured'
        );
      }

      throw new ApiError(
        HTTP_STATUS.SERVICE_UNAVAILABLE,
        'AI image generation implementation will be added in a future phase'
      );
    },
  };
}

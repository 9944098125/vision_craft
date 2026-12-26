import { env } from './env.js';
import { getAiProviderStatus } from '../integrations/ai/aiProvider.js';
import { getImageProviderStatus } from '../integrations/ai/imageProvider.js';

/**
 * Centralized AI configuration facade backed by provider-independent adapters.
 * Never makes outbound AI calls during startup or configuration reads.
 */
export const aiConfig = Object.freeze({
  enabled: env.AI_ENABLED,
  provider: env.AI_PROVIDER,
  baseUrl:
    env.AI_PROVIDER === 'openai'
      ? env.OPENAI_BASE_URL || 'https://api.openai.com/v1'
      : env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1',
  model: env.AI_PROVIDER === 'openai' ? env.OPENAI_MODEL || null : env.OPENROUTER_MODEL || null,
  maxRequestsPerUserPerDay: env.AI_MAX_REQUESTS_PER_USER_PER_DAY,
  maxOutputTokens: env.AI_MAX_OUTPUT_TOKENS,
  requestTimeoutMs: env.AI_REQUEST_TIMEOUT_MS,
  imageGenerationEnabled: env.IMAGE_GEN_ENABLED,
  getStatus() {
    return {
      text: getAiProviderStatus(),
      imageGeneration: getImageProviderStatus(),
    };
  },
});

export default aiConfig;

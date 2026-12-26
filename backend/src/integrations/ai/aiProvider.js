import { env } from '../../config/env.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { ApiError } from '../../utils/apiError.js';

/**
 * Resolves active provider credentials without ever logging or returning secrets.
 */
function resolveProviderConfig(config = env) {
  const provider = config.AI_PROVIDER || 'openrouter';
  if (provider === 'openai') {
    return {
      provider: 'openai',
      apiKey: config.OPENAI_API_KEY || null,
      model: config.OPENAI_MODEL || null,
      baseUrl: (config.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, ''),
    };
  }
  return {
    provider: 'openrouter',
    apiKey: config.OPEN_ROUTER_API_KEY || null,
    model: config.OPENROUTER_MODEL || null,
    baseUrl: (config.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1').replace(/\/+$/, ''),
  };
}

/**
 * Safe public status for health checks and /api/v1/ai/status.
 * Never includes API keys, raw provider errors, or billing details.
 */
export function getAiProviderStatus(config = env) {
  const resolved = resolveProviderConfig(config);
  const configured = Boolean(config.AI_ENABLED && resolved.apiKey && resolved.model);
  return {
    enabled: Boolean(config.AI_ENABLED),
    provider: resolved.provider,
    configured,
    keyPresent: Boolean(resolved.apiKey),
    model: configured ? resolved.model : null,
    supportsVision: Boolean(configured && config.AI_IMAGE_ANALYSIS_ENABLED !== false),
  };
}

/**
 * Extracts a JSON object string cleanly if a provider wraps output in markdown code fences.
 */
function parseJsonContent(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    throw new ApiError(
      HTTP_STATUS.BAD_GATEWAY,
      'AI returned an empty response. Please try again.',
      [],
      'AI_MALFORMED_OUTPUT'
    );
  }
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    throw new ApiError(
      HTTP_STATUS.BAD_GATEWAY,
      'AI returned an unexpected format. Please regenerate.',
      [],
      'AI_MALFORMED_OUTPUT'
    );
  }
}

/**
 * Maps upstream HTTP failure status codes to safe, actionable ApiErrors.
 */
function mapProviderHttpError(status, provider) {
  if (status === 401 || status === 403) {
    return new ApiError(
      HTTP_STATUS.SERVICE_UNAVAILABLE,
      `AI service (${provider}) authentication failed. Please contact the administrator.`,
      [],
      'AI_AUTH_ERROR'
    );
  }
  if (status === 429) {
    return new ApiError(
      HTTP_STATUS.TOO_MANY_REQUESTS,
      'AI provider rate limit or quota reached. Please try again in a moment.',
      [],
      'AI_PROVIDER_RATE_LIMIT'
    );
  }
  if (status === 402) {
    return new ApiError(
      HTTP_STATUS.SERVICE_UNAVAILABLE,
      'AI provider quota is temporarily exhausted. Please try again later.',
      [],
      'AI_QUOTA_EXHAUSTED'
    );
  }
  if (status === 404) {
    return new ApiError(
      HTTP_STATUS.SERVICE_UNAVAILABLE,
      `The configured AI model is unavailable on ${provider}. Please verify the model name.`,
      [],
      'AI_MODEL_UNAVAILABLE'
    );
  }
  if (status === 408 || status === 504) {
    return new ApiError(
      HTTP_STATUS.GATEWAY_TIMEOUT || 504,
      'AI request timed out. Please try again.',
      [],
      'AI_TIMEOUT'
    );
  }
  return new ApiError(
    HTTP_STATUS.BAD_GATEWAY,
    'AI service is temporarily unavailable. Please try again later.',
    [],
    'AI_PROVIDER_ERROR'
  );
}

/**
 * Provider-independent text & multimodal AI adapter.
 * Uses OpenAI-compatible Chat Completions over native fetch (works for OpenRouter and OpenAI).
 */
export function createTextAiProvider({ config = env, fetchImpl = globalThis.fetch } = {}) {
  const status = getAiProviderStatus(config);
  const resolved = resolveProviderConfig(config);
  const timeoutMs = config.AI_REQUEST_TIMEOUT_MS || 30000;
  const maxOutputTokens = config.AI_MAX_OUTPUT_TOKENS || 1200;

  return {
    ...status,
    async generateStructuredJson({
      systemPrompt,
      userPayload,
      images = [],
      signal,
      temperature = 0.6,
      maxTokens,
    }) {
      if (!status.enabled || !status.configured) {
        throw new ApiError(
          HTTP_STATUS.SERVICE_UNAVAILABLE,
          'AI assistance is currently disabled or not configured.',
          [],
          'AI_DISABLED'
        );
      }

      const validImages = Array.isArray(images)
        ? images.filter((img) => typeof img?.url === 'string' && /^https:\/\//i.test(img.url))
        : [];

      if (validImages.length > 0 && !status.supportsVision) {
        throw new ApiError(
          HTTP_STATUS.SERVICE_UNAVAILABLE,
          'AI image analysis is disabled or not supported by the current configuration.',
          [],
          'AI_VISION_UNSUPPORTED'
        );
      }

      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, timeoutMs);

      const onExternalAbort = () => controller.abort();
      if (signal) {
        if (signal.aborted) {
          clearTimeout(timer);
          throw new ApiError(499, 'AI request was cancelled.', [], 'AI_CANCELLED');
        }
        signal.addEventListener('abort', onExternalAbort, { once: true });
      }

      const headers = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${resolved.apiKey}`,
      };
      if (resolved.provider === 'openrouter') {
        headers['HTTP-Referer'] = config.CLIENT_URL || 'http://localhost:3000';
        headers['X-Title'] = 'VisionCraft';
      }

      const userContent =
        validImages.length > 0
          ? [
              { type: 'text', text: JSON.stringify(userPayload) },
              ...validImages.map((img) => ({
                type: 'image_url',
                image_url: { url: img.url, detail: 'low' },
              })),
            ]
          : JSON.stringify(userPayload);

      const safeMaxTokens = maxTokens
        ? Math.min(maxOutputTokens, Math.max(100, Number(maxTokens) || maxOutputTokens))
        : maxOutputTokens;

      const sendRequest = async ({ includeResponseFormat = true, disableReasoning = true }) => {
        const payload = {
          model: resolved.model,
          temperature,
          max_tokens: safeMaxTokens,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userContent },
          ],
        };
        if (includeResponseFormat) {
          payload.response_format = { type: 'json_object' };
        }
        // Disable hidden chain-of-thought on reasoning-capable OpenRouter models so JSON isn't truncated and responses are 5-6x faster
        if (disableReasoning && resolved.provider === 'openrouter') {
          payload.reasoning = { enabled: false };
        }
        return fetchImpl(`${resolved.baseUrl}/chat/completions`, {
          method: 'POST',
          headers,
          signal: controller.signal,
          body: JSON.stringify(payload),
        });
      };

      try {
        let includeResponseFormat = true;
        let disableReasoning = true;
        let response = await sendRequest({ includeResponseFormat, disableReasoning });

        // Retry once cleanly if a model rejects json_object response_format or reasoning param with HTTP 400
        if (response.status === 400) {
          const errorText = await response.text().catch(() => '');
          const lowered = errorText.toLowerCase();
          if (
            validImages.length > 0 &&
            (lowered.includes('image') || lowered.includes('vision') || lowered.includes('multimodal'))
          ) {
            throw new ApiError(
              HTTP_STATUS.BAD_REQUEST,
              'The configured AI model does not support image analysis.',
              [],
              'AI_VISION_UNSUPPORTED'
            );
          }
          let shouldRetry = false;
          if (lowered.includes('reasoning')) {
            disableReasoning = false;
            shouldRetry = true;
          }
          if (lowered.includes('response_format') || lowered.includes('json_object')) {
            includeResponseFormat = false;
            shouldRetry = true;
          }
          if (shouldRetry) {
            response = await sendRequest({ includeResponseFormat, disableReasoning });
          } else {
            throw mapProviderHttpError(response.status, resolved.provider);
          }
        }

        if (!response.ok) {
          throw mapProviderHttpError(response.status, resolved.provider);
        }

        const body = await response.json();
        const choice = body?.choices?.[0];
        if (choice?.finish_reason === 'length' && !choice?.message?.content?.trim()) {
          throw new ApiError(
            HTTP_STATUS.BAD_GATEWAY,
            'AI ran out of output space before finishing. Please try a shorter request or regenerate.',
            [],
            'AI_TRUNCATED_OUTPUT'
          );
        }
        const rawText = choice?.message?.content;
        const parsed = parseJsonContent(rawText);

        const inputTokens = Math.max(0, Number(body?.usage?.prompt_tokens) || 0);
        const outputTokens = Math.max(0, Number(body?.usage?.completion_tokens) || 0);
        const totalTokens = Math.max(
          inputTokens + outputTokens,
          Number(body?.usage?.total_tokens) || 0
        );

        return {
          data: parsed,
          provider: resolved.provider,
          model: body?.model || resolved.model,
          usage: { inputTokens, outputTokens, totalTokens },
        };
      } catch (err) {
        if (err instanceof ApiError) throw err;
        if (timedOut) {
          throw new ApiError(504, 'AI request timed out. Please try again.', [], 'AI_TIMEOUT');
        }
        if (err?.name === 'AbortError') {
          throw new ApiError(499, 'AI request was cancelled.', [], 'AI_CANCELLED');
        }
        throw new ApiError(
          HTTP_STATUS.BAD_GATEWAY,
          'Unable to reach the AI service right now. Please try again.',
          [],
          'AI_NETWORK_ERROR'
        );
      } finally {
        clearTimeout(timer);
        if (signal) signal.removeEventListener('abort', onExternalAbort);
      }
    },
  };
}

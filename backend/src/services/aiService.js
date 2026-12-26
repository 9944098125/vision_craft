import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { createTextAiProvider, getAiProviderStatus } from '../integrations/ai/aiProvider.js';
import { getImageProviderStatus } from '../integrations/ai/imageProvider.js';
import { AIUsage } from '../models/AIUsage.js';
import { ApiError } from '../utils/apiError.js';
import {
  affirmationGenerationOutputSchema,
  captionGenerationOutputSchema,
  goalRefinementOutputSchema,
  imagePromptOutputSchema,
  sceneSuggestionsOutputSchema,
  themeSuggestionsOutputSchema,
} from '../validators/aiSchemas.js';
import {
  buildAffirmationGenerationPrompt,
  buildCaptionGenerationPrompt,
  buildGoalRefinementPrompt,
  buildImagePromptBuilder,
  buildSceneSuggestionsPrompt,
  buildThemeSuggestionsPrompt,
} from './aiPrompts.js';

const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_ENTRIES = 200;
const MAX_CONCURRENT_PER_USER = 2;

const responseCache = new Map();
const inFlightCounts = new Map();

let testProviderOverride = null;

/**
 * Allows automated tests to inject a deterministic mocked provider without making live API calls.
 */
export function setAiProviderForTests(providerOrNull) {
  testProviderOverride = providerOrNull;
  responseCache.clear();
  inFlightCounts.clear();
}

export function clearAiCacheForTests() {
  responseCache.clear();
  inFlightCounts.clear();
}

function getActiveProvider() {
  return testProviderOverride || createTextAiProvider();
}

function getUtcDayBounds(now = new Date()) {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const nextReset = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { start, nextReset };
}

/**
 * Strips any accidental HTML tags from model output strings so rendered text stays safe.
 */
function sanitizeStringsDeep(value) {
  if (typeof value === 'string') {
    return value.replace(/<[^>]*>/g, '').trim();
  }
  if (Array.isArray(value)) {
    return value.map(sanitizeStringsDeep);
  }
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = sanitizeStringsDeep(v);
    }
    return out;
  }
  return value;
}

function buildCacheKey(userId, operation, payload) {
  const hash = crypto
    .createHash('sha256')
    .update(JSON.stringify({ operation, payload }))
    .digest('hex')
    .slice(0, 24);
  return `${userId}:${operation}:${hash}`;
}

function getCachedValue(key) {
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    responseCache.delete(key);
    return null;
  }
  return entry.value;
}

function setCachedValue(key, value) {
  if (responseCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey) responseCache.delete(oldestKey);
  }
  responseCache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
}

/**
 * Public safe AI availability flags. Never exposes API keys, billing info, or internal errors.
 */
export function getPublicAiStatus() {
  const textStatus = testProviderOverride
    ? {
        enabled: Boolean(testProviderOverride.enabled),
        configured: Boolean(testProviderOverride.configured),
      }
    : getAiProviderStatus();
  const imageStatus = getImageProviderStatus();
  const available = Boolean(textStatus.enabled && textStatus.configured);

  return {
    enabled: available,
    features: {
      goalRefinement: available,
      themeSuggestions: available,
      sceneSuggestions: available,
      captionGeneration: available,
      affirmationGeneration: available,
      imagePromptGeneration: available,
      imageGeneration: Boolean(imageStatus.enabled && imageStatus.configured),
    },
    limits: {
      dailyRequestLimit: env.AI_MAX_REQUESTS_PER_USER_PER_DAY,
      maxOutputTokens: env.AI_MAX_OUTPUT_TOKENS,
    },
  };
}

/**
 * Returns owner-scoped AI usage summary for the authenticated user.
 */
export async function getUserAiUsage(userId) {
  const { start, nextReset } = getUtcDayBounds();
  const limit = env.AI_MAX_REQUESTS_PER_USER_PER_DAY;

  const [todayCount, totalsAgg, recent] = await Promise.all([
    AIUsage.countDocuments({
      user: userId,
      createdAt: { $gte: start },
      status: { $in: ['success', 'failed'] },
    }),
    AIUsage.aggregate([
      { $match: { user: userId, createdAt: { $gte: start } } },
      {
        $group: {
          _id: null,
          inputTokens: { $sum: '$inputTokens' },
          outputTokens: { $sum: '$outputTokens' },
          totalTokens: { $sum: '$totalTokens' },
        },
      },
    ]),
    AIUsage.find({ user: userId })
      .sort({ createdAt: -1 })
      .limit(10)
      .select('operation provider model status inputTokens outputTokens totalTokens createdAt')
      .lean(),
  ]);

  const tokenTotals = totalsAgg[0] || { inputTokens: 0, outputTokens: 0, totalTokens: 0 };

  return {
    usedToday: todayCount,
    dailyLimit: limit,
    remainingToday: Math.max(0, limit - todayCount),
    resetAt: nextReset.toISOString(),
    tokensToday: {
      inputTokens: tokenTotals.inputTokens || 0,
      outputTokens: tokenTotals.outputTokens || 0,
      totalTokens: tokenTotals.totalTokens || 0,
    },
    recent,
  };
}

async function recordUsage({
  userId,
  provider,
  operation,
  model,
  status,
  usage = {},
  boardId = null,
  latencyMs = null,
  errorCode = null,
}) {
  try {
    await AIUsage.create({
      user: userId,
      provider: provider || env.AI_PROVIDER || 'openrouter',
      operation,
      model: model || 'unconfigured',
      status,
      inputTokens: Math.max(0, usage.inputTokens || 0),
      outputTokens: Math.max(0, usage.outputTokens || 0),
      totalTokens: Math.max(
        0,
        usage.totalTokens || (usage.inputTokens || 0) + (usage.outputTokens || 0)
      ),
      metadata: {
        boardId: boardId || null,
        latencyMs: latencyMs !== null ? Math.max(0, Math.round(latencyMs)) : null,
        errorCode: errorCode || null,
      },
    });
  } catch {
    // Never fail the user response solely because usage telemetry write failed
  }
}

async function runAiGeneration({
  userId,
  operation,
  prompt,
  outputSchema,
  boardId = null,
  cachePayload = null,
  signal,
}) {
  const status = getPublicAiStatus();
  if (!status.enabled) {
    throw new ApiError(
      HTTP_STATUS.SERVICE_UNAVAILABLE,
      'AI assistance is currently disabled or not configured. You can continue editing manually.',
      [],
      'AI_DISABLED'
    );
  }

  // Check daily per-user quota BEFORE invoking the provider
  const { start, nextReset } = getUtcDayBounds();
  const dailyLimit = env.AI_MAX_REQUESTS_PER_USER_PER_DAY;
  const usedToday = await AIUsage.countDocuments({
    user: userId,
    createdAt: { $gte: start },
    status: { $in: ['success', 'failed'] },
  });

  if (usedToday >= dailyLimit) {
    await recordUsage({
      userId,
      operation,
      status: 'rate_limited',
      boardId,
      errorCode: 'AI_DAILY_LIMIT',
    });
    throw new ApiError(
      HTTP_STATUS.TOO_MANY_REQUESTS,
      `Daily AI usage limit reached (${dailyLimit} requests). Resets at ${nextReset.toISOString()}.`,
      [{ limit: dailyLimit, usedToday, resetAt: nextReset.toISOString() }],
      'AI_DAILY_LIMIT'
    );
  }

  // Return short-lived cached result for identical requests to prevent wasted spend
  const cacheKey = cachePayload ? buildCacheKey(userId, operation, cachePayload) : null;
  if (cacheKey) {
    const cached = getCachedValue(cacheKey);
    if (cached) {
      return {
        ...cached,
        cached: true,
        usageSummary: {
          usedToday,
          dailyLimit,
          remainingToday: Math.max(0, dailyLimit - usedToday),
          resetAt: nextReset.toISOString(),
        },
      };
    }
  }

  // Per-user concurrency guard
  const activeCount = inFlightCounts.get(String(userId)) || 0;
  if (activeCount >= MAX_CONCURRENT_PER_USER) {
    throw new ApiError(
      HTTP_STATUS.TOO_MANY_REQUESTS,
      'Please wait for your current AI request to finish before starting another.',
      [],
      'AI_CONCURRENT_LIMIT'
    );
  }

  inFlightCounts.set(String(userId), activeCount + 1);
  const startedAt = Date.now();
  const provider = getActiveProvider();

  try {
    const result = await provider.generateStructuredJson({
      systemPrompt: prompt.systemPrompt,
      userPayload: prompt.userPayload,
      signal,
    });

    const sanitized = sanitizeStringsDeep(result?.data);
    const parsed = outputSchema.safeParse(sanitized);

    if (!parsed.success) {
      const latencyMs = Date.now() - startedAt;
      await recordUsage({
        userId,
        provider: result?.provider,
        operation,
        model: result?.model,
        status: 'failed',
        usage: result?.usage,
        boardId,
        latencyMs,
        errorCode: 'AI_INVALID_SCHEMA',
      });
      throw new ApiError(
        HTTP_STATUS.BAD_GATEWAY,
        'AI returned an incomplete response. Please try regenerating.',
        [],
        'AI_INVALID_SCHEMA'
      );
    }

    const latencyMs = Date.now() - startedAt;
    await recordUsage({
      userId,
      provider: result?.provider,
      operation,
      model: result?.model,
      status: 'success',
      usage: result?.usage,
      boardId,
      latencyMs,
    });

    const payload = {
      result: parsed.data,
      isAiGenerated: true,
      model: result?.model || null,
      tokensUsed: result?.usage?.totalTokens || 0,
    };

    if (cacheKey) setCachedValue(cacheKey, payload);

    return {
      ...payload,
      cached: false,
      usageSummary: {
        usedToday: usedToday + 1,
        dailyLimit,
        remainingToday: Math.max(0, dailyLimit - (usedToday + 1)),
        resetAt: nextReset.toISOString(),
      },
    };
  } catch (err) {
    if (err?.code !== 'AI_INVALID_SCHEMA') {
      const latencyMs = Date.now() - startedAt;
      await recordUsage({
        userId,
        provider: provider?.provider,
        operation,
        model: provider?.model,
        status: err?.code === 'AI_CANCELLED' ? 'cancelled' : 'failed',
        boardId,
        latencyMs,
        errorCode: err?.code || 'AI_ERROR',
      });
    }
    throw err;
  } finally {
    const next = (inFlightCounts.get(String(userId)) || 1) - 1;
    if (next <= 0) inFlightCounts.delete(String(userId));
    else inFlightCounts.set(String(userId), next);
  }
}

export function refineGoalWithAi(userId, input, signal) {
  return runAiGeneration({
    userId,
    operation: 'goal_refinement',
    prompt: buildGoalRefinementPrompt(input),
    outputSchema: goalRefinementOutputSchema,
    boardId: input.boardId || null,
    cachePayload: input,
    signal,
  });
}

export function suggestThemesWithAi(userId, input, signal) {
  return runAiGeneration({
    userId,
    operation: 'theme_suggestions',
    prompt: buildThemeSuggestionsPrompt(input),
    outputSchema: themeSuggestionsOutputSchema,
    boardId: input.boardId || null,
    cachePayload: input,
    signal,
  });
}

export function suggestScenesWithAi(userId, input, signal) {
  return runAiGeneration({
    userId,
    operation: 'scene_suggestions',
    prompt: buildSceneSuggestionsPrompt(input),
    outputSchema: sceneSuggestionsOutputSchema,
    boardId: input.boardId || null,
    cachePayload: input,
    signal,
  });
}

export function generateCaptionsWithAi(userId, input, signal) {
  return runAiGeneration({
    userId,
    operation: 'caption_generation',
    prompt: buildCaptionGenerationPrompt(input),
    outputSchema: captionGenerationOutputSchema,
    boardId: input.boardId || null,
    cachePayload: input,
    signal,
  });
}

export function generateAffirmationsWithAi(userId, input, signal) {
  return runAiGeneration({
    userId,
    operation: 'affirmation_generation',
    prompt: buildAffirmationGenerationPrompt(input),
    outputSchema: affirmationGenerationOutputSchema,
    boardId: input.boardId || null,
    cachePayload: input,
    signal,
  });
}

export function generateImagePromptWithAi(userId, input, signal) {
  return runAiGeneration({
    userId,
    operation: 'image_prompt_generation',
    prompt: buildImagePromptBuilder(input),
    outputSchema: imagePromptOutputSchema,
    boardId: input.boardId || null,
    cachePayload: input,
    signal,
  });
}

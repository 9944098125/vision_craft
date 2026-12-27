import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { resolveFirstStepSectionTitle } from '../constants/boardGeneration.js';
import {
  SUPPORTED_COLOR_PALETTES,
  SUPPORTED_LAYOUT_IDS,
  SUPPORTED_LAYOUT_PRESETS,
  SUPPORTED_PALETTE_IDS,
  SUPPORTED_TYPOGRAPHY_IDS,
  SUPPORTED_TYPOGRAPHY_PAIRINGS,
} from '../constants/designOptions.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import {
  countCaptionCharacters,
  SOCIAL_CAPTION_PLATFORM_CONFIG,
} from '../constants/socialCaptions.js';
import { SYSTEM_TEMPLATES } from '../constants/systemTemplates.js';
import { createTextAiProvider, getAiProviderStatus } from '../integrations/ai/aiProvider.js';
import { getImageProviderStatus } from '../integrations/ai/imageProvider.js';
import {
  AIUsage,
  MediaAsset,
  SavedPrompt,
  Template,
  VisionBoard,
  VisionTheme,
} from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import {
  affirmationGenerationOutputSchema,
  boardContentOutputSchema,
  boardGenerationOutputSchema,
  boardOrganizationOutputSchema,
  boardReviewOutputSchema,
  captionGenerationOutputSchema,
  chatOutputSchema,
  designRecommendationsOutputSchema,
  generateGoalsOutputSchema,
  goalBreakdownOutputSchema,
  goalRefinementOutputSchema,
  imageAnalysisOutputSchema,
  imagePromptOutputSchema,
  resizeRecommendationsOutputSchema,
  sceneSuggestionsOutputSchema,
  socialCaptionsOutputSchema,
  templateRecommendationsOutputSchema,
  textAssistOutputSchema,
  themeSuggestionsOutputSchema,
} from '../validators/aiSchemas.js';
import {
  buildAffirmationGenerationPrompt,
  buildBoardContentPrompt,
  buildBoardGenerationPrompt,
  buildBoardOrganizationPrompt,
  buildBoardReviewPrompt,
  buildCaptionGenerationPrompt,
  buildChatAssistantPrompt,
  buildDesignRecommendationPrompt,
  buildGoalBreakdownPrompt,
  buildGoalGenerationPrompt,
  buildGoalRefinementPrompt,
  buildImageAnalysisPrompt,
  buildImagePromptBuilder,
  buildResizeRecommendationsPrompt,
  buildSceneSuggestionsPrompt,
  buildSocialCaptionsPrompt,
  buildTemplateRecommendationPrompt,
  buildTextAssistPrompt,
  buildThemeSuggestionsPrompt,
} from './aiPrompts.js';

const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_ENTRIES = 200;
const MAX_CONCURRENT_PER_USER = 2;

const responseCache = new Map();
const inFlightCounts = new Map();

let testProviderOverride = null;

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

async function loadOwnedBoardSummary(userId, boardId, { required = false } = {}) {
  if (!boardId) {
    if (required) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'A valid boardId is required.');
    }
    return null;
  }

  const board = await VisionBoard.findOne({
    _id: boardId,
    owner: userId,
    status: { $ne: 'deleted' },
  })
    .select('title description targetYear designSettings canvasSettings elements')
    .lean();

  if (!board) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Vision board not found.', [], 'BOARD_NOT_FOUND');
  }

  const themes = await VisionTheme.find({
    board: board._id,
    owner: userId,
    status: { $ne: 'archived' },
  })
    .select('name category goal measurableOutcome caption affirmation priority')
    .sort({ position: 1 })
    .limit(20)
    .lean();

  const categories = [...new Set(themes.map((t) => t.category).filter(Boolean))];
  const goals = themes
    .map((t) => (t.name || t.goal || '').slice(0, 120))
    .filter(Boolean)
    .slice(0, 20);

  const elements = (board.elements || []).slice(0, 40).map((el) => ({
    type: el.type,
    label: (el.metadata?.label || '').slice(0, 60),
    text: el.type === 'text' ? (el.content?.text || '').slice(0, 120) : undefined,
    caption: (el.content?.caption || '').slice(0, 100) || undefined,
    hidden: Boolean(el.hidden),
    positionBucket: el.y < (board.canvasSettings?.height || 800) / 2 ? 'upper' : 'lower',
  }));

  const textSnippets = elements
    .filter((el) => el.type === 'text' && el.text)
    .map((el) => el.text)
    .slice(0, 20);

  return {
    title: (board.title || '').slice(0, 120),
    description: (board.description || '').slice(0, 280),
    targetYear: board.targetYear || 2027,
    canvasSize: {
      width: board.canvasSettings?.width || 1280,
      height: board.canvasSettings?.height || 800,
    },
    currentPaletteId: board.designSettings?.paletteId || null,
    elementCount: (board.elements || []).length,
    imageCount: (board.elements || []).filter((e) => e.type === 'image').length,
    textCount: (board.elements || []).filter((e) => e.type === 'text').length,
    categories,
    goals,
    textSnippets,
    elements,
  };
}

async function loadOwnedMediaAsset(userId, assetId) {
  const asset = await MediaAsset.findOne({ _id: assetId, owner: userId })
    .select('displayName originalName secureUrl thumbnailUrl mimeType format dimensions')
    .lean();

  if (!asset) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Media asset not found.', [], 'MEDIA_NOT_FOUND');
  }

  const imageUrl = asset.thumbnailUrl || asset.secureUrl;
  if (!imageUrl || !/^https:\/\//i.test(imageUrl)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'This image does not have a secure HTTPS URL suitable for analysis.',
      [],
      'MEDIA_URL_UNSUPPORTED'
    );
  }

  return {
    id: String(asset._id),
    displayName: asset.displayName || asset.originalName || 'Image',
    originalName: asset.originalName || '',
    imageUrl,
    mimeType: asset.mimeType || 'image/jpeg',
    dimensions: asset.dimensions || null,
  };
}

async function loadAvailableTemplates(userId) {
  const systemList = SYSTEM_TEMPLATES.map((tpl) => ({
    id: tpl.id,
    name: tpl.name,
    category: tpl.category,
    description: tpl.description || '',
    tags: tpl.tags || [],
    isSystem: true,
  }));

  const personalDocs = await Template.find({ owner: userId, isActive: true })
    .select('name category description tags')
    .limit(20)
    .lean();

  const personalList = personalDocs.map((tpl) => ({
    id: String(tpl._id),
    name: tpl.name,
    category: tpl.category,
    description: tpl.description || '',
    tags: tpl.tags || [],
    isSystem: false,
  }));

  return [...systemList, ...personalList];
}

export function getPublicAiStatus() {
  const textStatus = testProviderOverride
    ? {
        enabled: Boolean(testProviderOverride.enabled),
        configured: Boolean(testProviderOverride.configured),
        provider: testProviderOverride.provider || 'mock',
        supportsVision:
          testProviderOverride.supportsVision !== undefined
            ? Boolean(testProviderOverride.supportsVision)
            : Boolean(testProviderOverride.enabled && testProviderOverride.configured),
      }
    : getAiProviderStatus();
  const imageStatus = getImageProviderStatus();
  const available = Boolean(textStatus.enabled && textStatus.configured);
  const visionAvailable = Boolean(available && textStatus.supportsVision);

  return {
    enabled: available,
    provider: available ? textStatus.provider || env.AI_PROVIDER : env.AI_PROVIDER,
    features: {
      goalRefinement: available,
      goalGeneration: available,
      goalBreakdown: available,
      themeSuggestions: available,
      sceneSuggestions: available,
      boardContent: available,
      textAssist: available,
      captionGeneration: available,
      affirmationGeneration: available,
      imagePromptGeneration: available,
      imageAnalysis: visionAvailable,
      designRecommendations: available,
      templateRecommendations: available,
      boardOrganization: available,
      boardReview: available,
      resizeRecommendations: available,
      socialCaptions: available,
      boardGeneration: available,
      chatAssistant: available,
      imageGeneration: Boolean(imageStatus.enabled && imageStatus.configured),
    },
    limits: {
      dailyRequestLimit: env.AI_MAX_REQUESTS_PER_USER_PER_DAY,
      maxOutputTokens: env.AI_MAX_OUTPUT_TOKENS,
    },
  };
}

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
    // Telemetry write failures must not break user responses
  }
}

async function runAiGeneration({
  userId,
  operation,
  prompt,
  outputSchema,
  images = [],
  boardId = null,
  cachePayload = null,
  transformResult = null,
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
      images,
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

    const finalResult = transformResult ? transformResult(parsed.data) : parsed.data;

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
      result: finalResult,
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

export function generateGoalsWithAi(userId, input, signal) {
  return runAiGeneration({
    userId,
    operation: 'goal_generation',
    prompt: buildGoalGenerationPrompt(input),
    outputSchema: generateGoalsOutputSchema,
    boardId: input.boardId || null,
    cachePayload: input,
    signal,
  });
}

export function breakdownGoalWithAi(userId, input, signal) {
  return runAiGeneration({
    userId,
    operation: 'goal_breakdown',
    prompt: buildGoalBreakdownPrompt(input),
    outputSchema: goalBreakdownOutputSchema,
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

export async function generateBoardContentWithAi(userId, input, signal) {
  const boardContext = await loadOwnedBoardSummary(userId, input.boardId);
  return runAiGeneration({
    userId,
    operation: 'board_content',
    prompt: buildBoardContentPrompt(input, boardContext),
    outputSchema: boardContentOutputSchema,
    boardId: input.boardId || null,
    cachePayload: { input, goals: boardContext?.goals || [] },
    signal,
  });
}

export async function assistTextWithAi(userId, input, signal) {
  const boardContext = await loadOwnedBoardSummary(userId, input.boardId);
  return runAiGeneration({
    userId,
    operation: 'text_assist',
    prompt: buildTextAssistPrompt(input, boardContext),
    outputSchema: textAssistOutputSchema,
    boardId: input.boardId || null,
    cachePayload: { input, title: boardContext?.title || '' },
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

export async function analyzeImageWithAi(userId, input, signal) {
  const status = getPublicAiStatus();
  if (!status.features.imageAnalysis) {
    throw new ApiError(
      HTTP_STATUS.SERVICE_UNAVAILABLE,
      'AI image analysis is disabled or not supported by the current AI configuration.',
      [],
      'AI_VISION_UNSUPPORTED'
    );
  }
  const asset = await loadOwnedMediaAsset(userId, input.assetId);
  return runAiGeneration({
    userId,
    operation: 'image_analysis',
    prompt: buildImageAnalysisPrompt(asset),
    outputSchema: imageAnalysisOutputSchema,
    images: [{ url: asset.imageUrl, mimeType: asset.mimeType }],
    boardId: input.boardId || null,
    cachePayload: { assetId: asset.id },
    signal,
  });
}

export async function recommendDesignWithAi(userId, input, signal) {
  const boardContext = await loadOwnedBoardSummary(userId, input.boardId);
  return runAiGeneration({
    userId,
    operation: 'design_recommendations',
    prompt: buildDesignRecommendationPrompt(input, boardContext),
    outputSchema: designRecommendationsOutputSchema,
    boardId: input.boardId || null,
    cachePayload: { input, goals: boardContext?.goals || [] },
    transformResult(data) {
      const paletteSet = new Set(SUPPORTED_PALETTE_IDS);
      const typographySet = new Set(SUPPORTED_TYPOGRAPHY_IDS);
      const layoutSet = new Set(SUPPORTED_LAYOUT_IDS);

      const palettes = [...new Set(data.paletteIds.filter((id) => paletteSet.has(id)))].map((id) =>
        SUPPORTED_COLOR_PALETTES.find((p) => p.id === id)
      );
      const typography = [...new Set(data.typographyIds.filter((id) => typographySet.has(id)))].map(
        (id) => SUPPORTED_TYPOGRAPHY_PAIRINGS.find((t) => t.id === id)
      );
      const layouts = [...new Set(data.layoutIds.filter((id) => layoutSet.has(id)))].map((id) =>
        SUPPORTED_LAYOUT_PRESETS.find((l) => l.id === id)
      );

      return {
        palettes: palettes.filter(Boolean),
        typography: typography.filter(Boolean),
        layouts: layouts.filter(Boolean),
        rationale: data.rationale,
        imageStyle: data.imageStyle,
        sections: data.sections,
        hierarchyTips: data.hierarchyTips,
      };
    },
    signal,
  });
}

export async function recommendTemplatesWithAi(userId, input, signal) {
  const [boardContext, availableTemplates] = await Promise.all([
    loadOwnedBoardSummary(userId, input.boardId),
    loadAvailableTemplates(userId),
  ]);
  const templateById = new Map(availableTemplates.map((t) => [t.id, t]));

  return runAiGeneration({
    userId,
    operation: 'template_recommendations',
    prompt: buildTemplateRecommendationPrompt(input, boardContext, availableTemplates),
    outputSchema: templateRecommendationsOutputSchema,
    boardId: input.boardId || null,
    cachePayload: { input, goals: boardContext?.goals || [] },
    transformResult(data) {
      const seen = new Set();
      const recommendations = [];
      for (const item of data.recommendations) {
        if (!templateById.has(item.templateId) || seen.has(item.templateId)) continue;
        seen.add(item.templateId);
        const tpl = templateById.get(item.templateId);
        recommendations.push({
          templateId: tpl.id,
          name: tpl.name,
          category: tpl.category,
          description: tpl.description,
          isSystem: tpl.isSystem,
          reason: item.reason,
        });
      }
      return { recommendations };
    },
    signal,
  });
}

export async function organizeBoardWithAi(userId, input, signal) {
  const boardContext = await loadOwnedBoardSummary(userId, input.boardId, { required: true });
  return runAiGeneration({
    userId,
    operation: 'board_organization',
    prompt: buildBoardOrganizationPrompt(boardContext),
    outputSchema: boardOrganizationOutputSchema,
    boardId: input.boardId,
    cachePayload: {
      boardId: input.boardId,
      count: boardContext.elementCount,
      goals: boardContext.goals,
    },
    signal,
  });
}

export async function reviewBoardWithAi(userId, input, signal) {
  const boardContext = await loadOwnedBoardSummary(userId, input.boardId, { required: true });
  return runAiGeneration({
    userId,
    operation: 'board_review',
    prompt: buildBoardReviewPrompt(boardContext),
    outputSchema: boardReviewOutputSchema,
    boardId: input.boardId,
    cachePayload: {
      boardId: input.boardId,
      count: boardContext.elementCount,
      goals: boardContext.goals,
    },
    signal,
  });
}

export async function recommendResizeLayoutWithAi(userId, input, signal) {
  const board = await VisionBoard.findOne({
    _id: input.boardId,
    owner: userId,
    status: { $ne: 'deleted' },
  })
    .select('title canvasSettings elements')
    .lean();

  if (!board) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Vision board not found.', [], 'BOARD_NOT_FOUND');
  }

  const allElements = board.elements || [];
  const validIdMap = new Map(allElements.map((el) => [String(el.id), el]));
  const compactElements = allElements.slice(0, 45).map((el) => ({
    id: el.id,
    type: el.type,
    label: (el.metadata?.label || '').slice(0, 60),
    x: Math.round(el.x || 0),
    y: Math.round(el.y || 0),
    width: Math.round(el.width || 0),
    height: Math.round(el.height || 0),
    rotation: Math.round(el.rotation || 0),
    zIndex: el.zIndex ?? 0,
    hidden: Boolean(el.hidden),
    fontSize: el.type === 'text' ? Math.round(el.styles?.fontSize || 24) : undefined,
    text:
      el.type === 'text'
        ? String(el.content?.text || '')
            .replace(/<[^>]*>/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 80)
        : undefined,
  }));

  const boardContext = {
    canvasSize: {
      width: board.canvasSettings?.width || 1600,
      height: board.canvasSettings?.height || 1200,
    },
    elements: compactElements,
  };

  return runAiGeneration({
    userId,
    operation: 'resize_recommendations',
    prompt: buildResizeRecommendationsPrompt(input, boardContext),
    outputSchema: resizeRecommendationsOutputSchema,
    boardId: input.boardId,
    cachePayload: {
      boardId: input.boardId,
      targetWidth: input.targetWidth,
      targetHeight: input.targetHeight,
      fitMode: input.fitMode,
      count: compactElements.length,
    },
    transformResult(data) {
      const prominentElementIds = [
        ...new Set(data.prominentElementIds.filter((id) => validIdMap.has(id))),
      ];
      const hideDecorativeIds = [
        ...new Set(
          data.hideDecorativeIds.filter((id) => {
            const el = validIdMap.get(id);
            return el && (el.type === 'shape' || el.type === 'sticker' || el.type === 'decorative');
          })
        ),
      ];
      const textResizeSuggestions = data.textResizeSuggestions
        .filter((s) => validIdMap.get(s.elementId)?.type === 'text')
        .map((s) => ({
          elementId: s.elementId,
          label: validIdMap.get(s.elementId)?.metadata?.label || 'Text',
          scaleMultiplier: Math.max(0.65, Math.min(1.5, Number(s.scaleMultiplier) || 1)),
          reason: s.reason,
        }));
      const repositionSuggestions = data.repositionSuggestions
        .filter((s) => validIdMap.has(s.elementId))
        .map((s) => ({
          elementId: s.elementId,
          label: validIdMap.get(s.elementId)?.metadata?.label || validIdMap.get(s.elementId)?.type,
          xPct: Math.max(
            0.05,
            Math.min(0.95, Number.isFinite(Number(s.xPct)) ? Number(s.xPct) : 0.5)
          ),
          yPct: Math.max(
            0.05,
            Math.min(0.95, Number.isFinite(Number(s.yPct)) ? Number(s.yPct) : 0.5)
          ),
          reason: s.reason,
        }));

      return {
        summary: data.summary,
        compositionAdvice: data.compositionAdvice,
        recommendedFitMode: data.recommendedFitMode,
        prominentElementIds,
        hideDecorativeIds,
        textResizeSuggestions,
        repositionSuggestions,
        safeAreaNotes: data.safeAreaNotes,
      };
    },
    signal,
  });
}

export async function generateSocialCaptionsWithAi(userId, input, signal) {
  const board = await VisionBoard.findOne({
    _id: input.boardId,
    owner: userId,
    status: { $ne: 'deleted' },
  })
    .select('title description targetYear elements')
    .lean();

  if (!board) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Vision board not found.', [], 'BOARD_NOT_FOUND');
  }

  const themes = await VisionTheme.find({
    board: board._id,
    owner: userId,
    status: { $ne: 'archived' },
  })
    .select('name category customCategoryName goal description sceneDescription caption status')
    .sort({ position: 1 })
    .limit(20)
    .lean();

  const textElements = (board.elements || [])
    .filter((el) => el.type === 'text' && !el.hidden)
    .map((el) =>
      String(el.content?.text || '')
        .replace(/<[^>]*>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 180)
    )
    .filter((t) => t.length >= 2)
    .slice(0, 20);

  const goals = themes.map((t) => ({
    name: String(t.name || '').slice(0, 100),
    category: t.category === 'Custom' && t.customCategoryName ? t.customCategoryName : t.category,
    goal: String(t.goal || '').slice(0, 200),
    scene: String(t.sceneDescription || '').slice(0, 180),
    caption: String(t.caption || '').slice(0, 140),
    // Explicit status label so the model never assumes planned goals are completed
    status:
      t.status === 'completed'
        ? 'completed'
        : t.status === 'active'
          ? 'in_progress'
          : 'planned_draft',
  }));

  const hasMeaningfulContent =
    Boolean(String(board.description || '').trim()) ||
    goals.length > 0 ||
    textElements.length > 0 ||
    Boolean(String(input.context || '').trim());

  if (!hasMeaningfulContent) {
    throw new ApiError(
      HTTP_STATUS.UNPROCESSABLE_ENTITY,
      'This board needs more content before generating captions. Add a goal, text element, description, or extra context.',
      [{ field: 'context', message: 'Add goals or caption context for personalized results.' }],
      'INSUFFICIENT_BOARD_CONTENT'
    );
  }

  const platformConfig =
    SOCIAL_CAPTION_PLATFORM_CONFIG[input.platform] || SOCIAL_CAPTION_PLATFORM_CONFIG.general;

  const boardContext = {
    title: String(board.title || 'Vision Board').slice(0, 120),
    description: String(board.description || '').slice(0, 400),
    targetYear: board.targetYear || 2027,
    goals,
    textElements,
  };

  return runAiGeneration({
    userId,
    operation: 'social_captions',
    prompt: buildSocialCaptionsPrompt(input, boardContext, platformConfig),
    outputSchema: socialCaptionsOutputSchema,
    boardId: input.boardId,
    cachePayload: input.regenerate
      ? null
      : {
          boardId: input.boardId,
          platform: input.platform,
          tone: input.tone,
          length: input.length,
          options: input.options,
          count: input.count,
          context: input.context || '',
          goalsCount: goals.length,
          textCount: textElements.length,
        },
    transformResult(data) {
      const wantHashtags = Boolean(
        input.options?.includeHashtags && platformConfig.maxHashtags > 0
      );
      const wantCta = Boolean(input.options?.includeCta);

      const captions = data.captions.slice(0, input.count || 3).map((item) => {
        const cleanText = String(item.text || '').trim();
        const rawTags = wantHashtags ? item.hashtags || [] : [];
        const uniqueTags = [];
        const seen = new Set();
        for (const tag of rawTags) {
          const normalized = `#${String(tag)
            .trim()
            .replace(/^#+/, '')
            .replace(/\s+/g, '')
            .slice(0, 40)}`;
          if (normalized.length > 1 && !seen.has(normalized.toLowerCase())) {
            seen.add(normalized.toLowerCase());
            uniqueTags.push(normalized);
          }
          if (uniqueTags.length >= platformConfig.maxHashtags) break;
        }

        const cta = wantCta ? String(item.callToAction || '').trim() : '';
        const characterCount = countCaptionCharacters(cleanText, platformConfig.id);
        const combinedWithTags =
          uniqueTags.length > 0 ? `${cleanText}\n\n${uniqueTags.join(' ')}` : cleanText;
        const characterCountWithHashtags = countCaptionCharacters(
          combinedWithTags,
          platformConfig.id
        );
        const exceedsLimit = characterCount > platformConfig.maxChars;
        const exceedsLimitWithHashtags = characterCountWithHashtags > platformConfig.maxChars;

        let limitWarning = '';
        if (exceedsLimit) {
          limitWarning = `Exceeds ${platformConfig.label}'s ${platformConfig.maxChars}-character limit (${characterCount} chars). Edit or regenerate shorter — nothing was truncated.`;
        } else if (exceedsLimitWithHashtags) {
          limitWarning = `Fits without hashtags (${characterCount}), but exceeds ${platformConfig.maxChars} chars with hashtags (${characterCountWithHashtags}).`;
        }

        return {
          text: cleanText,
          hashtags: uniqueTags,
          callToAction: cta,
          tone: input.tone,
          characterCount,
          characterCountWithHashtags,
          maxChars: platformConfig.maxChars,
          exceedsLimit,
          exceedsLimitWithHashtags,
          limitWarning,
          suitabilityNote: String(item.suitabilityNote || '').trim(),
        };
      });

      return {
        platform: platformConfig.id,
        platformLabel: platformConfig.label,
        maxChars: platformConfig.maxChars,
        maxHashtags: platformConfig.maxHashtags,
        strictLimit: platformConfig.strictLimit,
        captions,
      };
    },
    signal,
  });
}

export async function generateBoardDraftWithAi(userId, input, signal) {
  const palette =
    SUPPORTED_COLOR_PALETTES.find((p) => p.id === input.paletteId) || SUPPORTED_COLOR_PALETTES[0];
  const firstStepTitle = resolveFirstStepSectionTitle({
    targetDate: input.targetDate,
    theme: input.theme,
    description: input.description,
  });
  const effectiveCategory =
    input.category === 'Custom' && input.customCategoryName
      ? input.customCategoryName
      : input.category;

  return runAiGeneration({
    userId,
    operation: 'board_generation',
    prompt: buildBoardGenerationPrompt(input, palette, firstStepTitle),
    outputSchema: boardGenerationOutputSchema,
    boardId: null,
    cachePayload: input.regenerate
      ? null
      : {
          theme: input.theme,
          description: input.description,
          category: effectiveCategory,
          timeframe: input.timeframe,
          customTimeframe: input.customTimeframe || '',
          targetDate: input.targetDate || null,
          visualStyle: input.visualStyle,
          paletteId: palette.id,
          outcomes: input.desiredOutcomes || [],
          firstAction: input.firstAction || '',
        },
    transformResult(data) {
      // Enforce trusted server-controlled palette, category, first-step heading,
      // and layout allowlist; strip any accidentally emitted URLs from search terms.
      const safeLayoutId = SUPPORTED_LAYOUT_IDS.includes(data.layoutSuggestion?.type)
        ? data.layoutSuggestion.type
        : 'balanced-grid';
      const cleanVisuals = (data.visualSuggestions || []).map((item) => ({
        description: String(item.description || '').trim(),
        searchTerms: (item.searchTerms || [])
          .map((term) => String(term || '').trim())
          .filter((term) => term && !/https?:\/\//i.test(term))
          .slice(0, 4),
        purpose: String(item.purpose || '').trim(),
      }));

      return {
        title: String(data.title || input.theme).slice(0, 120),
        description: String(data.description || input.description).slice(0, 500),
        category: input.category,
        customCategoryName:
          input.category === 'Custom'
            ? String(input.customCategoryName || '').slice(0, 60)
            : input.category === 'Business'
              ? 'Business'
              : '',
        theme: String(data.theme || input.theme).slice(0, 100),
        visualStyle: input.visualStyle,
        colorPalette: {
          id: palette.id,
          name: palette.name,
          bg: palette.bg,
          accent: palette.accent,
          colors: [palette.bg, palette.accent],
        },
        goals: (data.goals || []).map((g) => ({
          title: String(g.title || '').trim(),
          description: String(g.description || '').trim(),
          priority: ['low', 'medium', 'high'].includes(g.priority) ? g.priority : 'medium',
          timeframe: String(g.timeframe || '').trim(),
          measurableOutcome: String(g.measurableOutcome || '').trim(),
        })),
        milestones: (data.milestones || []).map((m) => ({
          title: String(m.title || '').trim(),
          description: String(m.description || '').trim(),
          targetDate: m.targetDate || null,
        })),
        firstStepSection: {
          title: firstStepTitle,
          primaryAction: String(data.firstStepSection?.primaryAction || '').trim(),
          supportingActions: (data.firstStepSection?.supportingActions || [])
            .map((a) => String(a || '').trim())
            .filter(Boolean)
            .slice(0, 4),
          timeframe: String(data.firstStepSection?.timeframe || '').trim(),
          completionCriteria: String(data.firstStepSection?.completionCriteria || '').trim(),
        },
        affirmations: (data.affirmations || [])
          .map((a) => String(a || '').trim())
          .filter(Boolean)
          .slice(0, 5),
        visualSuggestions: cleanVisuals.filter((v) => v.searchTerms.length > 0),
        layoutSuggestion: {
          type: safeLayoutId,
          description: String(data.layoutSuggestion?.description || '').trim(),
        },
      };
    },
    signal,
  });
}

export async function chatWithAi(userId, input, signal) {
  const boardContext = await loadOwnedBoardSummary(userId, input.boardId);
  return runAiGeneration({
    userId,
    operation: 'chat_assistant',
    prompt: buildChatAssistantPrompt(input, boardContext),
    outputSchema: chatOutputSchema,
    boardId: input.boardId || null,
    cachePayload: null,
    signal,
  });
}

export async function listSavedPrompts(userId) {
  return SavedPrompt.find({ owner: userId }).sort({ createdAt: -1 }).limit(50).lean();
}

export async function createSavedPrompt(userId, input) {
  if (input.boardId) {
    const owned = await VisionBoard.exists({
      _id: input.boardId,
      owner: userId,
      status: { $ne: 'deleted' },
    });
    if (!owned) {
      throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Vision board not found.', [], 'BOARD_NOT_FOUND');
    }
  }
  const doc = await SavedPrompt.create({
    owner: userId,
    boardId: input.boardId || null,
    themeId: input.themeId || null,
    sceneDescription: input.sceneDescription,
    prompt: input.prompt,
    negativePrompt: input.negativePrompt || '',
    styleNotes: input.styleNotes || '',
    style: input.style || 'editorial',
    aspectRatio: input.aspectRatio || '16:9',
    tags: input.tags || [],
  });
  return doc.toJSON();
}

export async function deleteSavedPrompt(userId, promptId) {
  const deleted = await SavedPrompt.findOneAndDelete({ _id: promptId, owner: userId }).lean();
  if (!deleted) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Saved prompt not found.', [], 'PROMPT_NOT_FOUND');
  }
  return { deletedId: String(deleted._id) };
}

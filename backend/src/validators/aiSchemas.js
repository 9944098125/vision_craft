import { z } from 'zod';
import {
  AI_ASPECT_RATIOS,
  AI_MAX_INPUT_CHARS,
  AI_REFINE_MODES,
  AI_TEXT_ACTIONS,
  AI_TONES,
  AI_VISUAL_STYLES,
  THEME_CATEGORIES,
  THEME_PRIORITIES,
} from '../constants/domain.js';
import {
  BOARD_GEN_CATEGORIES,
  BOARD_GEN_TIMEFRAMES,
  BOARD_GEN_VISUAL_STYLES,
} from '../constants/boardGeneration.js';
import {
  SOCIAL_CAPTION_LENGTHS,
  SOCIAL_CAPTION_PLATFORM_IDS,
  SOCIAL_CAPTION_TONES,
} from '../constants/socialCaptions.js';
import {
  SUPPORTED_LAYOUT_IDS,
  SUPPORTED_PALETTE_IDS,
  SUPPORTED_TYPOGRAPHY_IDS,
} from '../constants/designOptions.js';
import { objectIdSchema } from './commonSchemas.js';

const safeText = (max) => z.string().trim().max(max);

export const refineGoalBodySchema = z
  .object({
    goal: z
      .string()
      .trim()
      .min(3, 'Enter a goal of at least 3 characters')
      .max(AI_MAX_INPUT_CHARS, `Goal must be ${AI_MAX_INPUT_CHARS} characters or fewer`),
    category: z.enum(THEME_CATEGORIES).optional(),
    description: safeText(1200).optional(),
    motivation: safeText(800).optional(),
    targetYear: z.coerce.number().int().min(2020).max(2100).optional(),
    mode: z.enum(AI_REFINE_MODES).default('default'),
    boardId: objectIdSchema.optional(),
  })
  .strict();

export const generateGoalsBodySchema = z
  .object({
    aspiration: z
      .string()
      .trim()
      .min(5, 'Describe your aspiration in at least 5 characters')
      .max(AI_MAX_INPUT_CHARS, `Input must be ${AI_MAX_INPUT_CHARS} characters or fewer`),
    category: z.enum(THEME_CATEGORIES).optional(),
    targetYear: z.coerce.number().int().min(2020).max(2100).optional(),
    count: z.coerce.number().int().min(1).max(4).default(3),
    boardId: objectIdSchema.optional(),
  })
  .strict();

export const breakdownGoalBodySchema = z
  .object({
    goal: z
      .string()
      .trim()
      .min(3, 'Enter a goal of at least 3 characters')
      .max(400, 'Goal must be 400 characters or fewer'),
    category: z.enum(THEME_CATEGORIES).optional(),
    description: safeText(1200).optional(),
    measurableOutcome: safeText(600).optional(),
    targetYear: z.coerce.number().int().min(2020).max(2100).optional(),
    boardId: objectIdSchema.optional(),
    themeId: objectIdSchema.optional(),
  })
  .strict();

export const suggestThemesBodySchema = z
  .object({
    aspirations: z
      .string()
      .trim()
      .min(5, 'Describe your aspirations in at least 5 characters')
      .max(AI_MAX_INPUT_CHARS, `Input must be ${AI_MAX_INPUT_CHARS} characters or fewer`),
    goals: z.array(safeText(200)).max(20).optional(),
    existingCategories: z.array(z.enum(THEME_CATEGORIES)).max(20).optional(),
    targetYear: z.coerce.number().int().min(2020).max(2100).optional(),
    boardId: objectIdSchema.optional(),
  })
  .strict();

export const suggestScenesBodySchema = z
  .object({
    goal: z
      .string()
      .trim()
      .min(3, 'Enter a goal of at least 3 characters')
      .max(400, 'Goal must be 400 characters or fewer'),
    category: z.enum(THEME_CATEGORIES).optional(),
    measurableOutcome: safeText(600).optional(),
    sceneDescription: safeText(AI_MAX_INPUT_CHARS).optional(),
    boardId: objectIdSchema.optional(),
    themeId: objectIdSchema.optional(),
  })
  .strict();

export const generateCaptionsBodySchema = z
  .object({
    goal: z
      .string()
      .trim()
      .min(3, 'Provide a goal or text of at least 3 characters')
      .max(400, 'Goal must be 400 characters or fewer'),
    category: z.enum(THEME_CATEGORIES).optional(),
    sceneDescription: safeText(AI_MAX_INPUT_CHARS).optional(),
    tone: z.enum(AI_TONES).default('minimal'),
    boardId: objectIdSchema.optional(),
    themeId: objectIdSchema.optional(),
  })
  .strict();

export const generateAffirmationsBodySchema = z
  .object({
    goal: z
      .string()
      .trim()
      .min(3, 'Provide a goal of at least 3 characters')
      .max(400, 'Goal must be 400 characters or fewer'),
    category: z.enum(THEME_CATEGORIES).optional(),
    motivation: safeText(800).optional(),
    tone: z.enum(AI_TONES).default('calm'),
    boardId: objectIdSchema.optional(),
    themeId: objectIdSchema.optional(),
  })
  .strict();

export const boardContentBodySchema = z
  .object({
    focus: safeText(AI_MAX_INPUT_CHARS).optional(),
    goals: z.array(safeText(200)).max(20).optional(),
    targetYear: z.coerce.number().int().min(2020).max(2100).optional(),
    tone: z.enum(AI_TONES).default('inspirational'),
    boardId: objectIdSchema.optional(),
  })
  .strict();

export const textAssistBodySchema = z
  .object({
    action: z.enum(AI_TEXT_ACTIONS).default('improve'),
    text: safeText(AI_MAX_INPUT_CHARS).optional().default(''),
    instructions: safeText(400).optional(),
    tone: z.enum(AI_TONES).default('motivational'),
    boardId: objectIdSchema.optional(),
  })
  .strict()
  .refine(
    (data) =>
      ['generate', 'affirmations', 'motivational', 'heading', 'caption', 'description'].includes(
        data.action
      ) ||
      data.text.trim().length >= 2 ||
      (data.instructions && data.instructions.trim().length >= 3),
    {
      message: 'Provide text or instructions so AI knows what to write or improve',
      path: ['text'],
    }
  );

export const generateImagePromptBodySchema = z
  .object({
    sceneDescription: z
      .string()
      .trim()
      .min(5, 'Describe the scene in at least 5 characters')
      .max(AI_MAX_INPUT_CHARS, `Scene must be ${AI_MAX_INPUT_CHARS} characters or fewer`),
    style: z.enum(AI_VISUAL_STYLES).default('editorial'),
    aspectRatio: z.enum(AI_ASPECT_RATIOS).default('16:9'),
    mood: safeText(120).optional(),
    lighting: safeText(120).optional(),
    composition: safeText(160).optional(),
    perspective: safeText(120).optional(),
    variations: z.coerce.number().int().min(1).max(3).default(1),
    boardId: objectIdSchema.optional(),
    themeId: objectIdSchema.optional(),
  })
  .strict();

export const savePromptBodySchema = z
  .object({
    sceneDescription: z.string().trim().min(3).max(1500),
    prompt: z.string().trim().min(5).max(1500),
    negativePrompt: safeText(400).optional().default(''),
    styleNotes: safeText(400).optional().default(''),
    style: z.enum(AI_VISUAL_STYLES).default('editorial'),
    aspectRatio: z.enum(AI_ASPECT_RATIOS).default('16:9'),
    boardId: objectIdSchema.optional(),
    themeId: objectIdSchema.optional(),
    tags: z.array(safeText(40)).max(10).optional().default([]),
  })
  .strict();

export const savedPromptParamsSchema = z.object({
  promptId: objectIdSchema,
});

export const analyzeImageBodySchema = z
  .object({
    assetId: objectIdSchema,
    boardId: objectIdSchema.optional(),
  })
  .strict();

export const recommendDesignBodySchema = z
  .object({
    boardId: objectIdSchema.optional(),
    goals: z.array(safeText(200)).max(20).optional(),
    mood: safeText(200).optional(),
  })
  .strict();

export const recommendTemplatesBodySchema = z
  .object({
    boardId: objectIdSchema.optional(),
    goals: z.array(safeText(200)).max(20).optional(),
    focus: safeText(500).optional(),
  })
  .strict();

export const boardIdOnlyBodySchema = z
  .object({
    boardId: objectIdSchema,
  })
  .strict();

export const resizeRecommendationsBodySchema = z
  .object({
    boardId: objectIdSchema,
    platform: z.string().trim().min(1).max(40),
    format: z.string().trim().min(1).max(60),
    targetWidth: z.coerce.number().int().min(100).max(4096),
    targetHeight: z.coerce.number().int().min(100).max(4096),
    fitMode: z.enum(['fit', 'fill']).default('fit'),
    safeAreaNote: safeText(280).optional(),
  })
  .strict();

export const socialCaptionsBodySchema = z
  .object({
    boardId: objectIdSchema,
    platform: z.enum(SOCIAL_CAPTION_PLATFORM_IDS),
    tone: z.enum(SOCIAL_CAPTION_TONES),
    length: z.enum(SOCIAL_CAPTION_LENGTHS).default('medium'),
    context: safeText(600).optional(),
    options: z
      .object({
        includeEmojis: z.boolean().default(false),
        includeHashtags: z.boolean().default(true),
        includeCta: z.boolean().default(false),
        includeQuestion: z.boolean().default(false),
        firstPerson: z.boolean().default(true),
      })
      .default({
        includeEmojis: false,
        includeHashtags: true,
        includeCta: false,
        includeQuestion: false,
        firstPerson: true,
      }),
    count: z.coerce.number().int().min(1).max(3).default(3),
    regenerate: z.boolean().optional().default(false),
    avoidTexts: z.array(safeText(500)).max(3).optional().default([]),
  })
  .strict();

export const boardGenerationBodySchema = z
  .object({
    theme: z
      .string()
      .trim()
      .min(2, 'Enter a board theme or title (at least 2 characters)')
      .max(120, 'Theme must be 120 characters or fewer'),
    description: z
      .string()
      .trim()
      .min(5, 'Briefly describe what you want to achieve (at least 5 characters)')
      .max(1000, 'Description must be 1000 characters or fewer'),
    context: safeText(600).optional(),
    category: z.enum(BOARD_GEN_CATEGORIES).default('Personal Growth'),
    customCategoryName: safeText(60).optional(),
    timeframe: z.enum(BOARD_GEN_TIMEFRAMES).default('90_days'),
    customTimeframe: safeText(80).optional(),
    targetDate: z
      .union([z.string().trim().min(1).max(40), z.null()])
      .optional()
      .refine(
        (val) => val === undefined || val === null || !Number.isNaN(Date.parse(val)),
        'Please provide a valid target date'
      ),
    desiredOutcomes: z.array(safeText(200)).max(5).optional().default([]),
    milestones: z.array(safeText(200)).max(5).optional().default([]),
    firstAction: safeText(240).optional(),
    visualStyle: z.enum(BOARD_GEN_VISUAL_STYLES).default('Modern'),
    paletteId: z.string().trim().max(64).optional(),
    regenerate: z.boolean().optional().default(false),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.category === 'Custom' && !String(data.customCategoryName || '').trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['customCategoryName'],
        message: 'Please provide a custom category name',
      });
    }
  });

export const chatBodySchema = z
  .object({
    boardId: objectIdSchema.optional(),
    message: z
      .string()
      .trim()
      .min(2, 'Enter a message of at least 2 characters')
      .max(1000, 'Message must be 1000 characters or fewer'),
    history: z
      .array(
        z.object({
          role: z.enum(['user', 'assistant']),
          content: z.string().trim().min(1).max(1000),
        })
      )
      .max(10)
      .optional()
      .default([]),
  })
  .strict();

export const goalRefinementOutputSchema = z.object({
  refinedGoal: z.string().trim().min(1).max(200),
  suggestedDescription: z.string().trim().max(600).default(''),
  suggestedMeasurableOutcome: z.string().trim().max(400).default(''),
  suggestedTimeframe: z.string().trim().max(120).default(''),
  suggestedMotivation: z.string().trim().max(400).default(''),
  actionSteps: z.array(z.string().trim().min(1).max(240)).min(1).max(6),
  alternatives: z.array(z.string().trim().min(1).max(200)).max(4).optional().default([]),
});

export const generateGoalsOutputSchema = z.object({
  visionSummary: z.string().trim().max(600).default(''),
  followUpQuestions: z.array(z.string().trim().min(1).max(240)).max(4).optional().default([]),
  goals: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(160),
        category: z.enum(THEME_CATEGORIES).default('Personal Growth'),
        description: z.string().trim().max(600).default(''),
        reasonOrOutcome: z.string().trim().max(400).default(''),
        timeframe: z.string().trim().max(120).default(''),
        priority: z.enum(THEME_PRIORITIES).default('medium'),
        milestones: z.array(z.string().trim().min(1).max(200)).max(5).default([]),
        actionSteps: z.array(z.string().trim().min(1).max(200)).max(5).default([]),
        habits: z.array(z.string().trim().min(1).max(160)).max(4).default([]),
        progressIndicators: z.array(z.string().trim().min(1).max(160)).max(4).default([]),
        obstacles: z.array(z.string().trim().min(1).max(200)).max(3).default([]),
        solutions: z.array(z.string().trim().min(1).max(200)).max(3).default([]),
      })
    )
    .min(1)
    .max(4),
});

export const goalBreakdownOutputSchema = z.object({
  mainObjective: z.string().trim().min(1).max(300),
  milestones: z.array(z.string().trim().min(1).max(220)).min(1).max(6),
  weeklyActions: z.array(z.string().trim().min(1).max(220)).max(6).default([]),
  dailyHabits: z.array(z.string().trim().min(1).max(180)).max(5).default([]),
  progressIndicators: z.array(z.string().trim().min(1).max(200)).max(4).default([]),
  suggestedDeadlines: z.array(z.string().trim().min(1).max(160)).max(5).default([]),
  obstacles: z.array(z.string().trim().min(1).max(220)).max(4).default([]),
  solutions: z.array(z.string().trim().min(1).max(220)).max(4).default([]),
});

export const themeSuggestionsOutputSchema = z.object({
  suggestions: z
    .array(
      z.object({
        category: z.enum(THEME_CATEGORIES),
        customCategoryName: z.string().trim().max(60).optional().default(''),
        explanation: z.string().trim().min(1).max(320),
        suggestedGoal: z.string().trim().min(1).max(160),
        suggestedPriority: z.enum(THEME_PRIORITIES).default('medium'),
        measurableOutcome: z.string().trim().max(320).optional().default(''),
      })
    )
    .min(1)
    .max(6),
});

export const sceneSuggestionsOutputSchema = z.object({
  scenes: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(120),
        visualDescription: z.string().trim().min(1).max(800),
        environment: z.string().trim().max(240).optional().default(''),
        mainAction: z.string().trim().max(240).optional().default(''),
        visualDetails: z.string().trim().max(320).optional().default(''),
        mood: z.string().trim().max(100).optional().default(''),
        composition: z.string().trim().max(240).optional().default(''),
      })
    )
    .min(1)
    .max(5),
});

export const captionGenerationOutputSchema = z.object({
  captions: z
    .array(
      z.object({
        text: z.string().trim().min(1).max(240),
        tone: z.string().trim().max(40).optional().default('minimal'),
      })
    )
    .min(1)
    .max(6),
});

export const affirmationGenerationOutputSchema = z.object({
  affirmations: z
    .array(
      z.object({
        text: z.string().trim().min(1).max(240),
        tone: z.string().trim().max(40).optional().default('calm'),
      })
    )
    .min(1)
    .max(6),
});

export const boardContentOutputSchema = z.object({
  titles: z.array(z.string().trim().min(1).max(120)).max(5).default([]),
  descriptions: z.array(z.string().trim().min(1).max(320)).max(3).default([]),
  statements: z.array(z.string().trim().min(1).max(220)).max(5).default([]),
  affirmations: z.array(z.string().trim().min(1).max(220)).max(5).default([]),
  visualThemes: z.array(z.string().trim().min(1).max(140)).max(5).default([]),
  sections: z.array(z.string().trim().min(1).max(120)).max(6).default([]),
  keywords: z.array(z.string().trim().min(1).max(50)).max(12).default([]),
  visualDirection: z.string().trim().max(400).default(''),
});

export const textAssistOutputSchema = z.object({
  suggestions: z
    .array(
      z.object({
        text: z.string().trim().min(1).max(600),
        label: z.string().trim().max(80).optional().default(''),
      })
    )
    .min(1)
    .max(5),
});

export const imagePromptOutputSchema = z.object({
  prompt: z.string().trim().min(5).max(1200),
  negativePrompt: z.string().trim().max(320).optional().default(''),
  styleNotes: z.string().trim().max(280).optional().default(''),
  aspectRatio: z.enum(AI_ASPECT_RATIOS).default('16:9'),
  variations: z
    .array(
      z.object({
        title: z.string().trim().max(80).optional().default('Variation'),
        prompt: z.string().trim().min(5).max(1200),
        styleNotes: z.string().trim().max(240).optional().default(''),
      })
    )
    .max(3)
    .optional()
    .default([]),
});

export const imageAnalysisOutputSchema = z.object({
  description: z.string().trim().min(1).max(600),
  dominantColors: z.array(z.string().trim().min(1).max(40)).max(6).default([]),
  compatibleThemes: z.array(z.enum(THEME_CATEGORIES)).max(5).default([]),
  suggestedSection: z.string().trim().max(120).default(''),
  visualConcepts: z.array(z.string().trim().min(1).max(60)).max(8).default([]),
  complementaryIdeas: z.array(z.string().trim().min(1).max(180)).max(4).default([]),
});

export const designRecommendationsOutputSchema = z.object({
  paletteIds: z.array(z.string().trim()).max(4).default([]),
  typographyIds: z.array(z.string().trim()).max(3).default([]),
  layoutIds: z.array(z.string().trim()).max(3).default([]),
  rationale: z.string().trim().max(500).default(''),
  imageStyle: z.string().trim().max(160).default(''),
  sections: z.array(z.string().trim().max(100)).max(6).default([]),
  hierarchyTips: z.array(z.string().trim().max(200)).max(4).default([]),
  supportedPalettes: z.array(z.enum(SUPPORTED_PALETTE_IDS)).optional(),
  supportedTypography: z.array(z.enum(SUPPORTED_TYPOGRAPHY_IDS)).optional(),
  supportedLayouts: z.array(z.enum(SUPPORTED_LAYOUT_IDS)).optional(),
});

export const templateRecommendationsOutputSchema = z.object({
  recommendations: z
    .array(
      z.object({
        templateId: z.string().trim().min(1).max(120),
        reason: z.string().trim().min(1).max(320),
      })
    )
    .max(5)
    .default([]),
});

export const boardOrganizationOutputSchema = z.object({
  sections: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(100),
        suggestedItems: z.array(z.string().trim().max(160)).max(8).default([]),
        placementNote: z.string().trim().max(220).default(''),
      })
    )
    .max(6)
    .default([]),
  duplicatesOrSimilar: z.array(z.string().trim().max(240)).max(5).default([]),
  missingCategories: z.array(z.enum(THEME_CATEGORIES)).max(5).default([]),
  hierarchySuggestions: z.array(z.string().trim().max(240)).max(5).default([]),
  clutterTips: z.array(z.string().trim().max(240)).max(5).default([]),
});

export const boardReviewOutputSchema = z.object({
  summary: z.string().trim().min(1).max(500),
  clarityNotes: z.array(z.string().trim().max(240)).max(4).default([]),
  alignmentNotes: z.array(z.string().trim().max(240)).max(4).default([]),
  consistencyNotes: z.array(z.string().trim().max(240)).max(4).default([]),
  visualOrganization: z.array(z.string().trim().max(240)).max(4).default([]),
  missingElements: z.array(z.string().trim().max(240)).max(4).default([]),
  redundancies: z.array(z.string().trim().max(240)).max(4).default([]),
  nextSteps: z.array(z.string().trim().max(240)).max(5).default([]),
});

export const resizeRecommendationsOutputSchema = z.object({
  summary: z.string().trim().min(1).max(400),
  compositionAdvice: z.string().trim().max(400).default(''),
  recommendedFitMode: z.enum(['fit', 'fill']).default('fit'),
  prominentElementIds: z.array(z.string().trim().max(100)).max(8).default([]),
  hideDecorativeIds: z.array(z.string().trim().max(100)).max(10).default([]),
  textResizeSuggestions: z
    .array(
      z.object({
        elementId: z.string().trim().min(1).max(100),
        scaleMultiplier: z.coerce.number().min(0.65).max(1.5).default(1),
        reason: z.string().trim().max(220).default(''),
      })
    )
    .max(8)
    .default([]),
  repositionSuggestions: z
    .array(
      z.object({
        elementId: z.string().trim().min(1).max(100),
        xPct: z.coerce.number().min(0).max(1),
        yPct: z.coerce.number().min(0).max(1),
        reason: z.string().trim().max(220).default(''),
      })
    )
    .max(8)
    .default([]),
  safeAreaNotes: z.array(z.string().trim().max(220)).max(5).default([]),
});

export const chatOutputSchema = z.object({
  reply: z.string().trim().min(1).max(1200),
  suggestions: z.array(z.string().trim().min(1).max(240)).max(4).default([]),
  insertableText: z.string().trim().max(300).optional().default(''),
});

export const socialCaptionsOutputSchema = z.object({
  captions: z
    .array(
      z.object({
        text: z.string().trim().min(1).max(4000),
        hashtags: z.array(z.string().trim().min(1).max(60)).max(8).default([]),
        callToAction: z.string().trim().max(240).optional().default(''),
        tone: z.string().trim().min(1).max(40).default('Inspirational'),
        characterCount: z.coerce.number().int().min(0).max(10000).optional().default(0),
        suitabilityNote: z.string().trim().max(240).default(''),
      })
    )
    .min(1)
    .max(3),
});

export const boardGenerationOutputSchema = z.object({
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(500),
  category: z.string().trim().min(1).max(60),
  theme: z.string().trim().min(1).max(100),
  visualStyle: z.string().trim().min(1).max(60),
  goals: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(120),
        description: z.string().trim().max(360).default(''),
        priority: z.enum(THEME_PRIORITIES).default('medium'),
        timeframe: z.string().trim().max(80).default(''),
        measurableOutcome: z.string().trim().max(240).optional().default(''),
      })
    )
    .min(1)
    .max(6),
  milestones: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(140),
        description: z.string().trim().max(280).default(''),
        targetDate: z
          .union([z.string().trim().max(40), z.null()])
          .optional()
          .default(null),
      })
    )
    .max(6)
    .default([]),
  firstStepSection: z.object({
    title: z.string().trim().min(1).max(80),
    primaryAction: z.string().trim().min(1).max(200),
    supportingActions: z.array(z.string().trim().min(1).max(180)).min(1).max(4),
    timeframe: z.string().trim().min(1).max(80),
    completionCriteria: z.string().trim().min(1).max(260),
  }),
  affirmations: z.array(z.string().trim().min(1).max(200)).min(1).max(5),
  visualSuggestions: z
    .array(
      z.object({
        description: z.string().trim().min(1).max(220),
        searchTerms: z.array(z.string().trim().min(1).max(60)).min(1).max(4),
        purpose: z.string().trim().max(120).default(''),
      })
    )
    .min(1)
    .max(5),
  layoutSuggestion: z.object({
    type: z.enum(SUPPORTED_LAYOUT_IDS).default('balanced-grid'),
    description: z.string().trim().min(1).max(260),
  }),
});

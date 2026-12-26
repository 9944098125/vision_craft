import { z } from 'zod';
import {
  AI_ASPECT_RATIOS,
  AI_MAX_INPUT_CHARS,
  AI_TONES,
  AI_VISUAL_STYLES,
  THEME_CATEGORIES,
  THEME_PRIORITIES,
} from '../constants/domain.js';
import { objectIdSchema } from './commonSchemas.js';

const safeText = (max) => z.string().trim().max(max);

/* ── Request body schemas ───────────────────────────────────────────── */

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
    boardId: objectIdSchema.optional(),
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
    boardId: objectIdSchema.optional(),
    themeId: objectIdSchema.optional(),
  })
  .strict();

/* ── Provider structured-output validation schemas ──────────────────── */

export const goalRefinementOutputSchema = z.object({
  refinedGoal: z.string().trim().min(1).max(200),
  suggestedDescription: z.string().trim().max(600).default(''),
  suggestedMeasurableOutcome: z.string().trim().max(400).default(''),
  suggestedTimeframe: z.string().trim().max(120).default(''),
  suggestedMotivation: z.string().trim().max(400).default(''),
  actionSteps: z.array(z.string().trim().min(1).max(240)).min(1).max(6),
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

export const imagePromptOutputSchema = z.object({
  prompt: z.string().trim().min(5).max(1200),
  negativePrompt: z.string().trim().max(320).optional().default(''),
  styleNotes: z.string().trim().max(280).optional().default(''),
  aspectRatio: z.enum(AI_ASPECT_RATIOS).default('16:9'),
});

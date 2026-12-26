import { z } from 'zod';
import {
  DEFAULT_TARGET_YEAR,
  DISCOVERY_COMPLETION_STATUSES,
  MAX_THEMES_BULK_CREATE,
  THEME_CATEGORIES,
  THEME_PRIORITIES,
  THEME_STATUSES,
} from '../constants/domain.js';
import { objectIdSchema } from './commonSchemas.js';

const optionalDateSchema = z
  .union([z.string().trim().min(1), z.null()])
  .optional()
  .refine(
    (value) => value === undefined || value === null || !Number.isNaN(Date.parse(value)),
    'Please provide a valid target date'
  );

const themeFieldsShape = {
  name: z.string().trim().min(1, 'Goal / theme title is required').max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(1)
    .max(140)
    .regex(/^[a-z0-9-]+$/, 'Slug may only contain lowercase letters, numbers, and hyphens')
    .optional(),
  description: z.string().trim().max(1000).default(''),
  category: z.enum(THEME_CATEGORIES).default('Personal Growth'),
  customCategoryName: z.string().trim().max(60).default(''),
  goal: z.string().trim().max(500).default(''),
  goalDescription: z.string().trim().max(1200).default(''),
  targetYear: z.number().int().min(2020).max(2100).default(DEFAULT_TARGET_YEAR),
  targetDate: optionalDateSchema,
  priority: z.enum(THEME_PRIORITIES).default('medium'),
  motivation: z.string().trim().max(800).default(''),
  measurableOutcome: z.string().trim().max(600).default(''),
  sceneDescription: z.string().trim().max(1500).default(''),
  caption: z.string().trim().max(240).default(''),
  affirmation: z.string().trim().max(240).default(''),
  imageAssets: z.array(objectIdSchema).max(30).default([]),
  position: z.number().int().min(0).optional(),
  status: z.enum(THEME_STATUSES).default('active'),
};

function customCategoryCheck(data, ctx) {
  if (data.category === 'Custom' && !String(data.customCategoryName || '').trim()) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['customCategoryName'],
      message: 'Please provide a name for your custom category',
    });
  }
}

export const createThemeBodySchema = z
  .object(themeFieldsShape)
  .strict()
  .superRefine(customCategoryCheck);

export const updateThemeBodySchema = z
  .object(themeFieldsShape)
  .partial()
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update',
  })
  .superRefine((data, ctx) => {
    if (
      data.category === 'Custom' &&
      data.customCategoryName !== undefined &&
      !data.customCategoryName.trim()
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['customCategoryName'],
        message: 'Custom category name cannot be empty',
      });
    }
  });

export const bulkCreateThemesBodySchema = z
  .object({
    themes: z
      .array(createThemeBodySchema)
      .min(1, 'Provide at least one theme to create')
      .max(
        MAX_THEMES_BULK_CREATE,
        `Cannot create more than ${MAX_THEMES_BULK_CREATE} themes at once`
      ),
  })
  .strict();

export const reorderThemesBodySchema = z
  .object({
    orderedThemeIds: z
      .array(objectIdSchema)
      .min(1, 'Provide at least one theme id')
      .refine((ids) => new Set(ids).size === ids.length, 'Theme ids must be unique'),
  })
  .strict();

export const selectedCategorySchema = z
  .object({
    key: z.string().trim().min(1).max(80),
    category: z.enum(THEME_CATEGORIES),
    customName: z.string().trim().max(60).default(''),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.category === 'Custom' && !data.customName.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['customName'],
        message: 'Custom category name is required',
      });
    }
  });

export const updateDiscoveryBodySchema = z
  .object({
    currentStep: z.number().int().min(0).max(7).optional(),
    selectedCategories: z
      .array(selectedCategorySchema)
      .max(25)
      .refine((items) => {
        const keys = items.map((item) => item.key.toLowerCase());
        return new Set(keys).size === keys.length;
      }, 'Duplicate category selections are not allowed')
      .optional(),
    completionStatus: z.enum(DISCOVERY_COMPLETION_STATUSES).optional(),
    lastCompletedStep: z.number().int().min(-1).max(7).optional(),
  })
  .strict();

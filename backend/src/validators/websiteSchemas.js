import { z } from 'zod';
import { SUPPORTED_TYPOGRAPHY_IDS } from '../constants/designOptions.js';
import {
  isSafeExternalUrl,
  MAX_WEBSITE_IMAGE_NOTES,
  MAX_WEBSITE_SECTIONS,
  SLUG_REGEX,
  WEBSITE_LAYOUTS,
  WEBSITE_SECTION_TYPES,
  WEBSITE_THEME_MODES,
} from '../constants/website.js';
import { objectIdSchema } from './commonSchemas.js';

const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'Use a valid hex color such as #9A5B32');

const safeExternalLinkSchema = z
  .union([z.string().trim().max(500), z.literal(''), z.null()])
  .optional()
  .refine(
    (val) => !val || isSafeExternalUrl(val),
    'External links must start with https:// or http://'
  )
  .transform((val) => (val && val.trim() ? val.trim() : null));

export const websiteSlugParamsSchema = z
  .object({
    slug: z.string().trim().toLowerCase().min(3).max(64).regex(SLUG_REGEX, 'Invalid website slug'),
  })
  .strict();

export const websiteSectionInputSchema = z
  .object({
    id: z.string().trim().min(1).max(80),
    type: z.enum(WEBSITE_SECTION_TYPES),
    enabled: z.boolean().default(true),
    order: z.number().int().min(0).max(100),
    title: z.string().trim().max(140).default(''),
    description: z.string().trim().max(1200).default(''),
  })
  .strict();

export const websiteImageNoteInputSchema = z
  .object({
    id: z.string().trim().min(1).max(80),
    elementId: z.string().trim().max(100).default(''),
    assetId: objectIdSchema.nullable().optional().default(null),
    title: z.string().trim().max(120).default(''),
    description: z.string().trim().max(800).default(''),
    relatedGoal: z.string().trim().max(160).default(''),
    externalLink: safeExternalLinkSchema,
    visible: z.boolean().default(true),
  })
  .strict();

export const websiteThemeInputSchema = z
  .object({
    mode: z.enum(WEBSITE_THEME_MODES).default('light'),
    primaryColor: hexColorSchema.default('#9A5B32'),
    backgroundColor: hexColorSchema.default('#FAF8F5'),
    fontPairing: z.enum(SUPPORTED_TYPOGRAPHY_IDS).default('studio-sans'),
    heroImageElementId: z.string().trim().max(100).nullable().optional().default(null),
    heroImageAssetId: objectIdSchema.nullable().optional().default(null),
  })
  .strict();

export const createWebsiteBodySchema = z
  .object({
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .min(3, 'Slug must be at least 3 characters')
      .max(64, 'Slug must be 64 characters or fewer')
      .regex(SLUG_REGEX, 'Slug may only contain lowercase letters, numbers, and hyphens')
      .optional(),
    title: z.string().trim().min(1).max(120).optional(),
    subtitle: z.string().trim().max(300).optional(),
    layout: z.enum(WEBSITE_LAYOUTS).optional(),
    theme: websiteThemeInputSchema.partial().optional(),
    sections: z.array(websiteSectionInputSchema).max(MAX_WEBSITE_SECTIONS).optional(),
    imageNotes: z.array(websiteImageNoteInputSchema).max(MAX_WEBSITE_IMAGE_NOTES).optional(),
  })
  .strict();

export const updateWebsiteBodySchema = z
  .object({
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .min(3, 'Slug must be at least 3 characters')
      .max(64, 'Slug must be 64 characters or fewer')
      .regex(SLUG_REGEX, 'Slug may only contain lowercase letters, numbers, and hyphens')
      .optional(),
    title: z.string().trim().min(1, 'Website title is required').max(120).optional(),
    subtitle: z.string().trim().max(300).optional(),
    layout: z.enum(WEBSITE_LAYOUTS).optional(),
    theme: websiteThemeInputSchema.partial().optional(),
    sections: z.array(websiteSectionInputSchema).max(MAX_WEBSITE_SECTIONS).optional(),
    imageNotes: z.array(websiteImageNoteInputSchema).max(MAX_WEBSITE_IMAGE_NOTES).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one website field to update',
  });

export const publishWebsiteBodySchema = z
  .object({
    confirmPublic: z
      .boolean()
      .refine((v) => v === true, 'Confirm that publishing makes this website publicly accessible'),
  })
  .strict();

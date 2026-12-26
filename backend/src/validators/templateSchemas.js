import { z } from 'zod';
import { BOARD_VISIBILITIES, MAX_ELEMENTS_PER_BOARD } from '../constants/domain.js';
import { TEMPLATE_CATEGORIES } from '../models/Template.js';
import { boardElementSchema, canvasSettingsSchema, designSettingsSchema } from './boardSchemas.js';

export const TEMPLATE_SORT_OPTIONS = Object.freeze([
  'featured',
  'newest',
  'alpha_asc',
  'alpha_desc',
]);

const normalizedTagsSchema = z
  .array(z.string().trim().min(1).max(32))
  .max(12, 'At most 12 tags are allowed')
  .transform((tags) => [...new Set(tags.map((t) => t.toLowerCase()))]);

export const listTemplatesQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(18),
    search: z.string().trim().max(100).optional(),
    category: z.enum(TEMPLATE_CATEGORIES).optional(),
    featured: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
    sort: z.enum(TEMPLATE_SORT_OPTIONS).default('featured'),
  })
  .strict();

export const templateIdParamSchema = z.object({
  templateId: z.string().trim().min(1).max(120),
});

export const createPersonalTemplateBodySchema = z
  .object({
    name: z.string().trim().min(1, 'Template name is required').max(100),
    description: z.string().trim().max(400).default(''),
    category: z.enum(TEMPLATE_CATEGORIES).default('Custom Layouts'),
    tags: normalizedTagsSchema.optional().default([]),
    layoutType: z.string().trim().max(60).optional().default('Custom'),
    colorPalette: z.array(z.string().trim().max(32)).max(8).optional(),
    typography: z
      .object({
        headingFont: z.string().trim().max(80).default('Poppins'),
        bodyFont: z.string().trim().max(80).default('Poppins'),
      })
      .strict()
      .optional(),
    includeOwnedImages: z.boolean().optional().default(false),
    canvasSettings: canvasSettingsSchema,
    designSettings: designSettingsSchema.optional(),
    elements: z
      .array(boardElementSchema)
      .max(MAX_ELEMENTS_PER_BOARD)
      .refine((items) => {
        const ids = new Set(items.map((el) => el.id));
        return ids.size === items.length;
      }, 'Duplicate element IDs are not allowed')
      .refine(
        (items) => items.every((el) => ['image', 'text', 'shape', 'sticker'].includes(el.type)),
        'Templates may only contain image, text, shape, or sticker elements'
      ),
  })
  .strict();

export const updatePersonalTemplateBodySchema = z
  .object({
    name: z.string().trim().min(1, 'Template name cannot be empty').max(100).optional(),
    description: z.string().trim().max(400).optional(),
    category: z.enum(TEMPLATE_CATEGORIES).optional(),
    tags: normalizedTagsSchema.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one metadata field to update',
  });

export const createBoardFromTemplateBodySchema = z
  .object({
    templateId: z.string().trim().min(1, 'Template ID is required').max(120),
    title: z.string().trim().min(1, 'Board title is required').max(120),
    description: z.string().trim().max(1000).optional().default(''),
    targetYear: z.number().int().min(2020).max(2100).optional(),
    visibility: z.enum(BOARD_VISIBILITIES).optional().default('private'),
  })
  .strict();

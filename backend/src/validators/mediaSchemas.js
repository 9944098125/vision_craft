import { z } from 'zod';
import { MAX_ASSET_TAGS, MAX_TAG_LENGTH, MEDIA_SOURCES } from '../constants/domain.js';
import { objectIdSchema } from './commonSchemas.js';

export const MEDIA_SORT_OPTIONS = Object.freeze([
  'created_desc',
  'created_asc',
  'name_asc',
  'name_desc',
  'size_desc',
  'size_asc',
]);

const normalizedTagsSchema = z
  .array(z.string().trim().min(1).max(MAX_TAG_LENGTH))
  .max(MAX_ASSET_TAGS, `At most ${MAX_ASSET_TAGS} tags are allowed`)
  .transform((tags) => {
    const seen = new Set();
    const out = [];
    for (const tag of tags) {
      const lower = tag.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        out.push(lower);
      }
    }
    return out;
  });

export const listMediaQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(18),
    search: z.string().trim().max(120).optional(),
    source: z.enum(MEDIA_SOURCES).optional(),
    format: z.enum(['jpg', 'jpeg', 'png', 'webp', 'avif']).optional(),
    isFavorite: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
    tags: z.string().trim().max(240).optional(),
    sort: z.enum(MEDIA_SORT_OPTIONS).default('created_desc'),
  })
  .strict();

export const updateMediaBodySchema = z
  .object({
    displayName: z.string().trim().min(1, 'Display name cannot be empty').max(160).optional(),
    altText: z.string().trim().max(240).optional(),
    tags: normalizedTagsSchema.optional(),
    isFavorite: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one metadata field to update',
  });

export const deleteMediaQuerySchema = z
  .object({
    force: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
  })
  .strict();

export const bulkDeleteMediaBodySchema = z
  .object({
    assetIds: z
      .array(objectIdSchema)
      .min(1, 'Select at least one asset to delete')
      .max(50, 'Cannot delete more than 50 assets at once')
      .refine((ids) => new Set(ids).size === ids.length, 'Asset IDs must be unique'),
    force: z.boolean().optional().default(false),
  })
  .strict();

export const attachThemeAssetsBodySchema = z
  .object({
    assetIds: z
      .array(objectIdSchema)
      .min(1, 'Select at least one media asset')
      .max(20, 'Cannot attach more than 20 assets at once')
      .refine((ids) => new Set(ids).size === ids.length, 'Asset IDs must be unique'),
  })
  .strict();

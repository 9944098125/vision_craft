import { z } from 'zod';
import {
  BOARD_VISIBILITIES,
  ELEMENT_TYPES,
  MAX_CANVAS_DIMENSION,
  MAX_ELEMENTS_PER_BOARD,
  MIN_CANVAS_DIMENSION,
} from '../constants/domain.js';
import { KNOWN_TEMPLATE_IDS } from '../constants/templates.js';
import { objectIdSchema, safeUrlSchema } from './commonSchemas.js';

export const BOARD_SORT_OPTIONS = Object.freeze([
  'updated_desc',
  'created_desc',
  'created_asc',
  'title_asc',
  'title_desc',
  'year_asc',
  'year_desc',
]);

export const elementStylesSchema = z
  .object({
    color: z.string().trim().max(32).optional(),
    backgroundColor: z.string().trim().max(32).optional(),
    borderColor: z.string().trim().max(32).optional(),
    borderWidth: z.number().min(0).max(24).optional(),
    borderRadius: z.number().min(0).max(500).optional(),
    fontFamily: z.string().trim().max(80).optional(),
    fontSize: z.number().min(8).max(240).optional(),
    fontWeight: z.union([z.literal(400), z.literal(600), z.literal(800)]).optional(),
    textAlign: z.enum(['left', 'center', 'right']).optional(),
    lineHeight: z.number().min(0.8).max(3).optional(),
    letterSpacing: z.number().min(-10).max(40).optional(),
    padding: z.number().min(0).max(120).optional(),
    shadow: z.enum(['none', 'sm', 'md', 'lg']).optional(),
  })
  .strict();

export const elementContentSchema = z
  .object({
    text: z.string().max(2000).optional(),
    caption: z.string().max(300).optional(),
    url: z.union([safeUrlSchema, z.literal('')]).optional(),
    alt: z.string().trim().max(240).optional(),
    fit: z.enum(['cover', 'contain', 'fill']).optional(),
    shapeKind: z
      .enum(['rectangle', 'rounded-rectangle', 'circle', 'pill', 'line', 'frame'])
      .nullable()
      .optional(),
    stickerKey: z.string().trim().max(80).nullable().optional(),
  })
  .strict();

export const boardElementSchema = z
  .object({
    id: z.string().trim().min(1).max(100),
    type: z.enum(ELEMENT_TYPES),
    x: z
      .number()
      .min(-2000)
      .max(MAX_CANVAS_DIMENSION + 2000),
    y: z
      .number()
      .min(-2000)
      .max(MAX_CANVAS_DIMENSION + 2000),
    width: z.number().min(1).max(MAX_CANVAS_DIMENSION),
    height: z.number().min(1).max(MAX_CANVAS_DIMENSION),
    rotation: z.number().min(-360).max(360).default(0),
    zIndex: z.number().int().min(0).max(10000).default(0),
    opacity: z.number().min(0).max(1).default(1),
    locked: z.boolean().default(false),
    hidden: z.boolean().default(false),
    content: elementContentSchema.optional(),
    assetId: objectIdSchema.nullable().optional(),
    themeId: objectIdSchema.nullable().optional(),
    styles: elementStylesSchema.optional(),
    metadata: z
      .object({
        label: z.string().trim().max(100).optional(),
        assetRemoved: z.boolean().optional(),
        aiGenerated: z.boolean().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const canvasSettingsSchema = z
  .object({
    width: z.number().int().min(MIN_CANVAS_DIMENSION).max(MAX_CANVAS_DIMENSION).default(1280),
    height: z.number().int().min(MIN_CANVAS_DIMENSION).max(MAX_CANVAS_DIMENSION).default(800),
    backgroundColor: z.string().trim().max(32).default('#f7f5f0'),
    backgroundType: z.enum(['color', 'image']).default('color'),
    backgroundImageAssetId: objectIdSchema.nullable().default(null),
    backgroundOpacity: z.number().min(0).max(1).default(1),
    showGrid: z.boolean().default(true),
    snapToGrid: z.boolean().default(true),
    gridSize: z.number().int().min(4).max(128).default(20),
  })
  .strict();

export const designSettingsSchema = z
  .object({
    fontFamily: z.string().trim().max(80).optional(),
    accentColor: z.string().trim().max(32).optional(),
    paletteId: z.string().trim().max(64).optional(),
    showCaptions: z.boolean().optional(),
  })
  .strict();

const templateIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .refine((val) => KNOWN_TEMPLATE_IDS.includes(val), 'Unknown template reference');

export const createBoardBodySchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Title is required')
      .max(120, 'Title must be at most 120 characters'),
    description: z
      .string()
      .trim()
      .max(1000, 'Description must be at most 1000 characters')
      .default(''),
    targetYear: z.number().int().min(2020).max(2100).optional(),
    templateId: templateIdSchema.nullable().optional(),
    designSettings: designSettingsSchema.optional(),
    canvasSettings: canvasSettingsSchema.optional(),
    elements: z.array(boardElementSchema).max(MAX_ELEMENTS_PER_BOARD).default([]),
  })
  .strict();

export const updateBoardBodySchema = z
  .object({
    title: z.string().trim().min(1, 'Title cannot be empty').max(120).optional(),
    description: z.string().trim().max(1000).optional(),
    targetYear: z.number().int().min(2020).max(2100).optional(),
    templateId: templateIdSchema.nullable().optional(),
    designSettings: designSettingsSchema.optional(),
    canvasSettings: canvasSettingsSchema.optional(),
    elements: z.array(boardElementSchema).max(MAX_ELEMENTS_PER_BOARD).optional(),
    expectedRevision: z.number().int().min(1).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).some((key) => key !== 'expectedRevision'), {
    message: 'Provide at least one field to update',
  });

export const listBoardsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(12),
    search: z.string().trim().max(120).optional().default(''),
    status: z.enum(['active', 'archived', 'all']).default('active'),
    visibility: z.enum(BOARD_VISIBILITIES).optional(),
    targetYear: z.coerce.number().int().min(2020).max(2100).optional(),
    templateId: templateIdSchema.optional(),
    sort: z.enum(BOARD_SORT_OPTIONS).default('updated_desc'),
  })
  .strict();

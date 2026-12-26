import { z } from 'zod';
import { MAX_ELEMENTS_PER_BOARD } from '../constants/domain.js';
import { boardElementSchema, canvasSettingsSchema, designSettingsSchema } from './boardSchemas.js';
import { objectIdSchema } from './commonSchemas.js';

const SUPPORTED_EDITOR_ELEMENT_TYPES = new Set(['image', 'text', 'shape', 'sticker']);

const editorElementSchema = boardElementSchema.superRefine((el, ctx) => {
  if (!SUPPORTED_EDITOR_ELEMENT_TYPES.has(el.type)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['type'],
      message: `Unsupported editor element type "${el.type}". Allowed: image, text, shape, sticker.`,
    });
  }
});

export const saveEditorDocumentBodySchema = z
  .object({
    expectedVersion: z.number().int().min(1).optional(),
    saveSource: z
      .enum(['autosave', 'manual_save', 'template_apply', 'conflict_resolution'])
      .optional()
      .default('manual_save'),
    summary: z.string().trim().max(240).optional().default(''),
    forceOverwrite: z.boolean().optional().default(false),
    canvasSettings: canvasSettingsSchema,
    designSettings: designSettingsSchema.optional(),
    elements: z
      .array(editorElementSchema)
      .max(MAX_ELEMENTS_PER_BOARD, `Cannot exceed ${MAX_ELEMENTS_PER_BOARD} elements per board`)
      .refine((items) => {
        const ids = new Set(items.map((el) => el.id));
        return ids.size === items.length;
      }, 'Duplicate element IDs are not allowed'),
  })
  .strict();

export const listRevisionsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    sort: z.enum(['newest', 'oldest']).default('newest'),
  })
  .strict();

export const revisionParamsSchema = z.object({
  boardId: objectIdSchema,
  revisionId: objectIdSchema,
});

export const restoreRevisionBodySchema = z
  .object({
    expectedVersion: z.number().int().min(1),
  })
  .strict();

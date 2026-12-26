import { z } from 'zod';
import { objectIdSchema } from './commonSchemas.js';

function validateExpiration(value, context, { partial = false } = {}) {
  if (value.expiration === 'custom' && !value.expiresAt) {
    context.addIssue({
      code: 'custom',
      path: ['expiresAt'],
      message: 'Choose an expiration date.',
    });
  }
  if (value.expiration && value.expiration !== 'custom' && value.expiresAt) {
    context.addIssue({
      code: 'custom',
      path: ['expiresAt'],
      message: 'Custom expiration is required only for custom mode.',
    });
  }
  if (!value.expiration && value.expiresAt) {
    context.addIssue({
      code: 'custom',
      path: ['expiration'],
      message: 'Choose custom expiration for a date.',
    });
  }
  if (!partial && value.expiration !== 'custom' && value.expiresAt) {
    context.addIssue({
      code: 'custom',
      path: ['expiresAt'],
      message: 'Custom expiration is required only for custom mode.',
    });
  }
  if (value.expiresAt && new Date(value.expiresAt) <= new Date()) {
    context.addIssue({
      code: 'custom',
      path: ['expiresAt'],
      message: 'Expiration must be in the future.',
    });
  }
}

const passwordSchema = z
  .string()
  .min(12, 'Share password must be at least 12 characters.')
  .max(128, 'Share password must be at most 128 characters.')
  .refine((value) => /[a-z]/.test(value), 'Include a lowercase letter.')
  .refine((value) => /[A-Z]/.test(value), 'Include an uppercase letter.')
  .refine((value) => /\d/.test(value), 'Include a number.')
  .refine((value) => /[^A-Za-z0-9]/.test(value), 'Include a symbol.');

export const boardShareParamsSchema = z.object({ boardId: objectIdSchema });
export const boardShareIdParamsSchema = z.object({
  boardId: objectIdSchema,
  shareId: objectIdSchema,
});
export const publicShareParamsSchema = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{40,64}$/),
});

export const createBoardShareBodySchema = z
  .object({
    accessMode: z.enum(['unlisted', 'public']).default('unlisted'),
    label: z.string().trim().max(120).default(''),
    password: passwordSchema.optional(),
    expiration: z.enum(['none', '24h', '7d', '30d', 'custom']).default('none'),
    expiresAt: z.string().datetime({ offset: true }).optional(),
    confirmPublic: z.boolean().optional(),
  })
  .strict()
  .superRefine((value, context) => {
    validateExpiration(value, context);
    if (value.accessMode === 'public' && value.confirmPublic !== true) {
      context.addIssue({
        code: 'custom',
        path: ['confirmPublic'],
        message: 'Confirm public publishing.',
      });
    }
  });

export const updateBoardShareBodySchema = z
  .object({
    label: z.string().trim().max(120).optional(),
    password: z.union([passwordSchema, z.null()]).optional(),
    expiration: z.enum(['none', '24h', '7d', '30d', 'custom']).optional(),
    expiresAt: z.string().datetime({ offset: true }).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, 'At least one setting is required.')
  .superRefine((value, context) => {
    validateExpiration(value, context, { partial: true });
  });

export const boardPrivacyBodySchema = z
  .object({
    mode: z.enum(['private', 'unlisted', 'public']),
    confirmPublic: z.boolean().optional(),
  })
  .strict()
  .refine((value) => value.mode !== 'public' || value.confirmPublic === true, {
    path: ['confirmPublic'],
    message: 'Confirm public publishing.',
  });

export const verifySharePasswordBodySchema = z
  .object({ password: z.string().min(1).max(128) })
  .strict();

export function getShareExpiration(body, now = Date.now()) {
  if (body.expiration === 'custom') return new Date(body.expiresAt);
  const duration = { '24h': 24 * 60 * 60 * 1000, '7d': 7 * 86400000, '30d': 30 * 86400000 }[
    body.expiration
  ];
  return duration ? new Date(now + duration) : null;
}

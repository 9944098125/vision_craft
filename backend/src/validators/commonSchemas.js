import { z } from 'zod';
import { isValidObjectId } from '../utils/crypto.js';

export const objectIdSchema = z.string().trim().refine(isValidObjectId, 'Invalid MongoDB ObjectId');

export const safeUrlSchema = z
  .string()
  .trim()
  .url('Must be a valid URL')
  .max(1000)
  .refine((value) => /^https?:\/\//i.test(value), 'Only http and https URLs are allowed');

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.string().trim().max(40).optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  search: z.string().trim().max(120).optional(),
});

export function idParamSchema(paramName = 'id') {
  return z.object({
    [paramName]: objectIdSchema,
  });
}

import { z } from 'zod';

const timezoneSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .refine((timezone) => {
    try {
      new Intl.DateTimeFormat('en', { timeZone: timezone });
      return true;
    } catch {
      return false;
    }
  }, 'Choose a valid IANA timezone');

export const updateProfileBodySchema = z
  .object({
    name: z.string().trim().min(2).max(80),
  })
  .strict();

export const updatePreferencesBodySchema = z
  .object({
    theme: z.enum(['light', 'dark', 'system']).optional(),
    timezone: timezoneSchema.optional(),
    dateFormat: z.enum(['locale', 'mdy', 'dmy', 'ymd']).optional(),
    notifications: z
      .object({
        productUpdatesEmail: z.boolean().optional(),
        sharingActivityEmail: z.boolean().optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .refine((preferences) => Object.keys(preferences).length > 0, 'Choose at least one setting');

export const sessionFamilyParamSchema = z.object({ familyId: z.string().uuid() }).strict();

export const ONBOARDING_KEYS = Object.freeze([
  'welcome',
  'dashboard-create',
  'dashboard-discovery',
  'boards',
  'discover',
  'templates',
  'media',
  'editor',
]);

export const markOnboardingBodySchema = z
  .object({
    keys: z.array(z.enum(ONBOARDING_KEYS)).min(1).max(ONBOARDING_KEYS.length),
  })
  .strict();

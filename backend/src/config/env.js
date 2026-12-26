import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENV_FILE_PATH = path.resolve(__dirname, '../../.env');

// Always load the single consolidated backend/.env regardless of working directory
dotenv.config({ path: ENV_FILE_PATH });

const emptyToUndefined = (value) => (value === '' ? undefined : value);

const booleanString = z.preprocess((value) => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1') return true;
    if (normalized === 'false' || normalized === '0' || normalized === '') return false;
  }
  return value;
}, z.boolean().default(false));

const optionalString = z.preprocess(emptyToUndefined, z.string().trim().min(1).optional());

const optionalUrl = z.preprocess(emptyToUndefined, z.string().trim().url().optional());

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGODB_URI: optionalString,
  CLIENT_ORIGIN: optionalString,
  CLIENT_URL: optionalString,

  JWT_ACCESS_SECRET: optionalString,
  JWT_REFRESH_SECRET: optionalString,
  JWT_ACCESS_EXPIRES_IN: z.preprocess(emptyToUndefined, z.string().trim().default('15m')),
  JWT_REFRESH_EXPIRES_IN: z.preprocess(emptyToUndefined, z.string().trim().default('7d')),
  JWT_REFRESH_REMEMBER_EXPIRES_IN: z.preprocess(emptyToUndefined, z.string().trim().default('30d')),

  COOKIE_DOMAIN: optionalString,
  COOKIE_SAME_SITE: z.preprocess(emptyToUndefined, z.enum(['lax', 'strict', 'none']).optional()),
  COOKIE_SECURE: z.preprocess((value) => {
    if (value === '' || value === undefined) return undefined;
    if (typeof value === 'boolean') return value;
    return String(value).trim().toLowerCase() === 'true';
  }, z.boolean().optional()),

  PASSWORD_RESET_EXPIRES_MINUTES: z.coerce.number().int().min(5).max(120).default(30),
  EMAIL_VERIFICATION_EXPIRES_HOURS: z.coerce.number().int().min(1).max(168).default(24),
  EMAIL_PROVIDER_ENABLED: booleanString,
  EMAIL_PROVIDER: z.preprocess(
    emptyToUndefined,
    z.enum(['smtp', 'brevo', 'resend', 'none']).default('none')
  ),
  BREVO_API_KEY: optionalString,
  SMTP_HOST: optionalString,
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_SECURE: booleanString,
  SMTP_USER: optionalString,
  SMTP_PASS: optionalString,
  EMAIL_FROM: optionalString,

  CLOUDINARY_CLOUD_NAME: optionalString,
  CLOUDINARY_UPLOAD_PRESET: optionalString,
  CLOUDINARY_API_KEY: optionalString,
  CLOUDINARY_SECRET: optionalString,
  CLOUDINARY_API_SECRET: optionalString,
  CLOUDINARY_FOLDER: z.preprocess(
    emptyToUndefined,
    z.string().trim().min(1).max(64).default('visioncraft')
  ),

  AI_ENABLED: booleanString,
  AI_PROVIDER: z.preprocess(
    emptyToUndefined,
    z.enum(['openrouter', 'openai', 'custom']).default('openrouter')
  ),
  OPEN_ROUTER_API_KEY: optionalString,
  OPENROUTER_MODEL: optionalString,
  OPENROUTER_BASE_URL: optionalUrl,
  OPENAI_API_KEY: optionalString,
  OPENAI_MODEL: optionalString,
  OPENAI_BASE_URL: optionalUrl,
  AI_MAX_REQUESTS_PER_USER_PER_DAY: z.coerce.number().int().min(1).max(500).default(30),
  AI_MAX_OUTPUT_TOKENS: z.coerce.number().int().min(100).max(4000).default(1200),
  AI_REQUEST_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(30000),
  AI_IMAGE_ANALYSIS_ENABLED: z.preprocess((value) => {
    if (value === undefined || value === '') return true;
    if (typeof value === 'boolean') return value;
    const normalized = String(value).trim().toLowerCase();
    if (normalized === 'false' || normalized === '0') return false;
    return true;
  }, z.boolean().default(true)),

  IMAGE_GEN_ENABLED: booleanString,
  IMAGE_GEN_PROVIDER: optionalString,
  IMAGE_GEN_API_KEY: optionalString,
  IMAGE_GEN_MODEL: optionalString,

  MAX_UPLOAD_SIZE_MB: z.coerce.number().positive().max(100).default(10),
  MAX_UPLOAD_FILES: z.coerce.number().int().min(1).max(25).default(10),
});

/**
 * Validates raw environment variables and enforces stricter rules in production.
 */
export function loadEnv(rawEnv = process.env) {
  const parsed = envSchema.safeParse(rawEnv);

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `  - ${issue.path.join('.') || 'ENV'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${details}`);
  }

  const config = parsed.data;
  const warnings = [];
  const missingProductionVars = [];

  if (!config.MONGODB_URI) {
    missingProductionVars.push('MONGODB_URI');
    warnings.push('MONGODB_URI is not set; database connection will be skipped.');
  }

  if (!config.JWT_ACCESS_SECRET) {
    missingProductionVars.push('JWT_ACCESS_SECRET');
    warnings.push('JWT_ACCESS_SECRET is not set; authentication will be unavailable.');
  }

  if (!config.JWT_REFRESH_SECRET) {
    missingProductionVars.push('JWT_REFRESH_SECRET');
    warnings.push('JWT_REFRESH_SECRET is not set; token refresh will be unavailable.');
  }

  if (config.NODE_ENV === 'production' && missingProductionVars.length > 0) {
    throw new Error(
      `Missing required production environment variables: ${missingProductionVars.join(', ')}`
    );
  }

  const cloudinarySecret = config.CLOUDINARY_SECRET || config.CLOUDINARY_API_SECRET;
  const cloudinaryConfigured = Boolean(
    config.CLOUDINARY_CLOUD_NAME && config.CLOUDINARY_API_KEY && cloudinarySecret
  );

  const aiTextConfigured = Boolean(
    config.AI_ENABLED &&
    ((config.AI_PROVIDER === 'openrouter' &&
      config.OPEN_ROUTER_API_KEY &&
      config.OPENROUTER_MODEL) ||
      (config.AI_PROVIDER === 'openai' && config.OPENAI_API_KEY && config.OPENAI_MODEL))
  );

  if (config.AI_ENABLED && !aiTextConfigured) {
    warnings.push(
      `AI_ENABLED is true for provider "${config.AI_PROVIDER}", but API key or model is missing; AI endpoints will report unavailable.`
    );
  }

  const imageGenConfigured = Boolean(
    config.IMAGE_GEN_ENABLED && config.IMAGE_GEN_PROVIDER && config.IMAGE_GEN_API_KEY
  );

  const rawOrigins = config.CLIENT_ORIGIN || config.CLIENT_URL || 'http://localhost:3000';
  const clientOrigins = rawOrigins
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  if (config.NODE_ENV === 'production' && clientOrigins.includes('*')) {
    throw new Error('CLIENT_ORIGIN cannot use a wildcard when production credentials are enabled.');
  }

  const isLocalOrigin = (url) => /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(url);
  const explicitClientUrl = config.CLIENT_URL ? config.CLIENT_URL.trim().replace(/\/+$/, '') : '';
  const nonLocalOrigin = clientOrigins.find((origin) => origin !== '*' && !isLocalOrigin(origin));
  const resolvedClientUrl =
    explicitClientUrl ||
    nonLocalOrigin ||
    clientOrigins.find((origin) => origin !== '*') ||
    'http://localhost:3000';

  if (
    explicitClientUrl &&
    !clientOrigins.includes(explicitClientUrl) &&
    !clientOrigins.includes('*')
  ) {
    clientOrigins.push(explicitClientUrl);
  }

  if (config.NODE_ENV === 'production' && isLocalOrigin(resolvedClientUrl)) {
    warnings.push(
      'CLIENT_URL points to localhost in production; verification and password-reset emails will link to localhost. Set CLIENT_URL to your deployed frontend URL.'
    );
  }

  return Object.freeze({
    ...config,
    // Vercel and Railway use different sites, so production refresh cookies
    // must opt into cross-site delivery. `cookieSecure` defaults to true in
    // production below, as required by browsers for SameSite=None.
    COOKIE_SAME_SITE:
      config.COOKIE_SAME_SITE ?? (config.NODE_ENV === 'production' ? 'none' : 'lax'),
    CLOUDINARY_SECRET: cloudinarySecret,
    CLIENT_ORIGIN: rawOrigins,
    CLIENT_URL: resolvedClientUrl,
    clientOrigins,
    cookieSecure: config.COOKIE_SECURE ?? config.NODE_ENV === 'production',
    maxUploadSizeBytes: Math.round(config.MAX_UPLOAD_SIZE_MB * 1024 * 1024),
    isDevelopment: config.NODE_ENV === 'development',
    isProduction: config.NODE_ENV === 'production',
    isTest: config.NODE_ENV === 'test',
    integrations: Object.freeze({
      mongodbConfigured: Boolean(config.MONGODB_URI),
      cloudinaryConfigured,
      aiTextConfigured,
      imageGenConfigured,
    }),
    warnings,
  });
}

export const env = loadEnv();

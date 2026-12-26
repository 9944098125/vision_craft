import { env } from './env.js';

const SENSITIVE_KEY_PATTERN =
  /(password|passwordhash|smtp_pass|token|tokenhash|secret|apikey|api_key|authorization|cookie|mongodb_uri|open_router_api_key|cloudinary_secret|jwt_access_secret|jwt_refresh_secret)/i;

const SECRET_VALUE_PATTERN = /(sk-or-v1-[A-Za-z0-9_-]+|mongodb(\+srv)?:\/\/[^\s]+)/gi;

function redactValue(value, depth = 0) {
  if (depth > 4) return '[TRUNCATED]';
  if (value === null || value === undefined) return value;

  if (typeof value === 'string') {
    return value.replace(SECRET_VALUE_PATTERN, '[REDACTED]');
  }

  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, depth + 1));
  }

  if (typeof value === 'object') {
    const clean = {};
    for (const [key, entry] of Object.entries(value)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        clean[key] = '[REDACTED]';
      } else {
        clean[key] = redactValue(entry, depth + 1);
      }
    }
    return clean;
  }

  return value;
}

export function sanitizeLogMeta(meta) {
  if (!meta || typeof meta !== 'object') return {};
  return redactValue(meta);
}

function formatMessage(level, message, meta) {
  const timestamp = new Date().toISOString();
  const safeMessage =
    typeof message === 'string' ? message.replace(SECRET_VALUE_PATTERN, '[REDACTED]') : message;
  const base = `[${timestamp}] [${level.toUpperCase()}] ${safeMessage}`;
  const safeMeta = sanitizeLogMeta(meta);
  if (!safeMeta || Object.keys(safeMeta).length === 0) {
    return base;
  }
  return `${base} ${JSON.stringify(safeMeta)}`;
}

/**
 * Lightweight structured logger that keeps test output quiet and redacts secrets.
 */
export const logger = {
  info(message, meta) {
    if (!env.isTest) {
      console.log(formatMessage('info', message, meta));
    }
  },
  warn(message, meta) {
    if (!env.isTest) {
      console.warn(formatMessage('warn', message, meta));
    }
  },
  error(message, meta) {
    console.error(formatMessage('error', message, meta));
  },
  debug(message, meta) {
    if (env.isDevelopment) {
      console.debug(formatMessage('debug', message, meta));
    }
  },
};

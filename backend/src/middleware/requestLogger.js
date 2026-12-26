import morgan from 'morgan';
import { env } from '../config/env.js';

/**
 * HTTP request logger middleware. Disabled in test runs to keep assertions clean.
 */
export function requestLogger() {
  if (env.isTest) {
    return (_req, _res, next) => next();
  }

  morgan.token('safe-url', (req) =>
    String(req.originalUrl || req.url || '').replace(
      /\/api\/v\d+\/public\/shares\/[^/?]+/g,
      '/api/v1/public/shares/[redacted]'
    )
  );
  morgan.token('safe-referrer', (req) =>
    String(req.headers?.referer || '').replace(
      /\/share\/[^/?]+|\/public\/shares\/[^/?]+/g,
      (path) => `${path.slice(0, path.lastIndexOf('/') + 1)}[redacted]`
    )
  );
  return morgan(
    env.isProduction
      ? ':remote-addr - :remote-user [:date[clf]] ":method :safe-url HTTP/:http-version" :status :res[content-length] ":safe-referrer" ":user-agent"'
      : ':method :safe-url :status :response-time ms - :res[content-length]'
  );
}

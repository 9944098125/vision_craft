import { env } from '../config/env.js';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { ApiError } from '../utils/apiError.js';

function extractOrigin(urlString) {
  try {
    return new URL(urlString).origin;
  } catch {
    return null;
  }
}

/**
 * Verifies Origin / Referer on cookie-authenticated auth endpoints to defend against CSRF.
 * Requests without Origin/Referer (e.g., server-to-server or Supertest) pass through.
 */
export function csrfProtection(req, _res, next) {
  const allowedOrigins = env.clientOrigins;
  if (allowedOrigins.includes('*')) {
    return next();
  }

  const origin = req.headers.origin;
  const referer = req.headers.referer;
  const candidate = origin || (referer ? extractOrigin(referer) : null);

  if (!candidate) {
    return next();
  }

  if (!allowedOrigins.includes(candidate)) {
    return next(
      new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Cross-origin request rejected by CSRF protection',
        [],
        ERROR_CODES.CSRF_ERROR
      )
    );
  }

  return next();
}

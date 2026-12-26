import { ERROR_CODES } from '../constants/errorCodes.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { RefreshSession, User } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { verifyAccessToken } from '../utils/jwt.js';

function extractBearerToken(req) {
  const header = req.headers?.authorization;
  if (!header || typeof header !== 'string') return null;
  const [scheme, token] = header.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) return null;
  return token.trim();
}

/**
 * Verifies the Bearer access JWT and attaches safe `req.user` context.
 * Rejects missing, expired, invalid, deleted, or suspended accounts.
 */
export async function requireAuth(req, _res, next) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      throw new ApiError(
        HTTP_STATUS.UNAUTHORIZED,
        'Authentication required',
        [],
        ERROR_CODES.UNAUTHORIZED
      );
    }

    const payload = verifyAccessToken(token);
    if (!payload.sid) {
      throw new ApiError(
        HTTP_STATUS.UNAUTHORIZED,
        'Session is no longer tracked. Please sign in again.',
        [],
        ERROR_CODES.UNAUTHORIZED
      );
    }
    const user = await User.findById(payload.sub);

    if (!user) {
      throw new ApiError(
        HTTP_STATUS.UNAUTHORIZED,
        'Account not found or no longer active',
        [],
        ERROR_CODES.UNAUTHORIZED
      );
    }

    if (user.status === 'suspended') {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Your account has been suspended',
        [],
        ERROR_CODES.ACCOUNT_SUSPENDED
      );
    }

    const sessionActive = await RefreshSession.exists({
      user: user._id,
      familyId: payload.sid,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    });
    if (!sessionActive) {
      throw new ApiError(
        HTTP_STATUS.UNAUTHORIZED,
        'Session has been revoked. Please sign in again.',
        [],
        ERROR_CODES.UNAUTHORIZED
      );
    }

    req.user = user;
    req.auth = { id: String(user._id), role: user.role, sessionId: payload.sid || null };
    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Attaches `req.user` when a valid Bearer token is present; otherwise continues anonymously.
 */
export async function optionalAuth(req, _res, next) {
  const token = extractBearerToken(req);
  if (!token) {
    return next();
  }

  try {
    const payload = verifyAccessToken(token);
    const user = await User.findById(payload.sub);
    const sessionActive =
      Boolean(payload.sid) &&
      Boolean(
        await RefreshSession.exists({
          user: payload.sub,
          familyId: payload.sid,
          revokedAt: null,
          expiresAt: { $gt: new Date() },
        })
      );
    if (user && user.status === 'active' && sessionActive) {
      req.user = user;
      req.auth = { id: String(user._id), role: user.role, sessionId: payload.sid || null };
    }
  } catch {
    // Ignore invalid/expired optional tokens so public routes stay accessible.
  }

  return next();
}

/**
 * Enforces role-based access control on top of `requireAuth`.
 */
export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(
        new ApiError(
          HTTP_STATUS.UNAUTHORIZED,
          'Authentication required',
          [],
          ERROR_CODES.UNAUTHORIZED
        )
      );
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ApiError(
          HTTP_STATUS.FORBIDDEN,
          'You do not have permission to perform this action',
          [],
          ERROR_CODES.FORBIDDEN
        )
      );
    }

    return next();
  };
}

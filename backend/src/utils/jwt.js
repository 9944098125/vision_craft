import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { ApiError } from './apiError.js';

const UNIT_MS = Object.freeze({
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
});

export function parseDurationToMs(duration, fallbackMs = 7 * UNIT_MS.d) {
  if (typeof duration === 'number' && Number.isFinite(duration) && duration > 0) {
    return duration;
  }
  if (typeof duration !== 'string') return fallbackMs;
  const match = duration.trim().match(/^(\d+)([smhd])$/i);
  if (!match) return fallbackMs;
  return Number(match[1]) * UNIT_MS[match[2].toLowerCase()];
}

function requireSecret(secret, label) {
  if (!secret) {
    throw new ApiError(
      HTTP_STATUS.SERVICE_UNAVAILABLE,
      `${label} is not configured on the server`,
      [],
      ERROR_CODES.SERVICE_UNAVAILABLE
    );
  }
  return secret;
}

export function signAccessToken(user, sessionId = null) {
  const secret = requireSecret(env.JWT_ACCESS_SECRET, 'JWT_ACCESS_SECRET');
  const expiresIn = env.JWT_ACCESS_EXPIRES_IN;
  const payload = {
    sub: String(user._id),
    role: user.role,
    type: 'access',
    ...(sessionId ? { sid: sessionId } : {}),
  };

  return jwt.sign(payload, secret, {
    expiresIn,
    jwtid: crypto.randomUUID(),
  });
}

export function signRefreshToken({ user, familyId, rememberMe = false }) {
  const secret = requireSecret(env.JWT_REFRESH_SECRET, 'JWT_REFRESH_SECRET');
  const expiresIn = rememberMe ? env.JWT_REFRESH_REMEMBER_EXPIRES_IN : env.JWT_REFRESH_EXPIRES_IN;
  const maxAgeMs = parseDurationToMs(expiresIn);
  const expiresAt = new Date(Date.now() + maxAgeMs);

  const token = jwt.sign(
    {
      sub: String(user._id),
      fam: familyId,
      rem: Boolean(rememberMe),
      type: 'refresh',
    },
    secret,
    {
      expiresIn,
      jwtid: crypto.randomUUID(),
    }
  );

  return { token, expiresAt, maxAgeMs };
}

function verifyToken(token, secret, expectedType) {
  try {
    const payload = jwt.verify(token, secret);
    if (!payload || typeof payload !== 'object' || payload.type !== expectedType || !payload.sub) {
      throw new ApiError(
        HTTP_STATUS.UNAUTHORIZED,
        'Invalid authentication token',
        [],
        ERROR_CODES.INVALID_TOKEN
      );
    }
    return payload;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err?.name === 'TokenExpiredError') {
      throw new ApiError(
        HTTP_STATUS.UNAUTHORIZED,
        'Authentication token has expired',
        [],
        ERROR_CODES.TOKEN_EXPIRED
      );
    }
    throw new ApiError(
      HTTP_STATUS.UNAUTHORIZED,
      'Invalid authentication token',
      [],
      ERROR_CODES.INVALID_TOKEN
    );
  }
}

export function verifyAccessToken(token) {
  return verifyToken(token, requireSecret(env.JWT_ACCESS_SECRET, 'JWT_ACCESS_SECRET'), 'access');
}

export function verifyRefreshToken(token) {
  return verifyToken(token, requireSecret(env.JWT_REFRESH_SECRET, 'JWT_REFRESH_SECRET'), 'refresh');
}

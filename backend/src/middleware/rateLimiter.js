import { ERROR_CODES } from '../constants/errorCodes.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { ApiError } from '../utils/apiError.js';

/**
 * Lightweight in-memory sliding-window rate limiter foundation.
 * Swap with a Redis-backed store when scaling horizontally across multiple instances.
 */
export function createRateLimiter({
  windowMs = 15 * 60 * 1000,
  max = 120,
  message = 'Too many requests, please try again later.',
  keyGenerator,
  maxTrackedKeys = 10_000,
} = {}) {
  const hits = new Map();
  let requestsSinceCleanup = 0;

  const pruneExpiredKeys = (now) => {
    const windowStart = now - windowMs;
    for (const [key, timestamps] of hits) {
      if (!timestamps.length || timestamps[timestamps.length - 1] <= windowStart) {
        hits.delete(key);
      }
    }
  };

  return (req, res, next) => {
    const now = Date.now();
    const key = String(
      keyGenerator ? keyGenerator(req) : req.ip || req.socket?.remoteAddress || 'unknown'
    );
    const windowStart = now - windowMs;

    requestsSinceCleanup += 1;
    if (requestsSinceCleanup >= 512) {
      pruneExpiredKeys(now);
      requestsSinceCleanup = 0;
    }

    let timestamps = hits.get(key);
    if (!timestamps) {
      if (hits.size >= maxTrackedKeys) pruneExpiredKeys(now);
      // Fail closed for new identities when the bounded table is full. Existing
      // identities remain enforceable, and a later request reclaims expired keys.
      if (hits.size >= maxTrackedKeys) {
        res.setHeader('X-RateLimit-Limit', String(max));
        res.setHeader('X-RateLimit-Remaining', '0');
        res.setHeader('X-RateLimit-Reset', String(Math.ceil((now + windowMs) / 1000)));
        return next(
          new ApiError(HTTP_STATUS.TOO_MANY_REQUESTS, message, [], ERROR_CODES.RATE_LIMITED)
        );
      }
      timestamps = [];
    } else {
      timestamps = timestamps.filter((ts) => ts > windowStart);
    }

    // Once over the limit, the request is already blocked until the oldest hit
    // expires. Avoid appending an unbounded number of timestamps for that key.
    if (timestamps.length <= max) timestamps.push(now);
    hits.set(key, timestamps);

    const remaining = Math.max(0, max - timestamps.length);
    const resetAt = Math.ceil((timestamps[0] + windowMs) / 1000);

    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(remaining));
    res.setHeader('X-RateLimit-Reset', String(resetAt));

    if (timestamps.length > max) {
      return next(
        new ApiError(HTTP_STATUS.TOO_MANY_REQUESTS, message, [], ERROR_CODES.RATE_LIMITED)
      );
    }

    return next();
  };
}

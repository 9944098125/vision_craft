import crypto from 'node:crypto';
import mongoose from 'mongoose';

/**
 * Generates a cryptographically strong raw sharing token (returned once to caller, never persisted).
 */
export function generateShareToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('base64url');
}

/**
 * Hashes a raw token using SHA-256 hex digest for safe storage and constant-time lookup.
 */
export function hashToken(rawToken) {
  if (typeof rawToken !== 'string' || rawToken.trim().length === 0) {
    throw new Error('Token must be a non-empty string');
  }
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

/**
 * Strictly validates a 24-character MongoDB ObjectId string.
 */
export function isValidObjectId(value) {
  return (
    typeof value === 'string' &&
    /^[a-f\d]{24}$/i.test(value) &&
    mongoose.Types.ObjectId.isValid(value)
  );
}

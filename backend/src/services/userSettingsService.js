import { RefreshSession, User } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';

function notFound() {
  return new ApiError(HTTP_STATUS.NOT_FOUND, 'Account not found', [], ERROR_CODES.NOT_FOUND);
}

export async function updateUserProfile({ userId, name }) {
  const user = await User.findById(userId);
  if (!user) throw notFound();
  user.name = name.trim();
  await user.save();
  return user.toJSON();
}

export async function updateUserPreferences({ userId, preferences }) {
  const user = await User.findById(userId);
  if (!user) throw notFound();

  for (const [key, value] of Object.entries(preferences)) {
    if (key === 'notifications') {
      for (const [notificationKey, enabled] of Object.entries(value)) {
        user.set(`preferences.notifications.${notificationKey}`, enabled);
      }
    } else {
      user.set(`preferences.${key}`, value);
    }
  }

  await user.save();
  return { user: user.toJSON(), preferences: user.preferences.toObject() };
}

export async function markOnboardingSeen({ userId, keys }) {
  const user = await User.findByIdAndUpdate(
    userId,
    { $addToSet: { seenOnboarding: { $each: keys } } },
    { returnDocument: 'after' }
  );
  if (!user) throw notFound();
  return user.toJSON();
}

export async function listActiveSessions({ userId, currentSessionId }) {
  const now = new Date();
  const sessions = await RefreshSession.find({
    user: userId,
    revokedAt: null,
    expiresAt: { $gt: now },
  })
    .select('familyId userAgent createdAt updatedAt expiresAt')
    .sort({ updatedAt: -1 })
    .limit(30)
    .lean();

  const uniqueSessions = new Map();
  for (const session of sessions) {
    if (uniqueSessions.has(session.familyId)) continue;
    uniqueSessions.set(session.familyId, {
      id: session.familyId,
      userAgent: session.userAgent || 'Unknown device',
      createdAt: session.createdAt,
      lastActiveAt: session.updatedAt,
      expiresAt: session.expiresAt,
      current: session.familyId === currentSessionId,
    });
  }
  return [...uniqueSessions.values()];
}

export async function revokeUserSession({ userId, familyId, currentSessionId }) {
  if (familyId === currentSessionId) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Use sign out to revoke the current session',
      [],
      ERROR_CODES.VALIDATION_ERROR
    );
  }

  const result = await RefreshSession.updateMany(
    { user: userId, familyId, revokedAt: null },
    { $set: { revokedAt: new Date(), revocationReason: 'manual_revoke' } }
  );
  if (!result.modifiedCount) throw notFound();
  return { revoked: true };
}

export async function revokeOtherUserSessions({ userId, currentSessionId }) {
  if (!currentSessionId) {
    throw new ApiError(
      HTTP_STATUS.UNAUTHORIZED,
      'Current session could not be identified. Please sign in again.',
      [],
      ERROR_CODES.UNAUTHORIZED
    );
  }

  const result = await RefreshSession.updateMany(
    {
      user: userId,
      familyId: { $ne: currentSessionId },
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    },
    { $set: { revokedAt: new Date(), revocationReason: 'manual_revoke_others' } }
  );
  return { revokedCount: result.modifiedCount };
}

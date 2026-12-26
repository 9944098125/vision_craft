import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import {
  getEmailProviderStatus,
  sendPasswordResetEmail,
  sendVerificationEmail,
} from '../integrations/email/emailProvider.js';
import {
  EmailVerificationToken,
  PasswordResetToken,
  RefreshSession,
  User,
} from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { generateShareToken, hashToken } from '../utils/crypto.js';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/jwt.js';

const BCRYPT_ROUNDS = env.isTest ? 4 : 10;
const GENERIC_INVALID_CREDENTIALS = 'Invalid email or password';

async function issueSession({ user, rememberMe = false, familyId = null, meta = {} }) {
  const activeFamilyId = familyId || crypto.randomUUID();
  const accessToken = signAccessToken(user, activeFamilyId);
  const {
    token: refreshToken,
    expiresAt,
    maxAgeMs,
  } = signRefreshToken({
    user,
    familyId: activeFamilyId,
    rememberMe,
  });
  const tokenHash = hashToken(refreshToken);

  await RefreshSession.create({
    user: user._id,
    familyId: activeFamilyId,
    tokenHash,
    rememberMe: Boolean(rememberMe),
    expiresAt,
    userAgent: String(meta.userAgent || '').slice(0, 300),
    ipAddress: String(meta.ipAddress || '').slice(0, 64),
  });

  return {
    accessToken,
    refreshToken,
    refreshTokenHash: tokenHash,
    refreshMaxAgeMs: maxAgeMs,
  };
}

async function revokeAllUserSessions(userId, reason = 'manual_revoke') {
  const now = new Date();
  const result = await RefreshSession.updateMany(
    { user: userId, revokedAt: null },
    { $set: { revokedAt: now, revocationReason: reason } }
  );
  return result.modifiedCount;
}

async function createVerificationToken(user) {
  await EmailVerificationToken.updateMany(
    { user: user._id, usedAt: null },
    { $set: { usedAt: new Date() } }
  );

  const rawToken = generateShareToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + env.EMAIL_VERIFICATION_EXPIRES_HOURS * 60 * 60 * 1000);

  await EmailVerificationToken.create({
    user: user._id,
    tokenHash,
    expiresAt,
  });

  return rawToken;
}

async function createAndSendVerificationToken(user) {
  const verificationToken = await createVerificationToken(user);
  return sendVerificationEmail({ to: user.email, verificationToken });
}

export async function registerUser({ name, email, password, meta = {} }) {
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail }).lean();

  if (existing) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      'An account with this email already exists',
      [{ location: 'body', field: 'email', message: 'Email is already registered' }],
      ERROR_CODES.EMAIL_ALREADY_EXISTS
    );
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
    role: 'user',
    status: 'active',
    emailVerified: false,
    lastLoginAt: null,
    previousLoginAt: null,
    seenOnboarding: [],
  });

  const verificationToken = await createVerificationToken(user);
  const session = await issueSession({ user, rememberMe: false, meta });
  const emailProvider = getEmailProviderStatus();
  let verificationResult = { delivered: false };

  if (emailProvider.configured) {
    // Don't keep registration open while an external SMTP server responds.
    // The verification token and account already exist, and the email adapter
    // logs delivery failures without affecting account creation.
    verificationResult = { delivered: false, pending: true };
    void sendVerificationEmail({ to: user.email, verificationToken }).catch(() => {
      // Delivery failures are logged by the email adapter. Keep the API request
      // successful because retrying registration would only hit the email index.
    });
  } else {
    verificationResult = await sendVerificationEmail({
      to: user.email,
      verificationToken,
    });
  }

  return {
    user: user.toJSON(),
    accessToken: session.accessToken,
    refreshToken: session.refreshToken,
    refreshMaxAgeMs: session.refreshMaxAgeMs,
    emailVerification: verificationResult,
  };
}

export async function loginUser({ email, password, rememberMe = false, meta = {} }) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

  if (!user) {
    throw new ApiError(
      HTTP_STATUS.UNAUTHORIZED,
      GENERIC_INVALID_CREDENTIALS,
      [],
      ERROR_CODES.INVALID_CREDENTIALS
    );
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatches) {
    throw new ApiError(
      HTTP_STATUS.UNAUTHORIZED,
      GENERIC_INVALID_CREDENTIALS,
      [],
      ERROR_CODES.INVALID_CREDENTIALS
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

  user.previousLoginAt = user.lastLoginAt || null;
  user.lastLoginAt = new Date();
  await user.save();

  const session = await issueSession({ user, rememberMe, meta });

  return {
    user: user.toJSON(),
    accessToken: session.accessToken,
    refreshToken: session.refreshToken,
    refreshMaxAgeMs: session.refreshMaxAgeMs,
  };
}

export async function refreshAuthSession({ rawRefreshToken, meta = {} }) {
  if (!rawRefreshToken) {
    throw new ApiError(
      HTTP_STATUS.UNAUTHORIZED,
      'Refresh token is missing',
      [],
      ERROR_CODES.UNAUTHORIZED
    );
  }

  const payload = verifyRefreshToken(rawRefreshToken);
  const tokenHash = hashToken(rawRefreshToken);
  const now = new Date();

  const existing = await RefreshSession.findOne({ tokenHash }).select('+tokenHash +replacedByHash');
  if (!existing) {
    throw new ApiError(
      HTTP_STATUS.UNAUTHORIZED,
      'Refresh session is invalid',
      [],
      ERROR_CODES.INVALID_TOKEN
    );
  }

  if (existing.revokedAt) {
    // Token replay detected: revoke the entire token family immediately.
    await RefreshSession.updateMany(
      { familyId: existing.familyId, revokedAt: null },
      { $set: { revokedAt: now, revocationReason: 'token_replay_detected' } }
    );
    throw new ApiError(
      HTTP_STATUS.UNAUTHORIZED,
      'Refresh token has already been revoked. Please sign in again.',
      [],
      ERROR_CODES.INVALID_TOKEN
    );
  }

  if (existing.expiresAt <= now) {
    await RefreshSession.updateOne(
      { _id: existing._id, revokedAt: null },
      { $set: { revokedAt: now, revocationReason: 'expired' } }
    );
    throw new ApiError(
      HTTP_STATUS.UNAUTHORIZED,
      'Refresh session has expired',
      [],
      ERROR_CODES.TOKEN_EXPIRED
    );
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    await revokeAllUserSessions(existing.user, 'user_deleted');
    throw new ApiError(
      HTTP_STATUS.UNAUTHORIZED,
      'Account no longer exists',
      [],
      ERROR_CODES.UNAUTHORIZED
    );
  }

  if (user.status === 'suspended') {
    await revokeAllUserSessions(user._id, 'account_suspended');
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Your account has been suspended',
      [],
      ERROR_CODES.ACCOUNT_SUSPENDED
    );
  }

  // Atomically claim the current session to prevent concurrent double-rotation races.
  const rotated = await RefreshSession.findOneAndUpdate(
    { _id: existing._id, revokedAt: null },
    { $set: { revokedAt: now, revocationReason: 'rotated' } },
    { returnDocument: 'after' }
  );

  if (!rotated) {
    throw new ApiError(
      HTTP_STATUS.UNAUTHORIZED,
      'Refresh token is no longer active',
      [],
      ERROR_CODES.INVALID_TOKEN
    );
  }

  const nextSession = await issueSession({
    user,
    rememberMe: existing.rememberMe,
    familyId: existing.familyId,
    meta,
  });

  await RefreshSession.updateOne(
    { _id: existing._id },
    { $set: { replacedByHash: nextSession.refreshTokenHash } }
  );

  return {
    user: user.toJSON(),
    accessToken: nextSession.accessToken,
    refreshToken: nextSession.refreshToken,
    refreshMaxAgeMs: nextSession.refreshMaxAgeMs,
  };
}

export async function logoutSession({ rawRefreshToken }) {
  if (!rawRefreshToken) {
    return { revoked: false };
  }

  const tokenHash = hashToken(rawRefreshToken);
  const session = await RefreshSession.findOne({ tokenHash }).select('+tokenHash').lean();
  const result = session
    ? await RefreshSession.updateMany(
        { user: session.user, familyId: session.familyId, revokedAt: null },
        { $set: { revokedAt: new Date(), revocationReason: 'logout' } }
      )
    : { modifiedCount: 0 };

  return { revoked: result.modifiedCount > 0 };
}

export async function logoutAllSessions({ userId }) {
  const revokedCount = await revokeAllUserSessions(userId, 'logout_all');
  return { revokedCount };
}

export async function changeUserPassword({ userId, currentPassword, newPassword }) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'User not found', [], ERROR_CODES.NOT_FOUND);
  }

  const matches = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!matches) {
    throw new ApiError(
      HTTP_STATUS.UNAUTHORIZED,
      'Current password is incorrect',
      [{ location: 'body', field: 'currentPassword', message: 'Current password is incorrect' }],
      ERROR_CODES.INVALID_CREDENTIALS
    );
  }

  const sameAsCurrent = await bcrypt.compare(newPassword, user.passwordHash);
  if (sameAsCurrent) {
    throw new ApiError(
      HTTP_STATUS.UNPROCESSABLE_ENTITY,
      'New password must be different from your current password',
      [
        {
          location: 'body',
          field: 'newPassword',
          message: 'Choose a password you have not just used',
        },
      ],
      ERROR_CODES.VALIDATION_ERROR
    );
  }

  user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await user.save();

  const revokedSessions = await revokeAllUserSessions(user._id, 'password_changed');
  return { revokedSessions };
}

export async function requestPasswordReset({ email }) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail });

  if (!user || user.status === 'suspended') {
    return { delivered: false };
  }

  await PasswordResetToken.updateMany(
    { user: user._id, usedAt: null },
    { $set: { usedAt: new Date() } }
  );

  const rawToken = generateShareToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + env.PASSWORD_RESET_EXPIRES_MINUTES * 60 * 1000);

  await PasswordResetToken.create({
    user: user._id,
    tokenHash,
    expiresAt,
  });

  return sendPasswordResetEmail({ to: user.email, resetToken: rawToken });
}

export async function resetUserPassword({ token, newPassword }) {
  const tokenHash = hashToken(token);
  const now = new Date();

  const record = await PasswordResetToken.findOne({ tokenHash }).select('+tokenHash');
  if (!record || !record.isCurrentlyUsable(now)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Password reset token is invalid or has expired',
      [],
      ERROR_CODES.INVALID_TOKEN
    );
  }

  const claimed = await PasswordResetToken.findOneAndUpdate(
    { _id: record._id, usedAt: null, expiresAt: { $gt: now } },
    { $set: { usedAt: now } },
    { returnDocument: 'after' }
  );

  if (!claimed) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Password reset token has already been used',
      [],
      ERROR_CODES.INVALID_TOKEN
    );
  }

  const user = await User.findById(record.user).select('+passwordHash');
  if (!user) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'User not found', [], ERROR_CODES.NOT_FOUND);
  }

  user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await user.save();

  const revokedSessions = await revokeAllUserSessions(user._id, 'password_reset');
  return { revokedSessions };
}

export async function verifyUserEmail({ token }) {
  const tokenHash = hashToken(token);
  const now = new Date();

  const record = await EmailVerificationToken.findOne({ tokenHash }).select('+tokenHash');
  if (!record || !record.isCurrentlyUsable(now)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Email verification token is invalid or has expired',
      [],
      ERROR_CODES.INVALID_TOKEN
    );
  }

  const user = await User.findById(record.user);
  if (!user) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'User not found', [], ERROR_CODES.NOT_FOUND);
  }

  if (user.emailVerified) {
    await EmailVerificationToken.updateOne({ _id: record._id }, { $set: { usedAt: now } });
    return { user: user.toJSON(), alreadyVerified: true };
  }

  const claimed = await EmailVerificationToken.findOneAndUpdate(
    { _id: record._id, usedAt: null, expiresAt: { $gt: now } },
    { $set: { usedAt: now } },
    { returnDocument: 'after' }
  );

  if (!claimed) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Email verification token has already been used',
      [],
      ERROR_CODES.INVALID_TOKEN
    );
  }

  user.emailVerified = true;
  await user.save();

  return { user: user.toJSON(), alreadyVerified: false };
}

export async function resendUserVerification({ userId }) {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'User not found', [], ERROR_CODES.NOT_FOUND);
  }

  if (user.emailVerified) {
    return { alreadyVerified: true, delivered: false };
  }

  const delivery = await createAndSendVerificationToken(user);
  return { alreadyVerified: false, ...delivery };
}

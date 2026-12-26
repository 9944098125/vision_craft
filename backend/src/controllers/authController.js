import { HTTP_STATUS } from '../constants/httpStatus.js';
import { getEmailProviderStatus } from '../integrations/email/emailProvider.js';
import {
  changeUserPassword,
  loginUser,
  logoutAllSessions,
  logoutSession,
  refreshAuthSession,
  registerUser,
  requestPasswordReset,
  resendUserVerification,
  resetUserPassword,
  verifyUserEmail,
} from '../services/authService.js';
import {
  listActiveSessions,
  markOnboardingSeen,
  revokeOtherUserSessions,
  revokeUserSession,
  updateUserPreferences,
  updateUserProfile,
} from '../services/userSettingsService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { REFRESH_COOKIE_NAME, clearRefreshCookie, setRefreshCookie } from '../utils/cookies.js';

function requestMeta(req) {
  return {
    userAgent: req.headers['user-agent'] || '',
    ipAddress: req.ip || req.socket?.remoteAddress || '',
  };
}

export const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  const result = await registerUser({
    name,
    email,
    password,
    meta: requestMeta(req),
  });

  setRefreshCookie(res, result.refreshToken, result.refreshMaxAgeMs);

  return sendSuccess(res, {
    statusCode: HTTP_STATUS.CREATED,
    message: 'Account created successfully',
    data: {
      user: result.user,
      accessToken: result.accessToken,
      ...(result.emailVerification?.devToken
        ? { devVerificationToken: result.emailVerification.devToken }
        : {}),
    },
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password, rememberMe } = req.body;
  const result = await loginUser({
    email,
    password,
    rememberMe,
    meta: requestMeta(req),
  });

  setRefreshCookie(res, result.refreshToken, result.refreshMaxAgeMs);

  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Signed in successfully',
    data: {
      user: result.user,
      accessToken: result.accessToken,
    },
  });
});

export const refresh = asyncHandler(async (req, res) => {
  const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];

  try {
    const result = await refreshAuthSession({
      rawRefreshToken,
      meta: requestMeta(req),
    });

    setRefreshCookie(res, result.refreshToken, result.refreshMaxAgeMs);

    return sendSuccess(res, {
      statusCode: HTTP_STATUS.OK,
      message: 'Session refreshed successfully',
      data: {
        user: result.user,
        accessToken: result.accessToken,
      },
    });
  } catch (err) {
    clearRefreshCookie(res);
    throw err;
  }
});

export const logout = asyncHandler(async (req, res) => {
  const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
  await logoutSession({ rawRefreshToken });
  clearRefreshCookie(res);

  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Signed out successfully',
    data: {},
  });
});

export const logoutAll = asyncHandler(async (req, res) => {
  const result = await logoutAllSessions({ userId: req.user._id });
  clearRefreshCookie(res);

  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Signed out of all devices successfully',
    data: result,
  });
});

export const getMe = asyncHandler(async (req, res) => {
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Authenticated user loaded',
    data: {
      user: req.user.toJSON(),
    },
  });
});

export const patchProfile = asyncHandler(async (req, res) => {
  const user = await updateUserProfile({ userId: req.user._id, name: req.body.name });
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Profile updated successfully',
    data: { user },
  });
});

export const patchPreferences = asyncHandler(async (req, res) => {
  const result = await updateUserPreferences({ userId: req.user._id, preferences: req.body });
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Preferences saved successfully',
    data: {
      ...result,
      emailDeliveryConfigured: getEmailProviderStatus().configured,
    },
  });
});

export const getPreferences = asyncHandler(async (req, res) => {
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Preferences loaded',
    data: {
      preferences: req.user.toJSON().preferences,
      emailDeliveryConfigured: getEmailProviderStatus().configured,
    },
  });
});

export const getSessions = asyncHandler(async (req, res) => {
  const sessions = await listActiveSessions({
    userId: req.user._id,
    currentSessionId: req.auth.sessionId,
  });
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Active sessions loaded',
    data: { sessions },
  });
});

export const deleteSession = asyncHandler(async (req, res) => {
  const result = await revokeUserSession({
    userId: req.user._id,
    familyId: req.params.familyId,
    currentSessionId: req.auth.sessionId,
  });
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Session revoked',
    data: result,
  });
});

export const deleteOtherSessions = asyncHandler(async (req, res) => {
  const result = await revokeOtherUserSessions({
    userId: req.user._id,
    currentSessionId: req.auth.sessionId,
  });
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Other sessions revoked',
    data: result,
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const result = await changeUserPassword({
    userId: req.user._id,
    currentPassword,
    newPassword,
  });

  clearRefreshCookie(res);

  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Password updated successfully. Please sign in again.',
    data: result,
  });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const result = await requestPasswordReset({ email });

  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'If an account matches that email, password reset instructions have been prepared.',
    data: {
      delivered: result.delivered,
      ...(result.devToken ? { devResetToken: result.devToken } : {}),
    },
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const { token, newPassword } = req.body;
  const result = await resetUserPassword({ token, newPassword });

  clearRefreshCookie(res);

  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Password reset successfully. Please sign in with your new password.',
    data: result,
  });
});

export const patchOnboarding = asyncHandler(async (req, res) => {
  const user = await markOnboardingSeen({ userId: req.user._id, keys: req.body.keys });
  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'Onboarding progress updated',
    data: { user },
  });
});

export const verifyEmail = asyncHandler(async (req, res) => {
  const { token } = req.body;
  const result = await verifyUserEmail({ token });

  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: result.alreadyVerified
      ? 'Email address is already verified'
      : 'Email address verified successfully',
    data: result,
  });
});

export const resendVerification = asyncHandler(async (req, res) => {
  const result = await resendUserVerification({ userId: req.user._id });

  const message = result.alreadyVerified
    ? 'Email address is already verified'
    : result.delivered
      ? 'Verification email sent. Please check your inbox and spam folder.'
      : result.reason === 'smtp_timeout' || result.reason === 'email_timeout'
        ? 'Verification email timed out reaching the mail server. Please try again later.'
        : result.reason === 'not_configured'
          ? 'Email delivery is not configured on this server.'
          : 'Could not send verification email right now. Please try again later.';

  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message,
    data: {
      alreadyVerified: result.alreadyVerified,
      delivered: result.delivered,
      ...(result.reason ? { reason: result.reason } : {}),
      ...(result.devToken ? { devVerificationToken: result.devToken } : {}),
    },
  });
});

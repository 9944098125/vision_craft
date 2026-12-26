import { Router } from 'express';
import {
  changePassword,
  deleteOtherSessions,
  deleteSession,
  forgotPassword,
  getSessions,
  getMe,
  getPreferences,
  login,
  logout,
  logoutAll,
  patchPreferences,
  patchProfile,
  patchOnboarding,
  refresh,
  register,
  resendVerification,
  resetPassword,
  verifyEmail,
} from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';
import { csrfProtection } from '../middleware/csrfProtection.js';
import { createRateLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import {
  changePasswordBodySchema,
  forgotPasswordBodySchema,
  loginBodySchema,
  registerBodySchema,
  resetPasswordBodySchema,
  verifyEmailBodySchema,
} from '../validators/authSchemas.js';
import {
  sessionFamilyParamSchema,
  markOnboardingBodySchema,
  updatePreferencesBodySchema,
  updateProfileBodySchema,
} from '../validators/settingsSchemas.js';

export function createAuthRouter({ enableAuthRateLimit = true } = {}) {
  const router = Router();

  const loginLimiter = enableAuthRateLimit
    ? createRateLimiter({
        windowMs: 15 * 60 * 1000,
        max: 20,
        message: 'Too many login attempts. Please try again in a few minutes.',
      })
    : (_req, _res, next) => next();

  const resetLimiter = enableAuthRateLimit
    ? createRateLimiter({
        windowMs: 15 * 60 * 1000,
        max: 10,
        message: 'Too many password reset requests. Please try again later.',
      })
    : (_req, _res, next) => next();

  router.post('/register', csrfProtection, validate({ body: registerBodySchema }), register);
  router.post('/login', csrfProtection, loginLimiter, validate({ body: loginBodySchema }), login);
  router.post('/refresh', csrfProtection, refresh);
  router.post('/logout', csrfProtection, logout);
  router.post('/logout-all', csrfProtection, requireAuth, logoutAll);
  router.get('/me', requireAuth, getMe);
  router.get('/me/preferences', requireAuth, getPreferences);
  router.patch(
    '/me/profile',
    csrfProtection,
    requireAuth,
    validate({ body: updateProfileBodySchema }),
    patchProfile
  );
  router.patch(
    '/me/preferences',
    csrfProtection,
    requireAuth,
    validate({ body: updatePreferencesBodySchema }),
    patchPreferences
  );
  router.patch(
    '/me/onboarding',
    csrfProtection,
    requireAuth,
    validate({ body: markOnboardingBodySchema }),
    patchOnboarding
  );
  router.get('/sessions', requireAuth, getSessions);
  router.delete('/sessions/others', csrfProtection, requireAuth, deleteOtherSessions);
  router.delete(
    '/sessions/:familyId',
    csrfProtection,
    requireAuth,
    validate({ params: sessionFamilyParamSchema }),
    deleteSession
  );
  router.patch(
    '/change-password',
    csrfProtection,
    requireAuth,
    validate({ body: changePasswordBodySchema }),
    changePassword
  );
  router.post(
    '/forgot-password',
    resetLimiter,
    validate({ body: forgotPasswordBodySchema }),
    forgotPassword
  );
  router.post(
    '/reset-password',
    resetLimiter,
    validate({ body: resetPasswordBodySchema }),
    resetPassword
  );
  router.post('/verify-email', validate({ body: verifyEmailBodySchema }), verifyEmail);
  router.post('/resend-verification', requireAuth, resetLimiter, resendVerification);

  return router;
}

export default createAuthRouter();

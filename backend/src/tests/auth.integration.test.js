import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/env.js';
import { errorHandler } from '../middleware/errorHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import {
  EmailVerificationToken,
  PasswordResetToken,
  RefreshSession,
  User,
} from '../models/index.js';
import { generateShareToken, hashToken } from '../utils/crypto.js';

function findFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close((err) => (err ? reject(err) : resolve(port)));
    });
    server.on('error', reject);
  });
}

async function startIsolatedMongod() {
  const dbDir = fs.mkdtempSync(path.join(os.tmpdir(), 'visioncraft-auth-mongo-'));
  const port = await findFreePort();

  const proc = spawn(
    'mongod',
    ['--dbpath', dbDir, '--port', String(port), '--bind_ip', '127.0.0.1', '--quiet'],
    { stdio: 'ignore' }
  );

  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timed out starting isolated mongod')), 10000);
    const check = () => {
      const socket = net.connect(port, '127.0.0.1');
      socket.once('connect', () => {
        socket.destroy();
        clearTimeout(timer);
        resolve();
      });
      socket.once('error', () => {
        socket.destroy();
        setTimeout(check, 150);
      });
    };
    proc.once('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    check();
  });

  return {
    uri: `mongodb://127.0.0.1:${port}/visioncraft_auth_test`,
    async stop() {
      if (proc.exitCode === null && !proc.killed) {
        await new Promise((resolve) => {
          const forceTimer = setTimeout(() => {
            proc.kill('SIGKILL');
            resolve();
          }, 3000);
          proc.once('exit', () => {
            clearTimeout(forceTimer);
            resolve();
          });
          proc.kill('SIGTERM');
        });
      }
      fs.rmSync(dbDir, { recursive: true, force: true });
    },
  };
}

function extractRefreshCookie(res) {
  const setCookies = res.headers['set-cookie'] || [];
  const raw = setCookies.find((c) => c.startsWith('vc_refresh_token='));
  return raw || '';
}

function cookiePair(setCookieHeader) {
  return setCookieHeader.split(';')[0];
}

describe('Complete authentication & authorization integration', () => {
  let mongo;
  let app;

  before(async () => {
    mongo = await startIsolatedMongod();
    const result = await connectDatabase(mongo.uri);
    assert.equal(result.connected, true);

    await Promise.all([
      User.syncIndexes(),
      RefreshSession.syncIndexes(),
      PasswordResetToken.syncIndexes(),
      EmailVerificationToken.syncIndexes(),
    ]);

    app = createApp({ enableRateLimit: false });
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      RefreshSession.deleteMany({}),
      PasswordResetToken.deleteMany({}),
      EmailVerificationToken.deleteMany({}),
    ]);
  });

  after(async () => {
    await disconnectDatabase();
    await mongo?.stop();
  });

  it('registers a user, hashes password, sets HttpOnly cookie, blocks duplicates & mass assignment', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Maya Patel',
      email: 'MAYA@YOPMAIL.COM',
      password: 'Password123',
      confirmPassword: 'Password123',
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.user.email, 'maya@yopmail.com');
    assert.equal(res.body.data.user.role, 'user');
    assert.equal(res.body.data.user.lastLoginAt, null);
    assert.equal(res.body.data.user.passwordHash, undefined);
    assert.ok(res.body.data.accessToken);

    const cookie = extractRefreshCookie(res);
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=Lax/i);
    assert.match(cookie, /Path=\/api\/v1\/auth/i);

    const dbUser = await User.findOne({ email: 'maya@yopmail.com' }).select('+passwordHash');
    assert.notEqual(dbUser.passwordHash, 'Password123');
    assert.match(dbUser.passwordHash, /^\$2[aby]\$/);

    // Duplicate email rejected
    const dup = await request(app).post('/api/v1/auth/register').send({
      name: 'Maya Duplicate',
      email: 'maya@yopmail.com',
      password: 'Password123',
      confirmPassword: 'Password123',
    });
    assert.equal(dup.status, 409);

    // Weak password, mismatch, invalid email, and mass-assignment rejected
    const bad = await request(app).post('/api/v1/auth/register').send({
      name: 'Evil',
      email: 'not-email',
      password: 'weak',
      confirmPassword: 'other',
      role: 'admin',
      emailVerified: true,
    });
    assert.equal(bad.status, 422);
  });

  it('logs in cleanly, rejects invalid credentials generically, and blocks suspended users', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'Maya',
      email: 'maya@yopmail.com',
      password: 'Password123',
      confirmPassword: 'Password123',
    });

    const wrongPw = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'maya@yopmail.com', password: 'WrongPassword1' });
    const unknownEmail = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'nobody@yopmail.com', password: 'WrongPassword1' });
    assert.equal(wrongPw.status, 401);
    assert.equal(unknownEmail.status, 401);
    assert.equal(wrongPw.body.message, unknownEmail.body.message);

    const ok = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'maya@yopmail.com', password: 'Password123', rememberMe: true });
    assert.equal(ok.status, 200);
    assert.ok(ok.body.data.accessToken);
    assert.ok(ok.body.data.user.lastLoginAt);
    assert.ok(extractRefreshCookie(ok));

    const updated = await User.findOne({ email: 'maya@yopmail.com' });
    assert.ok(updated.lastLoginAt);
    assert.equal(updated.previousLoginAt, null);

    // Marking onboarding keys persists atomically and rejects invalid keys
    const obBad = await request(app)
      .patch('/api/v1/auth/me/onboarding')
      .set('Authorization', `Bearer ${ok.body.data.accessToken}`)
      .send({ keys: ['invalid-key'] });
    assert.equal(obBad.status, 422);

    const obOk = await request(app)
      .patch('/api/v1/auth/me/onboarding')
      .set('Authorization', `Bearer ${ok.body.data.accessToken}`)
      .send({ keys: ['dashboard-create', 'dashboard-discovery'] });
    assert.equal(obOk.status, 200);
    assert.deepEqual(obOk.body.data.user.seenOnboarding, [
      'dashboard-create',
      'dashboard-discovery',
    ]);

    // Second login populates previousLoginAt so onboarding never shows again
    const secondLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'maya@yopmail.com', password: 'Password123' });
    assert.equal(secondLogin.status, 200);
    assert.ok(secondLogin.body.data.user.previousLoginAt);

    // Suspend user
    updated.status = 'suspended';
    await updated.save();

    const suspendedLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'maya@yopmail.com', password: 'Password123' });
    assert.equal(suspendedLogin.status, 403);
    assert.equal(suspendedLogin.body.code, 'ACCOUNT_SUSPENDED');
  });

  it('rotates refresh tokens, detects replay attacks, and supports logout & logout-all', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Maya',
      email: 'maya@yopmail.com',
      password: 'Password123',
      confirmPassword: 'Password123',
    });
    const cookie1 = cookiePair(extractRefreshCookie(reg));

    // Rotate 1 -> 2
    const ref1 = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie1);
    assert.equal(ref1.status, 200);
    assert.ok(ref1.body.data.accessToken);
    const cookie2 = cookiePair(extractRefreshCookie(ref1));
    assert.notEqual(cookie1, cookie2);

    // Replay old cookie1 -> MUST fail AND revoke cookie2 family!
    const replay = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie1);
    assert.equal(replay.status, 401);

    const afterReplay = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie2);
    assert.equal(afterReplay.status, 401);

    // Login again -> test normal logout + repeated logout
    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'maya@yopmail.com', password: 'Password123' });
    const cLogin = cookiePair(extractRefreshCookie(login));

    const logout1 = await request(app).post('/api/v1/auth/logout').set('Cookie', cLogin);
    const logout2 = await request(app).post('/api/v1/auth/logout').set('Cookie', cLogin);
    assert.equal(logout1.status, 200);
    assert.equal(logout2.status, 200);

    const refreshAfterLogout = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cLogin);
    assert.equal(refreshAfterLogout.status, 401);

    // Login on two devices -> logout-all revokes both
    const devA = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'maya@yopmail.com', password: 'Password123' });
    const devB = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'maya@yopmail.com', password: 'Password123' });
    const logoutAll = await request(app)
      .post('/api/v1/auth/logout-all')
      .set('Authorization', `Bearer ${devA.body.data.accessToken}`);
    assert.equal(logoutAll.status, 200);

    const refA = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookiePair(extractRefreshCookie(devA)));
    const refB = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookiePair(extractRefreshCookie(devB)));
    assert.equal(refA.status, 401);
    assert.equal(refB.status, 401);
  });

  it('validates access tokens (missing, invalid signature, expired) and role protection', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Regular User',
      email: 'regular@yopmail.com',
      password: 'Password123',
      confirmPassword: 'Password123',
    });
    const access = reg.body.data.accessToken;
    const userId = reg.body.data.user._id;

    // Missing
    assert.equal((await request(app).get('/api/v1/auth/me')).status, 401);

    // Invalid signature
    const badSig = jwt.sign({ sub: userId, role: 'user', type: 'access' }, 'wrong-secret');
    assert.equal(
      (await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${badSig}`)).status,
      401
    );

    const untracked = jwt.sign(
      { sub: userId, role: 'user', type: 'access' },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '15m' }
    );
    assert.equal(
      (await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${untracked}`))
        .status,
      401
    );

    // Expired
    const expired = jwt.sign({ sub: userId, role: 'user', type: 'access' }, env.JWT_ACCESS_SECRET, {
      expiresIn: '-1s',
    });
    const expRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${expired}`);
    assert.equal(expRes.status, 401);
    assert.equal(expRes.body.code, 'TOKEN_EXPIRED');

    // Valid /me
    const me = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${access}`);
    assert.equal(me.status, 200);
    assert.equal(me.body.data.user.email, 'regular@yopmail.com');
    assert.equal(me.body.data.user.passwordHash, undefined);

    // CSRF rejection for untrusted Origin on cookie endpoint
    const csrfBlocked = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Origin', 'https://malicious.yopmail.com');
    assert.equal(csrfBlocked.status, 403);
    assert.equal(csrfBlocked.body.code, 'CORS_ERROR');

    // RBAC & suspended account enforcement on protected routes
    const rbacApp = express();
    rbacApp.get('/admin', requireAuth, requireRole('admin'), (req, res) => {
      res.json({ success: true, id: String(req.user._id) });
    });
    rbacApp.use(errorHandler);

    assert.equal(
      (await request(rbacApp).get('/admin').set('Authorization', `Bearer ${access}`)).status,
      403
    );

    await User.updateOne({ _id: userId }, { $set: { role: 'admin' } });
    assert.equal(
      (await request(rbacApp).get('/admin').set('Authorization', `Bearer ${access}`)).status,
      200
    );

    await User.updateOne({ _id: userId }, { $set: { status: 'suspended' } });
    assert.equal(
      (await request(rbacApp).get('/admin').set('Authorization', `Bearer ${access}`)).status,
      403
    );
  });

  it('handles change-password, forgot-password, reset-password, and session revocation', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Maya',
      email: 'maya@yopmail.com',
      password: 'OldPassword1',
      confirmPassword: 'OldPassword1',
    });
    const access = reg.body.data.accessToken;
    const cookie = cookiePair(extractRefreshCookie(reg));

    // Wrong current password
    const wrongCur = await request(app)
      .patch('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${access}`)
      .send({
        currentPassword: 'NotMyPassword1',
        newPassword: 'NewPassword2',
        confirmPassword: 'NewPassword2',
      });
    assert.equal(wrongCur.status, 401);

    // Reuse same password rejected
    const reuse = await request(app)
      .patch('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${access}`)
      .send({
        currentPassword: 'OldPassword1',
        newPassword: 'OldPassword1',
        confirmPassword: 'OldPassword1',
      });
    assert.equal(reuse.status, 422);

    // Change password succeeds and revokes refresh session
    const changed = await request(app)
      .patch('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${access}`)
      .send({
        currentPassword: 'OldPassword1',
        newPassword: 'NewPassword2',
        confirmPassword: 'NewPassword2',
      });
    assert.equal(changed.status, 200);
    assert.equal(
      (await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie)).status,
      401
    );

    // Forgot password returns identical generic message for unknown vs known email
    const fUnknown = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'missing@yopmail.com' });
    const fKnown = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'maya@yopmail.com' });
    assert.equal(fUnknown.status, 200);
    assert.equal(fKnown.status, 200);
    assert.equal(fUnknown.body.message, fKnown.body.message);

    // Directly test reset token hash persistence, invalid, expired, valid reset & reuse rejection
    const user = await User.findOne({ email: 'maya@yopmail.com' });
    const expiredRaw = generateShareToken(32);
    await PasswordResetToken.create({
      user: user._id,
      tokenHash: hashToken(expiredRaw),
      expiresAt: new Date(Date.now() - 60_000),
    });

    assert.equal(
      (
        await request(app).post('/api/v1/auth/reset-password').send({
          token: expiredRaw,
          newPassword: 'ResetPassword3',
          confirmPassword: 'ResetPassword3',
        })
      ).status,
      400
    );

    const validRaw = generateShareToken(32);
    await PasswordResetToken.create({
      user: user._id,
      tokenHash: hashToken(validRaw),
      expiresAt: new Date(Date.now() + 600_000),
    });

    const resetOk = await request(app).post('/api/v1/auth/reset-password').send({
      token: validRaw,
      newPassword: 'ResetPassword3',
      confirmPassword: 'ResetPassword3',
    });
    assert.equal(resetOk.status, 200);

    // Reusing the same reset token must fail
    const resetReuse = await request(app).post('/api/v1/auth/reset-password').send({
      token: validRaw,
      newPassword: 'ResetPassword4',
      confirmPassword: 'ResetPassword4',
    });
    assert.equal(resetReuse.status, 400);

    // Can login with new password, cannot with old
    assert.equal(
      (
        await request(app)
          .post('/api/v1/auth/login')
          .send({ email: 'maya@yopmail.com', password: 'NewPassword2' })
      ).status,
      401
    );
    assert.equal(
      (
        await request(app)
          .post('/api/v1/auth/login')
          .send({ email: 'maya@yopmail.com', password: 'ResetPassword3' })
      ).status,
      200
    );
  });

  it('handles email verification (valid, expired, reuse, already verified, resend)', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Maya',
      email: 'verify@yopmail.com',
      password: 'Password123',
      confirmPassword: 'Password123',
    });
    const access = reg.body.data.accessToken;
    const user = await User.findOne({ email: 'verify@yopmail.com' });

    // Resend while unverified reports honest delivery status (never sent in test mode)
    const resendUnverified = await request(app)
      .post('/api/v1/auth/resend-verification')
      .set('Authorization', `Bearer ${access}`);
    assert.equal(resendUnverified.status, 200);
    assert.equal(resendUnverified.body.data.alreadyVerified, false);
    assert.equal(resendUnverified.body.data.delivered, false);
    assert.equal(resendUnverified.body.data.reason, 'not_configured');
    assert.match(resendUnverified.body.message, /not configured/i);

    const expiredRaw = generateShareToken(32);
    await EmailVerificationToken.create({
      user: user._id,
      tokenHash: hashToken(expiredRaw),
      expiresAt: new Date(Date.now() - 60_000),
    });
    assert.equal(
      (await request(app).post('/api/v1/auth/verify-email').send({ token: expiredRaw })).status,
      400
    );

    const validRaw = generateShareToken(32);
    await EmailVerificationToken.create({
      user: user._id,
      tokenHash: hashToken(validRaw),
      expiresAt: new Date(Date.now() + 600_000),
    });

    const verified = await request(app).post('/api/v1/auth/verify-email').send({ token: validRaw });
    assert.equal(verified.status, 200);
    assert.equal(verified.body.data.user.emailVerified, true);

    // Reuse fails
    const reused = await request(app).post('/api/v1/auth/verify-email').send({ token: validRaw });
    assert.equal(reused.status, 400);

    // Resend reports alreadyVerified
    const resend = await request(app)
      .post('/api/v1/auth/resend-verification')
      .set('Authorization', `Bearer ${access}`);
    assert.equal(resend.status, 200);
    assert.equal(resend.body.data.alreadyVerified, true);
  });

  it('updates owned profile preferences and revokes device sessions immediately', async () => {
    const registration = await request(app).post('/api/v1/auth/register').send({
      name: 'Settings Member',
      email: 'settings@yopmail.com',
      password: 'Password123',
      confirmPassword: 'Password123',
    });
    const firstAccess = registration.body.data.accessToken;

    const unauthenticatedPreferences = await request(app).get('/api/v1/auth/me/preferences');
    assert.equal(unauthenticatedPreferences.status, 401);
    const loadedPreferences = await request(app)
      .get('/api/v1/auth/me/preferences')
      .set('Authorization', `Bearer ${firstAccess}`);
    assert.equal(loadedPreferences.status, 200);
    assert.equal(loadedPreferences.body.data.preferences.theme, 'light');
    assert.equal(typeof loadedPreferences.body.data.emailDeliveryConfigured, 'boolean');

    const profile = await request(app)
      .patch('/api/v1/auth/me/profile')
      .set('Authorization', `Bearer ${firstAccess}`)
      .send({ name: 'Settings Updated' });
    assert.equal(profile.status, 200);
    assert.equal(profile.body.data.user.name, 'Settings Updated');
    assert.equal(profile.body.data.user.passwordHash, undefined);
    assert.equal(
      (
        await request(app)
          .patch('/api/v1/auth/me/profile')
          .set('Authorization', `Bearer ${firstAccess}`)
          .send({ name: 'Admin', role: 'admin' })
      ).status,
      422
    );

    const preferences = await request(app)
      .patch('/api/v1/auth/me/preferences')
      .set('Authorization', `Bearer ${firstAccess}`)
      .send({
        theme: 'dark',
        timezone: 'America/Los_Angeles',
        dateFormat: 'ymd',
        notifications: { productUpdatesEmail: true },
      });
    assert.equal(preferences.status, 200);
    assert.equal(preferences.body.data.preferences.theme, 'dark');
    assert.equal(preferences.body.data.preferences.timezone, 'America/Los_Angeles');
    assert.equal(preferences.body.data.preferences.notifications.productUpdatesEmail, true);
    assert.equal(
      (
        await request(app)
          .patch('/api/v1/auth/me/preferences')
          .set('Authorization', `Bearer ${firstAccess}`)
          .send({ timezone: 'Mars/Olympus' })
      ).status,
      422
    );

    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'settings@yopmail.com', password: 'Password123' });
    const currentAccess = login.body.data.accessToken;
    const listed = await request(app)
      .get('/api/v1/auth/sessions')
      .set('Authorization', `Bearer ${currentAccess}`);
    assert.equal(listed.status, 200);
    assert.equal(listed.body.data.sessions.length, 2);
    const oldSession = listed.body.data.sessions.find((session) => !session.current);
    assert.ok(oldSession);

    const revoked = await request(app)
      .delete(`/api/v1/auth/sessions/${oldSession.id}`)
      .set('Authorization', `Bearer ${currentAccess}`);
    assert.equal(revoked.status, 200);
    const oldAccess = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${firstAccess}`);
    assert.equal(oldAccess.status, 401);
  });

  it('enforces rate limiting on login when enabled', async () => {
    const limitedApp = createApp({ enableRateLimit: true, rateLimit: { max: 5, windowMs: 60000 } });
    let lastStatus = 200;
    for (let i = 0; i < 6; i++) {
      const res = await request(limitedApp)
        .post('/api/v1/auth/login')
        .send({ email: 'nobody@yopmail.com', password: 'Password123' });
      lastStatus = res.status;
    }
    assert.equal(lastStatus, 429);
  });
});

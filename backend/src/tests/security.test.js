import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';
import { createApp } from '../app.js';
import { sanitizeLogMeta } from '../config/logger.js';
import { sanitizeNoSql } from '../middleware/sanitizeNoSql.js';
import { errorHandler } from '../middleware/errorHandler.js';
import { createRateLimiter } from '../middleware/rateLimiter.js';
import { createBoardBodySchema } from '../validators/index.js';
import { generateShareToken, hashToken } from '../utils/crypto.js';
import { User } from '../models/index.js';

describe('Security foundations', () => {
  it('blocks disallowed CORS origins while allowing configured origins', async () => {
    const app = createApp({
      clientOrigins: ['https://allowed.visioncraft.app'],
      enableRateLimit: false,
    });

    const allowed = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'https://allowed.visioncraft.app');
    assert.equal(allowed.status, 200);
    assert.equal(allowed.headers['access-control-allow-origin'], 'https://allowed.visioncraft.app');

    const blocked = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'https://evil.example.com');
    assert.equal(blocked.status, 403);
    assert.equal(blocked.body.code, 'CORS_ERROR');
  });

  it('strips NoSQL operator keys from body and query objects', async () => {
    const testApp = express();
    testApp.use(express.json());
    testApp.use(sanitizeNoSql);
    testApp.post('/echo', (req, res) => {
      res.json({ body: req.body, query: req.query });
    });

    const res = await request(testApp)
      .post('/echo?email%5B%24ne%5D=admin&safe=1')
      .send({ email: { $gt: '' }, 'profile.role': 'admin', title: 'Valid' });

    assert.equal(res.status, 200);
    assert.deepEqual(res.body.body, { email: {}, title: 'Valid' });
    assert.equal(res.body.query.safe, '1');
    assert.equal(Object.keys(res.body.query.email || {}).length, 0);
  });

  it('rejects mass-assignment fields like owner/role in strict Zod board schema', () => {
    const result = createBoardBodySchema.safeParse({
      title: 'My Board',
      owner: '507f1f77bcf86cd799439011',
      role: 'admin',
    });
    assert.equal(result.success, false);
  });

  it('never leaks stack traces or raw secrets in error responses', async () => {
    const testApp = express();
    testApp.get('/boom', () => {
      throw new Error('Sensitive internal failure');
    });
    testApp.use(errorHandler);

    const res = await request(testApp).get('/boom');
    assert.equal(res.status, 500);
    assert.equal(res.body.stack, undefined);
    assert.equal(res.body.success, false);
    assert.ok(res.body.code);
  });

  it('redacts passwords, tokens, API keys, and MongoDB URIs in log metadata', () => {
    const sanitized = sanitizeLogMeta({
      email: 'maya@example.com',
      password: 'plain-password',
      passwordHash: '$2a$10$abc',
      tokenHash: 'abcd',
      authorization: 'Bearer secret.jwt',
      nested: {
        OPEN_ROUTER_API_KEY: 'sk-or-v1-secretvalue',
        uri: 'mongodb+srv://user:pass@cluster.mongodb.net/db',
      },
    });

    assert.equal(sanitized.email, 'maya@example.com');
    assert.equal(sanitized.password, '[REDACTED]');
    assert.equal(sanitized.passwordHash, '[REDACTED]');
    assert.equal(sanitized.tokenHash, '[REDACTED]');
    assert.equal(sanitized.authorization, '[REDACTED]');
    assert.equal(sanitized.nested.OPEN_ROUTER_API_KEY, '[REDACTED]');
    assert.equal(sanitized.nested.uri, '[REDACTED]');
  });

  it('bounds rate-limit identities and rejects new identities when capacity is full', async () => {
    const testApp = express();
    testApp.use(
      '/limited',
      createRateLimiter({
        max: 2,
        windowMs: 60_000,
        maxTrackedKeys: 1,
        keyGenerator: (req) => req.path.split('/').pop(),
      })
    );
    testApp.get('/limited/:identity', (_req, res) => res.sendStatus(204));

    const firstIdentity = await request(testApp).get('/limited/device-a');
    const secondIdentity = await request(testApp).get('/limited/device-b');
    assert.equal(firstIdentity.status, 204);
    assert.equal(secondIdentity.status, 429);
  });

  it('reclaims expired rate-limit identities when the bounded table fills', async () => {
    const testApp = express();
    testApp.use(
      '/limited',
      createRateLimiter({
        max: 2,
        windowMs: 1,
        maxTrackedKeys: 1,
        keyGenerator: (req) => req.path.split('/').pop(),
      })
    );
    testApp.get('/limited/:identity', (_req, res) => res.sendStatus(204));

    assert.equal((await request(testApp).get('/limited/device-a')).status, 204);
    await new Promise((resolve) => setTimeout(resolve, 10));
    assert.equal((await request(testApp).get('/limited/device-b')).status, 204);
  });

  it('never exposes passwordHash in User JSON and hashes share tokens cleanly', () => {
    const user = new User({
      name: 'Maya',
      email: 'maya@example.com',
      passwordHash: 'never-show-this',
    });
    assert.equal('passwordHash' in user.toJSON(), false);

    const rawToken = generateShareToken();
    const digest = hashToken(rawToken);
    assert.notEqual(digest, rawToken);
    assert.match(digest, /^[a-f0-9]{64}$/);
  });
});

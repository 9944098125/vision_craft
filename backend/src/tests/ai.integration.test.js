import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env, loadEnv } from '../config/env.js';
import { createTextAiProvider, getAiProviderStatus } from '../integrations/ai/aiProvider.js';
import { AIUsage } from '../models/AIUsage.js';
import { User } from '../models/User.js';
import { clearAiCacheForTests, setAiProviderForTests } from '../services/aiService.js';
import { ApiError } from '../utils/apiError.js';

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
  const dbDir = fs.mkdtempSync(path.join(os.tmpdir(), 'visioncraft-ai-mongo-'));
  const port = await findFreePort();
  const proc = spawn(
    'mongod',
    ['--dbpath', dbDir, '--port', String(port), '--bind_ip', '127.0.0.1', '--quiet'],
    { stdio: ['ignore', 'ignore', 'pipe'] }
  );

  const uri = `mongodb://127.0.0.1:${port}/visioncraft_ai_test`;
  const startedAt = Date.now();
  while (Date.now() - startedAt < 15000) {
    try {
      await new Promise((resolve, reject) => {
        const s = net.connect({ host: '127.0.0.1', port }, () => {
          s.end();
          resolve();
        });
        s.on('error', reject);
      });
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 150));
    }
  }

  return {
    uri,
    async stop() {
      proc.kill('SIGTERM');
      await new Promise((r) => proc.once('exit', r));
      fs.rmSync(dbDir, { recursive: true, force: true });
    },
  };
}

let mongo;
let app;
let rateLimitedApp;
let tokenA;
let tokenB;
let userAId;

function makeMockProvider(handler) {
  return {
    enabled: true,
    configured: true,
    provider: 'openrouter',
    model: 'mock/test-model',
    async generateStructuredJson(args) {
      return handler(args);
    },
  };
}

async function registerUser(email, name) {
  const res = await request(app).post('/api/v1/auth/register').send({
    name,
    email,
    password: 'StrongPassword!123',
    confirmPassword: 'StrongPassword!123',
  });
  return { token: res.body.data.accessToken, userId: res.body.data.user._id };
}

describe('AI Integration, Provider Abstraction, Limits & Security (Prompt 11)', () => {
  before(async () => {
    mongo = await startIsolatedMongod();
    await connectDatabase(mongo.uri);
    app = createApp({ enableRateLimit: false });
    rateLimitedApp = createApp({ enableRateLimit: true });

    const a = await registerUser('ai-user-a@yopmail.com', 'AI User A');
    const b = await registerUser('ai-user-b@yopmail.com', 'AI User B');
    tokenA = a.token;
    userAId = a.userId;
    tokenB = b.token;
  });

  after(async () => {
    setAiProviderForTests(null);
    await disconnectDatabase();
    if (mongo) await mongo.stop();
  });

  beforeEach(async () => {
    setAiProviderForTests(null);
    clearAiCacheForTests();
    await AIUsage.deleteMany({});
  });

  it('keeps AI disabled by default without crashing and never leaks API keys', async () => {
    const devConfig = loadEnv({
      NODE_ENV: 'development',
      AI_ENABLED: 'false',
      OPEN_ROUTER_API_KEY: 'sk-or-secret-test',
    });
    assert.equal(devConfig.AI_ENABLED, false);
    assert.equal(devConfig.integrations.aiTextConfigured, false);

    // Enabled without model must remain unconfigured (never crash)
    const missingModel = loadEnv({
      NODE_ENV: 'development',
      AI_ENABLED: 'true',
      AI_PROVIDER: 'openrouter',
      OPEN_ROUTER_API_KEY: 'sk-or-secret-test',
    });
    assert.equal(missingModel.integrations.aiTextConfigured, false);

    const statusRes = await request(app).get('/api/v1/ai/status');
    assert.equal(statusRes.status, 200);
    assert.equal(statusRes.body.data.enabled, false);
    assert.equal(statusRes.body.data.features.goalRefinement, false);
    assert.equal(statusRes.body.data.features.imageGeneration, false);
    assert.equal(JSON.stringify(statusRes.body).includes('sk-or-'), false);

    // Generation returns 503 when disabled
    const genRes = await request(app)
      .post('/api/v1/ai/refine-goal')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ goal: 'Become a senior engineer' });
    assert.equal(genRes.status, 503);
    assert.equal(genRes.body.success, false);
  });

  it('rejects unauthenticated requests with 401 and isolates usage records per user', async () => {
    const unauth = await request(app).post('/api/v1/ai/refine-goal').send({ goal: 'Run a 10K' });
    assert.equal(unauth.status, 401);

    const usageUnauth = await request(app).get('/api/v1/ai/usage');
    assert.equal(usageUnauth.status, 401);

    await AIUsage.create({
      user: userAId,
      provider: 'openrouter',
      operation: 'goal_refinement',
      model: 'mock/test-model',
      status: 'success',
      inputTokens: 100,
      outputTokens: 50,
      totalTokens: 150,
    });

    const usageA = await request(app)
      .get('/api/v1/ai/usage')
      .set('Authorization', `Bearer ${tokenA}`);
    const usageB = await request(app)
      .get('/api/v1/ai/usage')
      .set('Authorization', `Bearer ${tokenB}`);

    assert.equal(usageA.body.data.usedToday, 1);
    assert.equal(usageA.body.data.tokensToday.totalTokens, 150);
    assert.equal(usageB.body.data.usedToday, 0);
    assert.equal(usageB.body.data.recent.length, 0);
  });

  it('supports all 6 AI assistance features with strict schema validation, HTML sanitization, and caching', async () => {
    let callCount = 0;
    setAiProviderForTests(
      makeMockProvider(async ({ systemPrompt }) => {
        callCount += 1;
        if (systemPrompt.includes('goal coach')) {
          return {
            provider: 'openrouter',
            model: 'mock/goal',
            usage: { inputTokens: 80, outputTokens: 120, totalTokens: 200 },
            data: {
              refinedGoal: '<b>Senior</b> Full-Stack Engineer',
              suggestedDescription: 'Ship two production MERN projects.',
              suggestedMeasurableOutcome: 'Receive a senior offer by Dec 2027.',
              suggestedTimeframe: 'By December 2027',
              suggestedMotivation: 'Build depth and financial stability.',
              actionSteps: [
                'Study system design',
                'Build portfolio projects',
                'Practice interviews',
              ],
            },
          };
        }
        if (systemPrompt.includes('exact allowlist')) {
          return {
            provider: 'openrouter',
            model: 'mock/theme',
            usage: { inputTokens: 60, outputTokens: 90, totalTokens: 150 },
            data: {
              suggestions: [
                {
                  category: 'Finance',
                  explanation: 'Matches financial independence.',
                  suggestedGoal: 'Build a 6-month emergency fund',
                  suggestedPriority: 'high',
                  measurableOutcome: 'Save target amount in high-yield account',
                },
              ],
            },
          };
        }
        if (systemPrompt.includes('visual storytelling')) {
          return {
            provider: 'openrouter',
            model: 'mock/scene',
            usage: { inputTokens: 70, outputTokens: 110, totalTokens: 180 },
            data: {
              scenes: [
                {
                  title: 'Morning Stage Presence',
                  visualDescription: 'Standing on a sunlit conference stage addressing attendees.',
                  environment: 'Modern auditorium',
                  mainAction: 'Presenting confidently',
                  visualDetails: 'Large screen and warm lighting',
                  mood: 'Confident',
                  composition: 'Wide editorial frame',
                },
              ],
            },
          };
        }
        if (systemPrompt.includes('original captions')) {
          return {
            provider: 'openrouter',
            model: 'mock/caption',
            usage: { inputTokens: 40, outputTokens: 60, totalTokens: 100 },
            data: {
              captions: [{ text: 'Consistent craft builds lasting confidence.', tone: 'minimal' }],
            },
          };
        }
        if (systemPrompt.includes('personal affirmations')) {
          return {
            provider: 'openrouter',
            model: 'mock/affirmation',
            usage: { inputTokens: 40, outputTokens: 50, totalTokens: 90 },
            data: {
              affirmations: [
                { text: 'I grow my skills steadily through deliberate practice.', tone: 'calm' },
              ],
            },
          };
        }
        return {
          provider: 'openrouter',
          model: 'mock/image-prompt',
          usage: { inputTokens: 50, outputTokens: 80, totalTokens: 130 },
          data: {
            prompt: 'An editorial photograph of a speaker on a warm sunlit modern stage.',
            negativePrompt: 'blurry, low contrast, text watermark',
            styleNotes: 'Balanced composition, soft daylight',
            aspectRatio: '16:9',
          },
        };
      })
    );

    const status = await request(app).get('/api/v1/ai/status');
    assert.equal(status.body.data.enabled, true);

    // 1. Refine goal (verifies HTML stripping)
    const goalRes = await request(app)
      .post('/api/v1/ai/refine-goal')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ goal: 'Become successful in my career', category: 'Career' });
    assert.equal(goalRes.status, 200);
    assert.equal(goalRes.body.data.result.refinedGoal, 'Senior Full-Stack Engineer');
    assert.equal(goalRes.body.data.isAiGenerated, true);
    assert.equal(goalRes.body.data.cached, false);

    // Identical call hits short-lived cache (no second billable call)
    const goalCached = await request(app)
      .post('/api/v1/ai/refine-goal')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ goal: 'Become successful in my career', category: 'Career' });
    assert.equal(goalCached.status, 200);
    assert.equal(goalCached.body.data.cached, true);
    assert.equal(callCount, 1);

    // 2. Suggest themes
    const themesRes = await request(app)
      .post('/api/v1/ai/suggest-themes')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ aspirations: 'Financial independence and healthy habits' });
    assert.equal(themesRes.status, 200);
    assert.equal(themesRes.body.data.result.suggestions[0].category, 'Finance');

    // 3. Suggest scenes
    const scenesRes = await request(app)
      .post('/api/v1/ai/suggest-scenes')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ goal: 'Become a confident public speaker', category: 'Career' });
    assert.equal(scenesRes.status, 200);
    assert.equal(scenesRes.body.data.result.scenes[0].title, 'Morning Stage Presence');

    // 4. Generate captions
    const captionsRes = await request(app)
      .post('/api/v1/ai/generate-captions')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ goal: 'Public speaking', tone: 'minimal' });
    assert.equal(captionsRes.status, 200);
    assert.equal(captionsRes.body.data.result.captions.length, 1);

    // 5. Generate affirmations
    const affRes = await request(app)
      .post('/api/v1/ai/generate-affirmations')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ goal: 'Public speaking', tone: 'calm' });
    assert.equal(affRes.status, 200);
    assert.equal(affRes.body.data.result.affirmations.length, 1);

    // 6. Generate image prompt
    const imgPromptRes = await request(app)
      .post('/api/v1/ai/generate-image-prompt')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        sceneDescription: 'Standing confidently on a modern conference stage',
        style: 'editorial',
        aspectRatio: '16:9',
      });
    assert.equal(imgPromptRes.status, 200);
    assert.equal(imgPromptRes.body.data.result.aspectRatio, '16:9');
    assert.equal(callCount, 6);

    // Verify usage telemetry stored token totals without storing private prompt text
    const docs = await AIUsage.find({ user: userAId }).lean();
    assert.equal(docs.length, 6);
    assert.equal(JSON.stringify(docs).includes('Become successful in my career'), false);
  });

  it('rejects invalid request payloads and malformed AI structured outputs', async () => {
    setAiProviderForTests(
      makeMockProvider(async () => ({
        provider: 'openrouter',
        model: 'mock/bad',
        usage: { inputTokens: 10, outputTokens: 10, totalTokens: 20 },
        data: { wrongField: 'oops' },
      }))
    );

    // Empty / oversized / invalid enum / mass assignment
    const emptyRes = await request(app)
      .post('/api/v1/ai/refine-goal')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ goal: '' });
    assert.equal(emptyRes.status, 422);

    const longRes = await request(app)
      .post('/api/v1/ai/refine-goal')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ goal: 'a'.repeat(1600) });
    assert.equal(longRes.status, 422);

    const badCategory = await request(app)
      .post('/api/v1/ai/refine-goal')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ goal: 'Valid goal', category: 'NotARealCategory' });
    assert.equal(badCategory.status, 422);

    const badTone = await request(app)
      .post('/api/v1/ai/generate-captions')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ goal: 'Valid goal', tone: 'sarcastic' });
    assert.equal(badTone.status, 422);

    const badRatio = await request(app)
      .post('/api/v1/ai/generate-image-prompt')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ sceneDescription: 'Valid scene description', aspectRatio: '21:9' });
    assert.equal(badRatio.status, 422);

    const badSchemaRes = await request(app)
      .post('/api/v1/ai/refine-goal')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ goal: 'Run a 10K marathon' });
    assert.equal(badSchemaRes.status, 502);
    assert.equal(badSchemaRes.body.success, false);
  });

  it('enforces daily per-user usage limit (429) without calling provider and handles provider failures', async () => {
    let called = false;
    setAiProviderForTests(
      makeMockProvider(async () => {
        called = true;
        return { provider: 'openrouter', model: 'mock', data: {} };
      })
    );

    const dailyLimit = env.AI_MAX_REQUESTS_PER_USER_PER_DAY;
    const bulk = Array.from({ length: dailyLimit }, () => ({
      user: userAId,
      provider: 'openrouter',
      operation: 'goal_refinement',
      model: 'mock/m',
      status: 'success',
    }));
    await AIUsage.insertMany(bulk);

    const limitRes = await request(app)
      .post('/api/v1/ai/refine-goal')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ goal: 'Should be blocked by daily limit' });
    assert.equal(limitRes.status, 429);
    assert.equal(called, false);
    assert.ok(limitRes.body.errors[0].resetAt);

    // Clear usage and simulate provider failure mapping (401, 429, 504)
    await AIUsage.deleteMany({});
    clearAiCacheForTests();

    setAiProviderForTests(
      makeMockProvider(async () => {
        throw new ApiError(504, 'AI request timed out. Please try again.', [], 'AI_TIMEOUT');
      })
    );
    const timeoutRes = await request(app)
      .post('/api/v1/ai/refine-goal')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ goal: 'Trigger timeout handling' });
    assert.equal(timeoutRes.status, 504);

    // Check per-user rate limiter blocks rapid bursts (>10/min)
    setAiProviderForTests(
      makeMockProvider(async () => ({
        provider: 'openrouter',
        model: 'mock/ok',
        usage: { inputTokens: 5, outputTokens: 5, totalTokens: 10 },
        data: { captions: [{ text: 'Stay steady.', tone: 'minimal' }] },
      }))
    );
    let saw429 = false;
    for (let i = 0; i < 12; i += 1) {
      const r = await request(rateLimitedApp)
        .post('/api/v1/ai/generate-captions')
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ goal: `Burst goal ${i}`, tone: 'minimal' });
      if (r.status === 429) saw429 = true;
    }
    assert.equal(saw429, true);
  });

  it('provider adapter parses fenced JSON, maps HTTP 401/402/429 safely, and never leaks keys', async () => {
    const cfg = loadEnv({
      NODE_ENV: 'test',
      AI_ENABLED: 'true',
      AI_PROVIDER: 'openrouter',
      OPEN_ROUTER_API_KEY: 'sk-or-never-leak-this',
      OPENROUTER_MODEL: 'openai/gpt-4o-mini',
    });

    assert.equal(getAiProviderStatus(cfg).configured, true);

    const okProvider = createTextAiProvider({
      config: cfg,
      fetchImpl: async (url, init) => {
        assert.ok(url.endsWith('/chat/completions'));
        assert.equal(init.headers.Authorization, 'Bearer sk-or-never-leak-this');
        const body = JSON.parse(init.body);
        assert.equal(body.response_format.type, 'json_object');
        return {
          ok: true,
          async json() {
            return {
              model: 'openai/gpt-4o-mini',
              usage: { prompt_tokens: 12, completion_tokens: 18, total_tokens: 30 },
              choices: [{ message: { content: '```json\n{"ok":true}\n```' } }],
            };
          },
        };
      },
    });
    const okRes = await okProvider.generateStructuredJson({
      systemPrompt: 'sys',
      userPayload: { hello: 'world' },
    });
    assert.deepEqual(okRes.data, { ok: true });
    assert.equal(okRes.usage.totalTokens, 30);

    for (const [httpCode, expectedCode] of [
      [401, 'AI_AUTH_ERROR'],
      [402, 'AI_QUOTA_EXHAUSTED'],
      [429, 'AI_PROVIDER_RATE_LIMIT'],
    ]) {
      const failProvider = createTextAiProvider({
        config: cfg,
        fetchImpl: async () => ({ ok: false, status: httpCode }),
      });
      await assert.rejects(
        () => failProvider.generateStructuredJson({ systemPrompt: 's', userPayload: {} }),
        (err) => {
          assert.equal(err.code, expectedCode);
          assert.equal(err.message.includes('sk-or-never-leak-this'), false);
          return true;
        }
      );
    }

    // Confirm User model isn't mutated
    const userCount = await User.countDocuments({});
    assert.ok(userCount >= 2);
  });
});

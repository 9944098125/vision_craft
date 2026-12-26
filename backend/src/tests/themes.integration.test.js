import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { RefreshSession, User, VisionBoard, VisionTheme } from '../models/index.js';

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
  const dbDir = fs.mkdtempSync(path.join(os.tmpdir(), 'visioncraft-themes-mongo-'));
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
    uri: `mongodb://127.0.0.1:${port}/visioncraft_themes_test`,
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

async function registerTestUser(app, name, email) {
  const res = await request(app).post('/api/v1/auth/register').send({
    name,
    email,
    password: 'Password123',
    confirmPassword: 'Password123',
  });
  assert.equal(res.status, 201);
  return {
    user: res.body.data.user,
    token: res.body.data.accessToken,
  };
}

async function createTestBoard(app, token, title = '2027 Vision Board') {
  const res = await request(app)
    .post('/api/v1/boards')
    .set('Authorization', `Bearer ${token}`)
    .send({ title, targetYear: 2027 });
  assert.equal(res.status, 201);
  return res.body.data.board;
}

describe('Vision discovery, categories, goals & theme management API', () => {
  let mongo;
  let app;
  let userA;
  let userB;
  let boardA;
  let boardA2;
  let boardB;

  before(async () => {
    mongo = await startIsolatedMongod();
    const result = await connectDatabase(mongo.uri);
    assert.equal(result.connected, true);

    await Promise.all([
      User.syncIndexes(),
      RefreshSession.syncIndexes(),
      VisionBoard.syncIndexes(),
      VisionTheme.syncIndexes(),
    ]);

    app = createApp({ enableRateLimit: false });
  });

  after(async () => {
    await disconnectDatabase();
    await mongo?.stop();
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      RefreshSession.deleteMany({}),
      VisionBoard.deleteMany({}),
      VisionTheme.deleteMany({}),
    ]);

    userA = await registerTestUser(app, 'Maya Chen', 'maya.discovery@yopmail.com');
    userB = await registerTestUser(app, 'Liam Vance', 'liam.discovery@yopmail.com');
    boardA = await createTestBoard(app, userA.token, 'Maya Primary 2027');
    boardA2 = await createTestBoard(app, userA.token, 'Maya Secondary 2027');
    boardB = await createTestBoard(app, userB.token, 'Liam Private 2027');
  });

  describe('GET /api/v1/vision/categories', () => {
    it('requires authentication', async () => {
      const res = await request(app).get('/api/v1/vision/categories');
      assert.equal(res.status, 401);
    });

    it('returns all 12 predefined categories with stable icon string identifiers', async () => {
      const res = await request(app)
        .get('/api/v1/vision/categories')
        .set('Authorization', `Bearer ${userA.token}`);

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.categories.length, 12);

      const custom = res.body.data.categories.find((c) => c.category === 'Custom');
      assert.ok(custom);
      assert.equal(typeof custom.icon, 'string');
      assert.equal(custom.id, 'custom');
    });
  });

  describe('POST /api/v1/boards/:boardId/themes', () => {
    it('creates a valid theme with owner derived from auth', async () => {
      const res = await request(app)
        .post(`/api/v1/boards/${boardA._id}/themes`)
        .set('Authorization', `Bearer ${userA.token}`)
        .send({
          name: 'Become a Senior React Developer',
          category: 'Career',
          goalDescription: 'Strengthen frontend architecture skills.',
          targetYear: 2027,
          targetDate: '2027-09-30',
          priority: 'high',
          status: 'active',
          motivation: 'Lead impactful creative software.',
          measurableOutcome: 'Secure a senior engineering role.',
          sceneDescription: 'Working confidently in a calm sunlit engineering studio.',
          caption: 'I build my future with consistency.',
          affirmation: 'I grow stronger with every project.',
        });

      assert.equal(res.status, 201);
      const { theme } = res.body.data;
      assert.equal(theme.name, 'Become a Senior React Developer');
      assert.equal(theme.owner, userA.user._id);
      assert.equal(theme.board, boardA._id);
      assert.equal(theme.priority, 'high');
      assert.equal(theme.position, 0);
      assert.equal(
        theme.sceneDescription,
        'Working confidently in a calm sunlit engineering studio.'
      );
      assert.equal(theme.caption, 'I build my future with consistency.');
    });

    it('supports Custom category when customCategoryName is provided', async () => {
      const res = await request(app)
        .post(`/api/v1/boards/${boardA._id}/themes`)
        .set('Authorization', `Bearer ${userA.token}`)
        .send({
          name: 'Launch Indie Ceramic Studio',
          category: 'Custom',
          customCategoryName: 'Craftsmanship',
          targetYear: 2027,
        });

      assert.equal(res.status, 201);
      assert.equal(res.body.data.theme.category, 'Custom');
      assert.equal(res.body.data.theme.customCategoryName, 'Craftsmanship');
    });

    it('rejects Custom category without customCategoryName', async () => {
      const res = await request(app)
        .post(`/api/v1/boards/${boardA._id}/themes`)
        .set('Authorization', `Bearer ${userA.token}`)
        .send({
          name: 'Missing Custom Label',
          category: 'Custom',
        });

      assert.equal(res.status, 422);
      assert.equal(res.body.code, 'VALIDATION_ERROR');
    });

    it('rejects invalid category, targetYear, priority, status, missing title, and mass-assignment', async () => {
      const invalidCases = [
        { category: 'Career' }, // missing name
        { name: 'Bad cat', category: 'Magic' },
        { name: 'Bad year', targetYear: 1990 },
        { name: 'Bad priority', priority: 'urgent' },
        { name: 'Bad status', status: 'deleted' },
        { name: 'Owner spoof', owner: userB.user._id },
      ];

      for (const payload of invalidCases) {
        const res = await request(app)
          .post(`/api/v1/boards/${boardA._id}/themes`)
          .set('Authorization', `Bearer ${userA.token}`)
          .send(payload);
        assert.equal(res.status, 422, `Expected 422 for payload: ${JSON.stringify(payload)}`);
      }
    });

    it('rejects cross-user board theme creation with 404', async () => {
      const res = await request(app)
        .post(`/api/v1/boards/${boardB._id}/themes`)
        .set('Authorization', `Bearer ${userA.token}`)
        .send({ name: 'Intrusion Attempt', category: 'Career' });

      assert.equal(res.status, 404);
    });
  });

  describe('GET / PATCH / DELETE themes', () => {
    it('lists, retrieves, updates, and deletes themes while enforcing board & owner scope', async () => {
      const emptyRes = await request(app)
        .get(`/api/v1/boards/${boardA._id}/themes`)
        .set('Authorization', `Bearer ${userA.token}`);
      assert.equal(emptyRes.status, 200);
      assert.deepEqual(emptyRes.body.data.items, []);

      const createRes = await request(app)
        .post(`/api/v1/boards/${boardA._id}/themes`)
        .set('Authorization', `Bearer ${userA.token}`)
        .send({
          name: 'Run a 10K race',
          category: 'Custom',
          customCategoryName: 'Endurance',
          priority: 'medium',
          status: 'draft',
        });
      const themeId = createRes.body.data.theme._id;

      // Link an embedded element to this theme so we can verify cleanup on delete
      await VisionBoard.updateOne(
        { _id: boardA._id },
        {
          $set: {
            elements: [
              {
                id: 'el-1',
                type: 'text',
                x: 20,
                y: 20,
                width: 200,
                height: 60,
                themeId,
                content: { text: '10K Finish' },
              },
            ],
          },
        }
      );

      // Invalid IDs rejected
      const badBoardId = await request(app)
        .get('/api/v1/boards/not-an-id/themes')
        .set('Authorization', `Bearer ${userA.token}`);
      assert.equal(badBoardId.status, 422);

      const badThemeId = await request(app)
        .get(`/api/v1/boards/${boardA._id}/themes/not-an-id`)
        .set('Authorization', `Bearer ${userA.token}`);
      assert.equal(badThemeId.status, 422);

      // Cross-board theme access rejected
      const wrongBoard = await request(app)
        .get(`/api/v1/boards/${boardA2._id}/themes/${themeId}`)
        .set('Authorization', `Bearer ${userA.token}`);
      assert.equal(wrongBoard.status, 404);

      // Cross-user read/update/delete rejected
      const crossRead = await request(app)
        .get(`/api/v1/boards/${boardA._id}/themes/${themeId}`)
        .set('Authorization', `Bearer ${userB.token}`);
      assert.equal(crossRead.status, 404);

      const crossPatch = await request(app)
        .patch(`/api/v1/boards/${boardA._id}/themes/${themeId}`)
        .set('Authorization', `Bearer ${userB.token}`)
        .send({ name: 'Hijacked' });
      assert.equal(crossPatch.status, 404);

      const crossDel = await request(app)
        .delete(`/api/v1/boards/${boardA._id}/themes/${themeId}`)
        .set('Authorization', `Bearer ${userB.token}`);
      assert.equal(crossDel.status, 404);

      // Update theme and switch away from Custom (clears customCategoryName)
      const patchRes = await request(app)
        .patch(`/api/v1/boards/${boardA._id}/themes/${themeId}`)
        .set('Authorization', `Bearer ${userA.token}`)
        .send({
          name: 'Cross the 10K Finish Line',
          category: 'Health/Fitness',
          priority: 'high',
          status: 'completed',
          sceneDescription: 'Crossing a sunny city race finish banner.',
          caption: 'Strong, healthy, and disciplined.',
          affirmation: 'Every mile builds my confidence.',
        });
      assert.equal(patchRes.status, 200);
      assert.equal(patchRes.body.data.theme.customCategoryName, '');
      assert.equal(patchRes.body.data.theme.status, 'completed');

      // Switching back TO Custom without customCategoryName rejected
      const badSwitchRes = await request(app)
        .patch(`/api/v1/boards/${boardA._id}/themes/${themeId}`)
        .set('Authorization', `Bearer ${userA.token}`)
        .send({ category: 'Custom' });
      assert.equal(badSwitchRes.status, 422);

      // Protected field modification rejected
      const massRes = await request(app)
        .patch(`/api/v1/boards/${boardA._id}/themes/${themeId}`)
        .set('Authorization', `Bearer ${userA.token}`)
        .send({ owner: userB.user._id });
      assert.equal(massRes.status, 422);

      // Delete theme clears embedded element reference and stays idempotent
      const delRes = await request(app)
        .delete(`/api/v1/boards/${boardA._id}/themes/${themeId}`)
        .set('Authorization', `Bearer ${userA.token}`);
      assert.equal(delRes.status, 200);
      assert.equal(delRes.body.data.alreadyDeleted, false);

      const boardAfter = await VisionBoard.findById(boardA._id).lean();
      assert.equal(boardAfter.elements[0].themeId, null);

      const repeatDel = await request(app)
        .delete(`/api/v1/boards/${boardA._id}/themes/${themeId}`)
        .set('Authorization', `Bearer ${userA.token}`);
      assert.equal(repeatDel.status, 200);
      assert.equal(repeatDel.body.data.alreadyDeleted, true);
    });
  });

  describe('Bulk create, reorder & stats consistency', () => {
    it('creates multiple themes atomically and rejects invalid batches without partial writes', async () => {
      const badBatch = await request(app)
        .post(`/api/v1/boards/${boardA._id}/themes/bulk`)
        .set('Authorization', `Bearer ${userA.token}`)
        .send({
          themes: [
            { name: 'Valid Goal', category: 'Finance' },
            { name: 'Invalid Custom', category: 'Custom' }, // missing customCategoryName
          ],
        });
      assert.equal(badBatch.status, 422);
      assert.equal(await VisionTheme.countDocuments({ board: boardA._id }), 0);

      const goodBatch = await request(app)
        .post(`/api/v1/boards/${boardA._id}/themes/bulk`)
        .set('Authorization', `Bearer ${userA.token}`)
        .send({
          themes: [
            { name: 'Build Emergency Fund', category: 'Finance', status: 'draft' },
            { name: 'Visit Kyoto', category: 'Travel', status: 'active' },
            { name: 'Finish Portfolio', category: 'Career', status: 'completed' },
            { name: 'Old Archived Goal', category: 'Education', status: 'archived' },
          ],
        });
      assert.equal(goodBatch.status, 201);
      assert.equal(goodBatch.body.data.items.length, 4);

      const [t0, t1, t2] = goodBatch.body.data.items;

      // Dashboard stats count draft/active/completed themes and exclude archived
      const statsRes = await request(app)
        .get('/api/v1/boards/stats')
        .set('Authorization', `Bearer ${userA.token}`);
      assert.equal(statsRes.status, 200);
      assert.equal(statsRes.body.data.stats.totalThemes, 3);

      // Reorder non-archived themes
      const reorderRes = await request(app)
        .patch(`/api/v1/boards/${boardA._id}/themes/reorder`)
        .set('Authorization', `Bearer ${userA.token}`)
        .send({ orderedThemeIds: [t2._id, t0._id, t1._id] });
      assert.equal(reorderRes.status, 200);
      assert.deepEqual(
        reorderRes.body.data.items.map((t) => t._id),
        [t2._id, t0._id, t1._id]
      );

      // Reject duplicate IDs in reorder
      const dupRes = await request(app)
        .patch(`/api/v1/boards/${boardA._id}/themes/reorder`)
        .set('Authorization', `Bearer ${userA.token}`)
        .send({ orderedThemeIds: [t0._id, t0._id] });
      assert.equal(dupRes.status, 422);

      // Reject foreign / nonexistent theme ID in reorder
      const foreignId = new mongoose.Types.ObjectId().toString();
      const badOrderRes = await request(app)
        .patch(`/api/v1/boards/${boardA._id}/themes/reorder`)
        .set('Authorization', `Bearer ${userA.token}`)
        .send({ orderedThemeIds: [t0._id, foreignId] });
      assert.equal(badOrderRes.status, 400);
    });
  });

  describe('PATCH /api/v1/boards/:boardId/discovery', () => {
    it('persists, resumes, and completes discovery progress while rejecting duplicates and cross-user writes', async () => {
      // Initial discovery state
      const boardRes = await request(app)
        .get(`/api/v1/boards/${boardA._id}`)
        .set('Authorization', `Bearer ${userA.token}`);
      assert.equal(boardRes.body.data.board.discovery.completionStatus, 'not_started');
      assert.equal(boardRes.body.data.board.discovery.currentStep, 0);

      // Save in-progress state
      const saveRes = await request(app)
        .patch(`/api/v1/boards/${boardA._id}/discovery`)
        .set('Authorization', `Bearer ${userA.token}`)
        .send({
          currentStep: 2,
          lastCompletedStep: 1,
          completionStatus: 'in_progress',
          selectedCategories: [
            { key: 'career', category: 'Career', customName: '' },
            { key: 'custom-music', category: 'Custom', customName: 'Music' },
          ],
        });
      assert.equal(saveRes.status, 200);
      assert.equal(saveRes.body.data.discovery.currentStep, 2);
      assert.equal(saveRes.body.data.discovery.selectedCategories.length, 2);

      // Complete discovery
      const completeRes = await request(app)
        .patch(`/api/v1/boards/${boardA._id}/discovery`)
        .set('Authorization', `Bearer ${userA.token}`)
        .send({
          currentStep: 7,
          lastCompletedStep: 7,
          completionStatus: 'completed',
        });
      assert.equal(completeRes.status, 200);
      assert.equal(completeRes.body.data.discovery.completionStatus, 'completed');
      assert.equal(completeRes.body.data.discovery.selectedCategories.length, 2);

      // Verify GET /api/v1/boards list projection also returns discovery status
      const listRes = await request(app)
        .get('/api/v1/boards')
        .set('Authorization', `Bearer ${userA.token}`);
      assert.equal(listRes.status, 200);
      const listed = listRes.body.data.items.find((b) => b._id === boardA._id);
      assert.ok(listed);
      assert.equal(listed.discovery.completionStatus, 'completed');
      assert.equal(listed.discovery.selectedCategories.length, 2);

      // Duplicate category keys rejected
      const dupCatRes = await request(app)
        .patch(`/api/v1/boards/${boardA._id}/discovery`)
        .set('Authorization', `Bearer ${userA.token}`)
        .send({
          selectedCategories: [
            { key: 'career', category: 'Career', customName: '' },
            { key: 'CAREER', category: 'Career', customName: '' },
          ],
        });
      assert.equal(dupCatRes.status, 422);

      // Cross-user rejected
      const crossRes = await request(app)
        .patch(`/api/v1/boards/${boardB._id}/discovery`)
        .set('Authorization', `Bearer ${userA.token}`)
        .send({ currentStep: 3 });
      assert.equal(crossRes.status, 404);
    });
  });
});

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
import {
  BoardShare,
  MediaAsset,
  RefreshSession,
  User,
  VisionBoard,
  VisionTheme,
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
  const dbDir = fs.mkdtempSync(path.join(os.tmpdir(), 'visioncraft-boards-mongo-'));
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
    uri: `mongodb://127.0.0.1:${port}/visioncraft_boards_test`,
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

describe('Vision board management & dashboard statistics API', () => {
  let mongo;
  let app;
  let userA;
  let userB;

  before(async () => {
    mongo = await startIsolatedMongod();
    const result = await connectDatabase(mongo.uri);
    assert.equal(result.connected, true);

    await Promise.all([
      User.syncIndexes(),
      RefreshSession.syncIndexes(),
      VisionBoard.syncIndexes(),
      VisionTheme.syncIndexes(),
      MediaAsset.syncIndexes(),
      BoardShare.syncIndexes(),
    ]);

    app = createApp({ enableRateLimit: false });
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      RefreshSession.deleteMany({}),
      VisionBoard.deleteMany({}),
      VisionTheme.deleteMany({}),
      MediaAsset.deleteMany({}),
      BoardShare.deleteMany({}),
    ]);

    userA = await registerTestUser(app, 'Alice Creator', 'alice@yopmail.com');
    userB = await registerTestUser(app, 'Bob Creator', 'bob@yopmail.com');
  });

  after(async () => {
    await disconnectDatabase();
    await mongo?.stop();
  });

  it('creates boards with defaults, validates inputs, rejects unauthenticated & mass assignment', async () => {
    assert.equal(
      (await request(app).post('/api/v1/boards').send({ title: 'No Auth' })).status,
      401
    );

    const created = await request(app)
      .post('/api/v1/boards')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        title: '2027 Clarity Board',
        description: 'Focus and creative calm',
        templateId: 'tpl-editorial-year',
      });

    assert.equal(created.status, 201);
    assert.equal(created.body.data.board.owner, userA.user._id);
    assert.equal(created.body.data.board.targetYear, 2027);
    assert.equal(created.body.data.board.visibility, 'private');
    assert.equal(created.body.data.board.status, 'active');
    assert.equal(created.body.data.board.revision, 1);
    assert.deepEqual(created.body.data.board.elements, []);

    // Reject missing title, invalid year, invalid visibility, invalid template, mass assignment
    assert.equal(
      (
        await request(app)
          .post('/api/v1/boards')
          .set('Authorization', `Bearer ${userA.token}`)
          .send({ title: '' })
      ).status,
      422
    );
    assert.equal(
      (
        await request(app)
          .post('/api/v1/boards')
          .set('Authorization', `Bearer ${userA.token}`)
          .send({ title: 'Bad Year', targetYear: 1990 })
      ).status,
      422
    );
    assert.equal(
      (
        await request(app)
          .post('/api/v1/boards')
          .set('Authorization', `Bearer ${userA.token}`)
          .send({ title: 'Bad Vis', visibility: 'unlisted' })
      ).status,
      422
    );
    assert.equal(
      (
        await request(app)
          .post('/api/v1/boards')
          .set('Authorization', `Bearer ${userA.token}`)
          .send({ title: 'Bad Template', templateId: 'nonexistent-tpl' })
      ).status,
      422
    );
    assert.equal(
      (
        await request(app)
          .post('/api/v1/boards')
          .set('Authorization', `Bearer ${userA.token}`)
          .send({ title: 'Hack', owner: userB.user._id, revision: 99 })
      ).status,
      422
    );
  });

  it('retrieves, updates metadata, enforces revision conflict, and blocks cross-user access', async () => {
    const createRes = await request(app)
      .post('/api/v1/boards')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ title: 'Original Board', description: 'First draft' });
    const boardId = createRes.body.data.board._id;

    // Invalid ObjectId -> 422
    assert.equal(
      (
        await request(app)
          .get('/api/v1/boards/not-an-id')
          .set('Authorization', `Bearer ${userA.token}`)
      ).status,
      422
    );

    // Nonexistent board -> 404
    const fakeId = new mongoose.Types.ObjectId().toString();
    assert.equal(
      (
        await request(app)
          .get(`/api/v1/boards/${fakeId}`)
          .set('Authorization', `Bearer ${userA.token}`)
      ).status,
      404
    );

    // Cross-user access denied (404 so existence does not leak)
    assert.equal(
      (
        await request(app)
          .get(`/api/v1/boards/${boardId}`)
          .set('Authorization', `Bearer ${userB.token}`)
      ).status,
      404
    );
    assert.equal(
      (
        await request(app)
          .patch(`/api/v1/boards/${boardId}`)
          .set('Authorization', `Bearer ${userB.token}`)
          .send({ title: 'Stolen' })
      ).status,
      404
    );

    // Reject protected fields on update
    assert.equal(
      (
        await request(app)
          .patch(`/api/v1/boards/${boardId}`)
          .set('Authorization', `Bearer ${userA.token}`)
          .send({ owner: userB.user._id })
      ).status,
      422
    );

    // Valid update increments revision
    const updated = await request(app)
      .patch(`/api/v1/boards/${boardId}`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        title: 'Updated Board',
        description: 'Refined focus',
        targetYear: 2028,
        expectedRevision: 1,
      });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.board.title, 'Updated Board');
    assert.equal(updated.body.data.board.visibility, 'private');
    assert.equal(updated.body.data.board.targetYear, 2028);
    assert.equal(updated.body.data.board.revision, 2);
    const directPrivacyChange = await request(app)
      .patch(`/api/v1/boards/${boardId}`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ visibility: 'public' });
    assert.equal(directPrivacyChange.status, 422);
    const published = await request(app)
      .patch(`/api/v1/boards/${boardId}/privacy`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ mode: 'public', confirmPublic: true });
    assert.equal(published.status, 200);
    assert.equal(published.body.data.privacy, 'public');

    // Stale revision conflict -> 409
    const conflict = await request(app)
      .patch(`/api/v1/boards/${boardId}`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ title: 'Stale Write', expectedRevision: 1 });
    assert.equal(conflict.status, 409);
  });

  it('duplicates independently with new element IDs and without copying shares', async () => {
    const asset = await MediaAsset.create({
      owner: userA.user._id,
      originalName: 'studio.png',
      publicId: 'vc/alice/studio',
      secureUrl: 'https://res.cloudinary.com/demo/image/upload/studio.png',
      format: 'png',
      mimeType: 'image/png',
      size: 12000,
      dimensions: { width: 800, height: 600 },
      source: 'upload',
    });

    const sourceRes = await request(app)
      .post('/api/v1/boards')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        title: 'Studio Direction',
        elements: [
          {
            id: 'orig-el-1',
            type: 'image',
            x: 20,
            y: 20,
            width: 300,
            height: 200,
            assetId: String(asset._id),
            content: { url: asset.secureUrl, caption: 'Morning light' },
          },
        ],
      });
    const sourceId = sourceRes.body.data.board._id;

    await BoardShare.create({
      board: sourceId,
      owner: userA.user._id,
      tokenHash: hashToken(generateShareToken()),
      isActive: true,
    });

    // Cross-user duplicate rejected
    assert.equal(
      (
        await request(app)
          .post(`/api/v1/boards/${sourceId}/duplicate`)
          .set('Authorization', `Bearer ${userB.token}`)
      ).status,
      404
    );

    const dupRes = await request(app)
      .post(`/api/v1/boards/${sourceId}/duplicate`)
      .set('Authorization', `Bearer ${userA.token}`);
    assert.equal(dupRes.status, 201);
    const dup = dupRes.body.data.board;

    assert.notEqual(dup._id, sourceId);
    assert.equal(dup.title, 'Copy of Studio Direction');
    assert.equal(dup.visibility, 'private');
    assert.equal(dup.revision, 1);
    assert.equal(dup.elements.length, 1);
    assert.notEqual(dup.elements[0].id, 'orig-el-1');
    assert.equal(dup.elements[0].assetId, String(asset._id));
    assert.equal(await BoardShare.countDocuments({ board: dup._id }), 0);

    // Editing duplicate does not affect original
    await request(app)
      .patch(`/api/v1/boards/${dup._id}`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ title: 'Independent Copy' });
    const origCheck = await request(app)
      .get(`/api/v1/boards/${sourceId}`)
      .set('Authorization', `Bearer ${userA.token}`);
    assert.equal(origCheck.body.data.board.title, 'Studio Direction');
  });

  it('archives, restores, and soft-deletes boards while preserving reusable media', async () => {
    const asset = await MediaAsset.create({
      owner: userA.user._id,
      originalName: 'coast.png',
      publicId: 'vc/alice/coast',
      secureUrl: 'https://res.cloudinary.com/demo/image/upload/coast.png',
      format: 'png',
      mimeType: 'image/png',
      size: 20000,
      dimensions: { width: 1000, height: 600 },
      source: 'upload',
    });

    const b1 = (
      await request(app)
        .post('/api/v1/boards')
        .set('Authorization', `Bearer ${userA.token}`)
        .send({ title: 'Board One' })
    ).body.data.board;

    await VisionTheme.create({
      board: b1._id,
      owner: userA.user._id,
      name: 'Travel',
      slug: 'travel',
      category: 'Travel',
      imageAssets: [asset._id],
    });
    await BoardShare.create({
      board: b1._id,
      owner: userA.user._id,
      tokenHash: hashToken(generateShareToken()),
      isActive: true,
    });

    // Cross-user archive/delete rejected
    assert.equal(
      (
        await request(app)
          .patch(`/api/v1/boards/${b1._id}/archive`)
          .set('Authorization', `Bearer ${userB.token}`)
      ).status,
      404
    );
    assert.equal(
      (
        await request(app)
          .delete(`/api/v1/boards/${b1._id}`)
          .set('Authorization', `Bearer ${userB.token}`)
      ).status,
      404
    );

    // Archive (and repeated archive)
    const arch1 = await request(app)
      .patch(`/api/v1/boards/${b1._id}/archive`)
      .set('Authorization', `Bearer ${userA.token}`);
    const arch2 = await request(app)
      .patch(`/api/v1/boards/${b1._id}/archive`)
      .set('Authorization', `Bearer ${userA.token}`);
    assert.equal(arch1.status, 200);
    assert.equal(arch2.status, 200);
    assert.equal(arch1.body.data.board.status, 'archived');

    // Hidden from default active listing, visible under status=archived
    const activeList = await request(app)
      .get('/api/v1/boards')
      .set('Authorization', `Bearer ${userA.token}`);
    assert.equal(activeList.body.data.items.length, 0);

    const archivedList = await request(app)
      .get('/api/v1/boards?status=archived')
      .set('Authorization', `Bearer ${userA.token}`);
    assert.equal(archivedList.body.data.items.length, 1);

    // Restore (and repeated restore)
    const res1 = await request(app)
      .patch(`/api/v1/boards/${b1._id}/restore`)
      .set('Authorization', `Bearer ${userA.token}`);
    const res2 = await request(app)
      .patch(`/api/v1/boards/${b1._id}/restore`)
      .set('Authorization', `Bearer ${userA.token}`);
    assert.equal(res1.status, 200);
    assert.equal(res2.status, 200);
    assert.equal(res1.body.data.board.status, 'active');

    // Delete (and repeated delete)
    const del1 = await request(app)
      .delete(`/api/v1/boards/${b1._id}`)
      .set('Authorization', `Bearer ${userA.token}`);
    const del2 = await request(app)
      .delete(`/api/v1/boards/${b1._id}`)
      .set('Authorization', `Bearer ${userA.token}`);
    assert.equal(del1.status, 200);
    assert.equal(del1.body.data.alreadyDeleted, false);
    assert.equal(del1.body.data.archivedThemes, 1);
    assert.equal(del1.body.data.revokedShares, 1);
    assert.equal(del2.status, 200);
    assert.equal(del2.body.data.alreadyDeleted, true);

    // Reusable asset preserved, deleted board excluded from listings
    assert.ok(await MediaAsset.findById(asset._id));
    assert.equal(
      (
        await request(app)
          .get('/api/v1/boards?status=all')
          .set('Authorization', `Bearer ${userA.token}`)
      ).body.data.items.length,
      0
    );
  });

  it('supports search, filters, allowlisted sorting, pagination, and isolated stats', async () => {
    // Empty stats first
    const emptyStats = await request(app)
      .get('/api/v1/boards/stats')
      .set('Authorization', `Bearer ${userA.token}`);
    assert.equal(emptyStats.status, 200);
    assert.equal(emptyStats.body.data.stats.totalBoards, 0);
    assert.equal(emptyStats.body.data.stats.totalThemes, 0);

    const alpha = (
      await request(app)
        .post('/api/v1/boards')
        .set('Authorization', `Bearer ${userA.token}`)
        .send({ title: 'Alpha Career', description: 'Leadership focus', targetYear: 2027 })
    ).body.data.board;
    const beta = (
      await request(app).post('/api/v1/boards').set('Authorization', `Bearer ${userA.token}`).send({
        title: 'Beta Travel',
        description: 'Coastal sabbatical',
        targetYear: 2028,
      })
    ).body.data.board;
    const betaPublished = await request(app)
      .patch(`/api/v1/boards/${beta._id}/privacy`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ mode: 'public', confirmPublic: true });
    assert.equal(betaPublished.status, 200);
    const gamma = (
      await request(app)
        .post('/api/v1/boards')
        .set('Authorization', `Bearer ${userA.token}`)
        .send({ title: 'Gamma Wellness', description: 'Morning rituals', targetYear: 2027 })
    ).body.data.board;
    await request(app)
      .patch(`/api/v1/boards/${gamma._id}/archive`)
      .set('Authorization', `Bearer ${userA.token}`);

    await VisionTheme.create({
      board: alpha._id,
      owner: userA.user._id,
      name: 'Craft',
      slug: 'craft',
      category: 'Career',
    });

    // User B board should never leak into User A stats or list
    await request(app)
      .post('/api/v1/boards')
      .set('Authorization', `Bearer ${userB.token}`)
      .send({ title: 'Bob Secret Board' });

    // Search by title / description
    const searchRes = await request(app)
      .get('/api/v1/boards?search=coastal')
      .set('Authorization', `Bearer ${userA.token}`);
    assert.equal(searchRes.body.data.items.length, 1);
    assert.equal(searchRes.body.data.items[0].title, 'Beta Travel');

    // Filter visibility & targetYear
    const visRes = await request(app)
      .get('/api/v1/boards?visibility=public')
      .set('Authorization', `Bearer ${userA.token}`);
    assert.equal(visRes.body.data.items.length, 1);

    const yearRes = await request(app)
      .get('/api/v1/boards?status=all&targetYear=2027')
      .set('Authorization', `Bearer ${userA.token}`);
    assert.equal(yearRes.body.data.items.length, 2);

    // Sort A-Z / Z-A / invalid sort rejected
    const sortAsc = await request(app)
      .get('/api/v1/boards?status=all&sort=title_asc')
      .set('Authorization', `Bearer ${userA.token}`);
    assert.equal(sortAsc.body.data.items[0].title, 'Alpha Career');

    const sortDesc = await request(app)
      .get('/api/v1/boards?status=all&sort=title_desc')
      .set('Authorization', `Bearer ${userA.token}`);
    assert.equal(sortDesc.body.data.items[0].title, 'Gamma Wellness');

    assert.equal(
      (
        await request(app)
          .get('/api/v1/boards?sort=hacked_field')
          .set('Authorization', `Bearer ${userA.token}`)
      ).status,
      422
    );

    // Pagination + max limit enforcement
    const page1 = await request(app)
      .get('/api/v1/boards?status=all&page=1&limit=2&sort=title_asc')
      .set('Authorization', `Bearer ${userA.token}`);
    assert.equal(page1.body.data.items.length, 2);
    assert.equal(page1.body.meta.totalItems, 3);
    assert.equal(page1.body.meta.totalPages, 2);
    assert.equal(page1.body.meta.hasNextPage, true);
    assert.equal(page1.body.meta.hasPreviousPage, false);

    assert.equal(
      (
        await request(app)
          .get('/api/v1/boards?limit=500')
          .set('Authorization', `Bearer ${userA.token}`)
      ).status,
      422
    );

    // Stats strictly scoped to User A
    const statsA = (
      await request(app).get('/api/v1/boards/stats').set('Authorization', `Bearer ${userA.token}`)
    ).body.data.stats;
    assert.equal(statsA.totalBoards, 3);
    assert.equal(statsA.activeBoards, 2);
    assert.equal(statsA.archivedBoards, 1);
    assert.equal(statsA.privateBoards, 2);
    assert.equal(statsA.publicBoards, 1);
    assert.equal(statsA.targetYearBoards, 2);
    assert.equal(statsA.totalThemes, 1);

    const statsB = (
      await request(app).get('/api/v1/boards/stats').set('Authorization', `Bearer ${userB.token}`)
    ).body.data.stats;
    assert.equal(statsB.totalBoards, 1);
    assert.equal(statsB.totalThemes, 0);
  });
});

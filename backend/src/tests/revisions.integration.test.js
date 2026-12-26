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
import { BoardRevision, MediaAsset, RefreshSession, User, VisionBoard } from '../models/index.js';
import { pruneOldRevisions } from '../services/revisionService.js';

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
  const dbDir = fs.mkdtempSync(path.join(os.tmpdir(), 'visioncraft-rev-mongo-'));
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
    uri: `mongodb://127.0.0.1:${port}/visioncraft_revisions_test`,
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

async function registerUser(app, name, email) {
  const res = await request(app).post('/api/v1/auth/register').send({
    name,
    email,
    password: 'Password123',
    confirmPassword: 'Password123',
  });
  assert.equal(res.status, 201);
  return { user: res.body.data.user, token: res.body.data.accessToken };
}

const baseCanvas = {
  width: 1600,
  height: 1200,
  backgroundColor: '#F7F5F0',
  backgroundType: 'color',
  backgroundImageAssetId: null,
  backgroundOpacity: 1,
  showGrid: true,
  snapToGrid: true,
  gridSize: 20,
};

function makeText(id, text, x = 80) {
  return {
    id,
    type: 'text',
    x,
    y: 80,
    width: 320,
    height: 80,
    rotation: 0,
    zIndex: 0,
    opacity: 1,
    content: { text },
    styles: { fontSize: 32, fontWeight: 600, color: '#1C1917' },
  };
}

describe('Autosave Versioning, Optimistic Concurrency & Board Revision Management (Prompt 10)', () => {
  let mongo;
  let app;
  let userA;
  let userB;
  let boardA;
  let boardA2;
  let assetA;

  before(async () => {
    mongo = await startIsolatedMongod();
    await connectDatabase(mongo.uri);
    await Promise.all([
      User.syncIndexes(),
      RefreshSession.syncIndexes(),
      VisionBoard.syncIndexes(),
      MediaAsset.syncIndexes(),
      BoardRevision.syncIndexes(),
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
      MediaAsset.deleteMany({}),
      BoardRevision.deleteMany({}),
    ]);

    userA = await registerUser(app, 'Alice Rev', 'alice.rev@yopmail.com');
    userB = await registerUser(app, 'Bob Rev', 'bob.rev@yopmail.com');
    boardA = await VisionBoard.create({
      owner: userA.user._id,
      title: 'Alice Revision Board',
      targetYear: 2027,
    });
    boardA2 = await VisionBoard.create({
      owner: userA.user._id,
      title: 'Alice Other Board',
      targetYear: 2027,
    });
    assetA = await MediaAsset.create({
      owner: userA.user._id,
      originalName: 'rev.png',
      publicId: 'visioncraft/rev_1',
      secureUrl: 'https://res.cloudinary.com/demo/image/upload/rev_1.png',
      format: 'png',
      mimeType: 'image/png',
      size: 2048,
      dimensions: { width: 800, height: 600 },
    });
  });

  it('increments versions atomically, skips unchanged saves, and rejects stale/concurrent writes with 409', async () => {
    const initial = await request(app)
      .get(`/api/v1/boards/${boardA._id}/editor`)
      .set('Authorization', `Bearer ${userA.token}`);
    assert.equal(initial.status, 200);
    assert.equal(initial.body.data.board.version, 1);

    // Save v1 -> v2
    const save1 = await request(app)
      .put(`/api/v1/boards/${boardA._id}/editor`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        expectedVersion: 1,
        saveSource: 'manual_save',
        canvasSettings: baseCanvas,
        elements: [makeText('t1', 'First version')],
      });
    assert.equal(save1.status, 200);
    assert.equal(save1.body.data.board.version, 2);
    assert.equal(save1.body.data.revisionCreated, true);

    // Unchanged save with same expectedVersion=2 does NOT bump version or create duplicate revision
    const unchanged = await request(app)
      .put(`/api/v1/boards/${boardA._id}/editor`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        expectedVersion: 2,
        saveSource: 'autosave',
        canvasSettings: baseCanvas,
        elements: [makeText('t1', 'First version')],
      });
    assert.equal(unchanged.status, 200);
    assert.equal(unchanged.body.data.board.version, 2);
    assert.equal(unchanged.body.data.unchanged, true);
    assert.equal(await BoardRevision.countDocuments({ board: boardA._id }), 1);

    // Two concurrent writes targeting version 2 -> exactly one wins (200), one conflicts (409)
    const [raceA, raceB] = await Promise.all([
      request(app)
        .put(`/api/v1/boards/${boardA._id}/editor`)
        .set('Authorization', `Bearer ${userA.token}`)
        .send({
          expectedVersion: 2,
          saveSource: 'manual_save',
          canvasSettings: baseCanvas,
          elements: [makeText('t1', 'Race A')],
        }),
      request(app)
        .put(`/api/v1/boards/${boardA._id}/editor`)
        .set('Authorization', `Bearer ${userA.token}`)
        .send({
          expectedVersion: 2,
          saveSource: 'manual_save',
          canvasSettings: baseCanvas,
          elements: [makeText('t1', 'Race B')],
        }),
    ]);

    const statuses = [raceA.status, raceB.status].sort();
    assert.deepEqual(statuses, [200, 409]);

    const conflictRes = raceA.status === 409 ? raceA : raceB;
    assert.equal(conflictRes.body.errors[0].conflict, true);
    assert.equal(conflictRes.body.errors[0].serverVersion, 3);

    // Client attempting stale write v1 -> 409
    const stale = await request(app)
      .put(`/api/v1/boards/${boardA._id}/editor`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        expectedVersion: 1,
        canvasSettings: baseCanvas,
        elements: [makeText('t1', 'Stale overwrite')],
      });
    assert.equal(stale.status, 409);

    // Explicit forceOverwrite after manual conflict resolution succeeds and checkpoints previous version
    const forced = await request(app)
      .put(`/api/v1/boards/${boardA._id}/editor`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        expectedVersion: 1,
        forceOverwrite: true,
        saveSource: 'conflict_resolution',
        canvasSettings: baseCanvas,
        elements: [makeText('t1', 'Resolved manually')],
      });
    assert.equal(forced.status, 200);
    assert.equal(forced.body.data.board.version, 4);
  });

  it('lists paginated metadata without snapshots, previews safely, checkpoints & restores revisions, and handles deleted assets', async () => {
    // v1 -> v2 with an owned image element
    const saveImg = await request(app)
      .put(`/api/v1/boards/${boardA._id}/editor`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        expectedVersion: 1,
        saveSource: 'manual_save',
        summary: 'Added studio photo',
        canvasSettings: baseCanvas,
        elements: [
          {
            id: 'img-1',
            type: 'image',
            x: 50,
            y: 50,
            width: 300,
            height: 200,
            zIndex: 0,
            assetId: String(assetA._id),
            content: { alt: 'Studio', fit: 'cover' },
          },
        ],
      });
    assert.equal(saveImg.status, 200);

    // v2 -> v3 template_apply (checkpoints v2 and creates v3)
    const saveV3 = await request(app)
      .put(`/api/v1/boards/${boardA._id}/editor`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        expectedVersion: 2,
        saveSource: 'template_apply',
        canvasSettings: { ...baseCanvas, backgroundColor: '#EBF1EC' },
        elements: [makeText('t-new', 'Template heading')],
      });
    assert.equal(saveV3.status, 200);
    assert.equal(saveV3.body.data.board.version, 3);

    // List revisions -> metadata only (no snapshot / documentHash leaked)
    const listRes = await request(app)
      .get(`/api/v1/boards/${boardA._id}/revisions?page=1&limit=10`)
      .set('Authorization', `Bearer ${userA.token}`);
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.data.currentVersion, 3);
    assert.ok(listRes.body.data.items.length >= 2);
    assert.equal(listRes.body.data.items[0].snapshot, undefined);
    assert.equal(listRes.body.data.items[0].documentHash, undefined);

    const rev1 = listRes.body.data.items.find((r) => r.summary === 'Added studio photo');
    assert.ok(rev1);

    // Security: User B cannot read or restore User A's revisions
    const crossList = await request(app)
      .get(`/api/v1/boards/${boardA._id}/revisions`)
      .set('Authorization', `Bearer ${userB.token}`);
    assert.equal(crossList.status, 404);

    const crossGet = await request(app)
      .get(`/api/v1/boards/${boardA._id}/revisions/${rev1._id}`)
      .set('Authorization', `Bearer ${userB.token}`);
    assert.equal(crossGet.status, 404);

    // Cross-board revision access rejected
    const wrongBoard = await request(app)
      .get(`/api/v1/boards/${boardA2._id}/revisions/${rev1._id}`)
      .set('Authorization', `Bearer ${userA.token}`);
    assert.equal(wrongBoard.status, 404);

    // Delete referenced asset to verify graceful restoration warning (no fabricated URLs)
    await MediaAsset.deleteOne({ _id: assetA._id });

    // Preview detects removedAssetCount = 1
    const previewRes = await request(app)
      .get(`/api/v1/boards/${boardA._id}/revisions/${rev1._id}`)
      .set('Authorization', `Bearer ${userA.token}`);
    assert.equal(previewRes.status, 200);
    assert.equal(previewRes.body.data.removedAssetCount, 1);
    assert.equal(previewRes.body.data.snapshot.elements[0].metadata.assetRemoved, true);
    assert.equal(previewRes.body.data.snapshot.elements[0].content.url, '');

    // Restore with stale expectedVersion rejected (409)
    const staleRestore = await request(app)
      .post(`/api/v1/boards/${boardA._id}/revisions/${rev1._id}/restore`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ expectedVersion: 1 });
    assert.equal(staleRestore.status, 409);

    // Valid restore checkpoints v3, restores v1 snapshot as v4, records restore revision
    const restoreRes = await request(app)
      .post(`/api/v1/boards/${boardA._id}/revisions/${rev1._id}/restore`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ expectedVersion: 3 });
    assert.equal(restoreRes.status, 200);
    assert.equal(restoreRes.body.data.board.version, 4);
    assert.equal(restoreRes.body.data.removedAssetCount, 1);

    const afterList = await request(app)
      .get(`/api/v1/boards/${boardA._id}/revisions?limit=20`)
      .set('Authorization', `Bearer ${userA.token}`);
    const sources = afterList.body.data.items.map((r) => r.source);
    // v3 was already saved identically as 'template_apply', so deduplication preserves it without duplication
    assert.ok(sources.includes('template_apply'));
    assert.ok(sources.includes('restore'));
    assert.equal(afterList.body.data.items.length, 3);
  });

  it('enforces revision retention pruning without deleting the active board document', async () => {
    const docs = Array.from({ length: 56 }, (_, idx) => ({
      board: boardA._id,
      owner: userA.user._id,
      revisionNumber: idx + 1,
      documentVersion: idx + 1,
      source: 'manual_save',
      summary: `Rev ${idx + 1}`,
      elementCount: 0,
      documentHash: `hash-${idx + 1}`.padEnd(64, '0'),
      snapshot: { canvasSettings: baseCanvas, designSettings: {}, elements: [] },
    }));
    await BoardRevision.insertMany(docs);
    await pruneOldRevisions({ boardId: boardA._id, ownerId: userA.user._id, maxKeep: 50 });

    assert.equal(await BoardRevision.countDocuments({ board: boardA._id }), 50);
    const oldestRemaining = await BoardRevision.findOne({ board: boardA._id })
      .sort({ revisionNumber: 1 })
      .lean();
    assert.equal(oldestRemaining.revisionNumber, 7);
    assert.ok(await VisionBoard.findById(boardA._id));
  });
});

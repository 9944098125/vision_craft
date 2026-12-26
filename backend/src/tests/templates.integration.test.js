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
import { MediaAsset, RefreshSession, Template, User, VisionBoard } from '../models/index.js';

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
  const dbDir = fs.mkdtempSync(path.join(os.tmpdir(), 'visioncraft-tpl-mongo-'));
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
    uri: `mongodb://127.0.0.1:${port}/visioncraft_templates_test`,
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

describe('Templates & Personal Templates API (Prompt 09)', () => {
  let mongo;
  let app;
  let userA;
  let userB;
  let assetB;

  before(async () => {
    mongo = await startIsolatedMongod();
    await connectDatabase(mongo.uri);
    await Promise.all([
      User.syncIndexes(),
      RefreshSession.syncIndexes(),
      VisionBoard.syncIndexes(),
      MediaAsset.syncIndexes(),
      Template.syncIndexes(),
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
      Template.deleteMany({}),
    ]);

    userA = await registerUser(app, 'Alice Templates', 'alice.tpl@yopmail.com');
    userB = await registerUser(app, 'Bob Templates', 'bob.tpl@yopmail.com');
    assetB = await MediaAsset.create({
      owner: userB.user._id,
      originalName: 'bob.png',
      publicId: 'visioncraft/bob_tpl_1',
      secureUrl: 'https://res.cloudinary.com/demo/image/upload/bob.png',
      format: 'png',
      mimeType: 'image/png',
      size: 1000,
      dimensions: { width: 400, height: 300 },
    });
  });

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

  it('lists all 18 system templates with search, category filter, pagination, and protects them as read-only', async () => {
    const allRes = await request(app)
      .get('/api/v1/templates?limit=12')
      .set('Authorization', `Bearer ${userA.token}`);
    assert.equal(allRes.status, 200);
    assert.equal(allRes.body.data.items.length, 12);
    assert.equal(allRes.body.meta.totalItems, 18);
    assert.equal(allRes.body.meta.totalPages, 2);
    assert.equal(allRes.body.data.categories.length, 12);

    const catRes = await request(app)
      .get('/api/v1/templates?category=Travel%20%26%20Adventure')
      .set('Authorization', `Bearer ${userA.token}`);
    assert.equal(catRes.status, 200);
    assert.equal(catRes.body.data.items.length, 2);

    const searchRes = await request(app)
      .get('/api/v1/templates?search=Editorial')
      .set('Authorization', `Bearer ${userA.token}`);
    assert.equal(searchRes.status, 200);
    assert.ok(searchRes.body.data.items.length >= 1);

    const detailRes = await request(app)
      .get('/api/v1/templates/sys-minimalist-vision')
      .set('Authorization', `Bearer ${userA.token}`);
    assert.equal(detailRes.status, 200);
    assert.equal(detailRes.body.data.template.isSystem, true);
    assert.ok(detailRes.body.data.template.elements.length >= 5);

    // System templates cannot be edited or deleted by users
    const patchSys = await request(app)
      .patch('/api/v1/templates/sys-minimalist-vision')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ name: 'Hacked Name' });
    assert.equal(patchSys.status, 403);

    const delSys = await request(app)
      .delete('/api/v1/templates/sys-minimalist-vision')
      .set('Authorization', `Bearer ${userA.token}`);
    assert.equal(delSys.status, 403);
  });

  it('creates, updates, isolates, and deletes personal templates without affecting created boards', async () => {
    // Reject non-owned media assets when includeOwnedImages=true
    const badAsset = await request(app)
      .post('/api/v1/templates')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        name: 'Bad Asset Template',
        includeOwnedImages: true,
        canvasSettings: baseCanvas,
        elements: [
          {
            id: 'e1',
            type: 'image',
            x: 10,
            y: 10,
            width: 200,
            height: 200,
            assetId: String(assetB._id),
          },
        ],
      });
    assert.equal(badAsset.status, 404);

    // Reject mass assignment & invalid element type
    const badMass = await request(app)
      .post('/api/v1/templates')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        name: 'Spoof',
        isSystem: true,
        canvasSettings: baseCanvas,
        elements: [],
      });
    assert.equal(badMass.status, 422);

    // Valid personal template creation
    const createRes = await request(app)
      .post('/api/v1/templates')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        name: 'My Studio Layout',
        description: 'Reusable calm studio grid',
        category: 'Creative & Artistic',
        tags: ['Studio', 'studio', 'Calm'],
        canvasSettings: baseCanvas,
        elements: [
          {
            id: 'orig-1',
            type: 'text',
            x: 80,
            y: 80,
            width: 400,
            height: 90,
            content: { text: 'Studio 2027' },
            styles: { fontSize: 44, fontWeight: 800, color: '#1C1917' },
          },
        ],
      });
    assert.equal(createRes.status, 201);
    const tplId = createRes.body.data.template.id;
    assert.deepEqual(createRes.body.data.template.tags, ['studio', 'calm']);

    // Cross-user isolation
    const crossGet = await request(app)
      .get(`/api/v1/templates/${tplId}`)
      .set('Authorization', `Bearer ${userB.token}`);
    assert.equal(crossGet.status, 404);

    const crossPatch = await request(app)
      .patch(`/api/v1/templates/${tplId}`)
      .set('Authorization', `Bearer ${userB.token}`)
      .send({ name: 'Hijacked' });
    assert.equal(crossPatch.status, 404);

    const mineB = await request(app)
      .get('/api/v1/templates/mine')
      .set('Authorization', `Bearer ${userB.token}`);
    assert.equal(mineB.body.data.items.length, 0);

    // Update metadata
    const patchRes = await request(app)
      .patch(`/api/v1/templates/${tplId}`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ name: 'Updated Studio Layout', tags: ['minimal'] });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.body.data.template.name, 'Updated Studio Layout');

    // Create board from personal template -> regenerates element IDs
    const boardRes = await request(app)
      .post('/api/v1/boards/from-template')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        templateId: tplId,
        title: 'Board From Personal Template',
        targetYear: 2027,
      });
    assert.equal(boardRes.status, 201);
    assert.equal(boardRes.body.data.board.owner, userA.user._id);
    assert.equal(boardRes.body.data.board.elements.length, 1);
    assert.notEqual(boardRes.body.data.board.elements[0].id, 'orig-1');

    // Delete personal template -> previously created board remains intact!
    const delRes = await request(app)
      .delete(`/api/v1/templates/${tplId}`)
      .set('Authorization', `Bearer ${userA.token}`);
    assert.equal(delRes.status, 200);

    const boardCheck = await VisionBoard.findById(boardRes.body.data.board._id).lean();
    assert.ok(boardCheck);
    assert.equal(boardCheck.elements.length, 1);
  });

  it('creates an independent board from a system template with fresh element IDs', async () => {
    const res = await request(app)
      .post('/api/v1/boards/from-template')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        templateId: 'sys-wellness-journey',
        title: 'My Wellness 2027',
        targetYear: 2027,
      });
    assert.equal(res.status, 201);
    const { board } = res.body.data;
    assert.equal(board.title, 'My Wellness 2027');
    assert.equal(board.owner, userA.user._id);
    assert.equal(board.templateId, 'sys-wellness-journey');
    assert.ok(board.elements.length >= 6);
    assert.ok(board.elements.every((el) => el.id.startsWith('el-')));
  });
});

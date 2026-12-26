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
import { MediaAsset, RefreshSession, User, VisionBoard, VisionTheme } from '../models/index.js';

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
  const dbDir = fs.mkdtempSync(path.join(os.tmpdir(), 'visioncraft-editor-mongo-'));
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
    uri: `mongodb://127.0.0.1:${port}/visioncraft_editor_test`,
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

describe('Interactive Vision Board Editor API (Prompt 08)', () => {
  let mongo;
  let app;
  let userA;
  let userB;
  let boardA;
  let boardA2;
  let boardB;
  let assetA;
  let assetB;
  let themeA;
  let themeA2;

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
      MediaAsset.deleteMany({}),
    ]);

    userA = await registerUser(app, 'Alice Editor', 'alice.editor@yopmail.com');
    userB = await registerUser(app, 'Bob Editor', 'bob.editor@yopmail.com');

    boardA = await VisionBoard.create({
      owner: userA.user._id,
      title: 'Alice Editor Board',
      description: 'Original description',
      targetYear: 2027,
    });
    boardA2 = await VisionBoard.create({
      owner: userA.user._id,
      title: 'Alice Second Board',
      targetYear: 2027,
    });
    boardB = await VisionBoard.create({
      owner: userB.user._id,
      title: 'Bob Private Board',
      targetYear: 2027,
    });

    assetA = await MediaAsset.create({
      owner: userA.user._id,
      originalName: 'alice.png',
      displayName: 'Alice Photo',
      publicId: 'visioncraft/alice_1',
      secureUrl: 'https://res.cloudinary.com/demo/image/upload/alice_1.png',
      thumbnailUrl: 'https://res.cloudinary.com/demo/image/upload/w_480/alice_1.png',
      previewUrl: 'https://res.cloudinary.com/demo/image/upload/w_1400/alice_1.png',
      format: 'png',
      mimeType: 'image/png',
      size: 12345,
      dimensions: { width: 800, height: 600 },
    });

    assetB = await MediaAsset.create({
      owner: userB.user._id,
      originalName: 'bob.png',
      displayName: 'Bob Photo',
      publicId: 'visioncraft/bob_1',
      secureUrl: 'https://res.cloudinary.com/demo/image/upload/bob_1.png',
      format: 'png',
      mimeType: 'image/png',
      size: 12345,
      dimensions: { width: 800, height: 600 },
    });

    themeA = await VisionTheme.create({
      board: boardA._id,
      owner: userA.user._id,
      name: 'Creative Career',
      slug: 'creative-career',
      category: 'Career',
    });

    themeA2 = await VisionTheme.create({
      board: boardA2._id,
      owner: userA.user._id,
      name: 'Other Board Theme',
      slug: 'other-board-theme',
      category: 'Travel',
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

  it('requires authentication and blocks cross-user/missing board access', async () => {
    const noAuth = await request(app).get(`/api/v1/boards/${boardA._id}/editor`);
    assert.equal(noAuth.status, 401);

    const crossGet = await request(app)
      .get(`/api/v1/boards/${boardB._id}/editor`)
      .set('Authorization', `Bearer ${userA.token}`);
    assert.equal(crossGet.status, 404);

    const crossPut = await request(app)
      .put(`/api/v1/boards/${boardB._id}/editor`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ canvasSettings: baseCanvas, elements: [] });
    assert.equal(crossPut.status, 404);

    const missingId = new mongoose.Types.ObjectId().toString();
    const missing = await request(app)
      .get(`/api/v1/boards/${missingId}/editor`)
      .set('Authorization', `Bearer ${userA.token}`);
    assert.equal(missing.status, 404);
  });

  it('saves and hydrates image, text, shape, and sticker elements without trusting client URLs', async () => {
    const payload = {
      canvasSettings: {
        ...baseCanvas,
        backgroundType: 'image',
        backgroundImageAssetId: String(assetA._id),
        backgroundOpacity: 0.4,
      },
      elements: [
        {
          id: 'el-img-1',
          type: 'image',
          x: 120,
          y: 100,
          width: 360,
          height: 270,
          rotation: 12,
          zIndex: 5,
          opacity: 0.95,
          locked: false,
          hidden: false,
          assetId: String(assetA._id),
          themeId: String(themeA._id),
          content: {
            url: 'https://evil.example.com/spoofed.png',
            alt: 'Studio desk',
            fit: 'cover',
          },
          styles: { borderRadius: 16, borderWidth: 2, borderColor: '#FFFFFF' },
        },
        {
          id: 'el-txt-1',
          type: 'text',
          x: 520,
          y: 120,
          width: 400,
          height: 120,
          rotation: 0,
          zIndex: 2,
          opacity: 1,
          content: { text: 'Build calm software' },
          styles: {
            color: '#1C1917',
            fontFamily: 'Poppins',
            fontSize: 40,
            fontWeight: 800,
            textAlign: 'left',
            lineHeight: 1.2,
            letterSpacing: -0.5,
            padding: 12,
          },
        },
        {
          id: 'el-shape-1',
          type: 'shape',
          x: 100,
          y: 420,
          width: 240,
          height: 140,
          zIndex: 1,
          content: { shapeKind: 'rounded-rectangle' },
          styles: {
            backgroundColor: '#EFE6DC',
            borderColor: '#9A5B32',
            borderWidth: 2,
            borderRadius: 20,
          },
        },
        {
          id: 'el-sticker-1',
          type: 'sticker',
          x: 400,
          y: 420,
          width: 96,
          height: 96,
          zIndex: 8,
          content: { stickerKey: 'sparkles' },
          styles: { color: '#9A5B32' },
        },
      ],
    };

    const putRes = await request(app)
      .put(`/api/v1/boards/${boardA._id}/editor`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send(payload);

    assert.equal(putRes.status, 200);
    assert.equal(putRes.body.data.elements.length, 4);
    assert.equal(putRes.body.data.themes.length, 1);

    // Server MUST strip untrusted client URL and resolve fresh URL from owned MediaAsset
    const imgEl = putRes.body.data.elements.find((e) => e.id === 'el-img-1');
    assert.equal(imgEl.content.url, assetA.previewUrl);
    assert.equal(putRes.body.data.canvasSettings.backgroundImageUrl, assetA.previewUrl);

    // Verify zIndex normalized cleanly and DB never stored spoofed URL
    assert.deepEqual(
      putRes.body.data.elements.map((e) => e.zIndex),
      [0, 1, 2, 3]
    );
    const dbBoard = await VisionBoard.findById(boardA._id).lean();
    assert.equal(dbBoard.title, 'Alice Editor Board');
    assert.equal(dbBoard.description, 'Original description');
    const dbImg = dbBoard.elements.find((e) => e.id === 'el-img-1');
    assert.equal(dbImg.content.url, '');

    // Reload via GET
    const getRes = await request(app)
      .get(`/api/v1/boards/${boardA._id}/editor`)
      .set('Authorization', `Bearer ${userA.token}`);
    assert.equal(getRes.status, 200);
    assert.equal(getRes.body.data.elements.length, 4);
    assert.equal(
      getRes.body.data.elements.find((e) => e.id === 'el-img-1').content.url,
      assetA.previewUrl
    );
  });

  it('rejects duplicate IDs, unsupported types, invalid ranges, mass assignment, non-owned assets & cross-board themes', async () => {
    const cases = [
      // Duplicate element IDs
      {
        canvasSettings: baseCanvas,
        elements: [
          { id: 'dup', type: 'text', x: 0, y: 0, width: 100, height: 40 },
          { id: 'dup', type: 'shape', x: 10, y: 10, width: 100, height: 40 },
        ],
        expected: 422,
      },
      // Unsupported element type (card/decorative not valid in editor PUT)
      {
        canvasSettings: baseCanvas,
        elements: [{ id: 'bad', type: 'card', x: 0, y: 0, width: 100, height: 40 }],
        expected: 422,
      },
      // Invalid dimensions / opacity / rotation
      {
        canvasSettings: { ...baseCanvas, width: 50 },
        elements: [],
        expected: 422,
      },
      {
        canvasSettings: baseCanvas,
        elements: [
          { id: 'bad-op', type: 'shape', x: 0, y: 0, width: 100, height: 100, opacity: 1.5 },
        ],
        expected: 422,
      },
      {
        canvasSettings: baseCanvas,
        elements: [
          { id: 'bad-rot', type: 'shape', x: 0, y: 0, width: 100, height: 100, rotation: 999 },
        ],
        expected: 422,
      },
      // Mass assignment attempt
      {
        owner: userB.user._id,
        canvasSettings: baseCanvas,
        elements: [],
        expected: 422,
      },
      // Non-owned MediaAsset
      {
        canvasSettings: baseCanvas,
        elements: [
          {
            id: 'stolen-img',
            type: 'image',
            x: 0,
            y: 0,
            width: 200,
            height: 150,
            assetId: String(assetB._id),
          },
        ],
        expected: 404,
      },
      // Theme from another board
      {
        canvasSettings: baseCanvas,
        elements: [
          {
            id: 'wrong-theme',
            type: 'text',
            x: 0,
            y: 0,
            width: 200,
            height: 60,
            themeId: String(themeA2._id),
          },
        ],
        expected: 422,
      },
    ];

    for (const testCase of cases) {
      const { expected, ...body } = testCase;
      const res = await request(app)
        .put(`/api/v1/boards/${boardA._id}/editor`)
        .set('Authorization', `Bearer ${userA.token}`)
        .send(body);
      assert.equal(res.status, expected, `Expected ${expected} for ${JSON.stringify(body)}`);
    }
  });
});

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
import { MediaAsset, RefreshSession, User, VisionBoard, VisionTheme } from '../models/index.js';
import {
  attachAssetsToTheme,
  bulkDeleteMediaAssets,
  deleteMediaAsset,
  detachAssetFromTheme,
  uploadMediaAssets,
} from '../services/mediaService.js';
import { detectImageSignature, sanitizeOriginalFilename } from '../utils/fileValidation.js';

// Minimal valid image magic-byte buffers for tests
const JPEG_BUF = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x02,
]);
const PNG_BUF = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);
const WEBP_BUF = Buffer.concat([
  Buffer.from('RIFF'),
  Buffer.from([0x10, 0x00, 0x00, 0x00]),
  Buffer.from('WEBP'),
  Buffer.from('VP8 '),
]);
const AVIF_BUF = Buffer.concat([
  Buffer.from([0x00, 0x00, 0x00, 0x18]),
  Buffer.from('ftypavif'),
  Buffer.from([0, 0, 0, 0]),
]);
const SVG_BUF = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'
);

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
  const dbDir = fs.mkdtempSync(path.join(os.tmpdir(), 'visioncraft-media-mongo-'));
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
    uri: `mongodb://127.0.0.1:${port}/visioncraft_media_test`,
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

function createMockStorage({
  failUploadOnCall = null,
  failDestroy = false,
  configured = true,
} = {}) {
  let uploadCalls = 0;
  const destroyed = [];

  return {
    get destroyed() {
      return destroyed;
    },
    get uploadCalls() {
      return uploadCalls;
    },
    getCloudinaryStatus: () => ({
      configured,
      uploadPresetConfigured: false,
      folder: 'visioncraft',
    }),
    async uploadImageBuffer({ buffer, userId, format }) {
      uploadCalls += 1;
      if (failUploadOnCall && uploadCalls === failUploadOnCall) {
        throw new Error('Simulated Cloudinary upload failure');
      }
      const publicId = `visioncraft/users/${userId}/originals/mock_${uploadCalls}`;
      return {
        publicId,
        secureUrl: `https://res.cloudinary.com/demo/image/upload/${publicId}.${format}`,
        thumbnailUrl: `https://res.cloudinary.com/demo/image/upload/w_480,h_360,c_fill/${publicId}.${format}`,
        previewUrl: `https://res.cloudinary.com/demo/image/upload/w_1400,c_limit/${publicId}.${format}`,
        folder: `visioncraft/users/${userId}/originals`,
        resourceType: 'image',
        format,
        bytes: buffer.length,
        width: 1200,
        height: 800,
      };
    },
    async destroyImage(publicId) {
      if (failDestroy) {
        throw new Error('Simulated Cloudinary destroy failure');
      }
      destroyed.push(publicId);
      return { result: 'ok' };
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

describe('Media Library, Cloudinary adapter, security & reference integrity', () => {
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
    userA = await registerUser(app, 'Alice Media', 'alice.media@yopmail.com');
    userB = await registerUser(app, 'Bob Media', 'bob.media@yopmail.com');
  });

  describe('File signature & filename sanitization', () => {
    it('detects JPEG, PNG, WebP, and AVIF and blocks SVG/HTML/arbitrary payloads', () => {
      assert.deepEqual(detectImageSignature(JPEG_BUF), { format: 'jpg', mimeType: 'image/jpeg' });
      assert.deepEqual(detectImageSignature(PNG_BUF), { format: 'png', mimeType: 'image/png' });
      assert.deepEqual(detectImageSignature(WEBP_BUF), { format: 'webp', mimeType: 'image/webp' });
      assert.deepEqual(detectImageSignature(AVIF_BUF), { format: 'avif', mimeType: 'image/avif' });
      assert.equal(detectImageSignature(SVG_BUF), null);
      assert.equal(detectImageSignature(Buffer.from('<html>bad</html>')), null);
      assert.equal(detectImageSignature(Buffer.from('short')), null);
    });

    it('sanitizes path traversal and unsafe characters from filenames', () => {
      assert.equal(sanitizeOriginalFilename('../../etc/passwd.png'), 'passwd.png');
      assert.equal(sanitizeOriginalFilename('..\\secret\\my*photo?.jpg'), 'my-photo-.jpg');
    });
  });

  describe('Upload service & API security', () => {
    it('rejects unauthenticated uploads, missing files, unsupported MIME, and disguised SVG', async () => {
      const noAuth = await request(app).post('/api/v1/media/upload');
      assert.equal(noAuth.status, 401);

      const empty = await request(app)
        .post('/api/v1/media/upload')
        .set('Authorization', `Bearer ${userA.token}`);
      assert.equal(empty.status, 422);

      const badMime = await request(app)
        .post('/api/v1/media/upload')
        .set('Authorization', `Bearer ${userA.token}`)
        .attach('files', SVG_BUF, { filename: 'evil.svg', contentType: 'image/svg+xml' });
      assert.equal(badMime.status, 422);

      // Browser spoofs image/png header on an SVG payload -> magic-byte check catches it!
      const spoofed = await request(app)
        .post('/api/v1/media/upload')
        .set('Authorization', `Bearer ${userA.token}`)
        .attach('files', SVG_BUF, { filename: 'sneaky.png', contentType: 'image/png' });
      assert.equal(spoofed.status, 422);
    });

    it('uploads single/multiple images, detects duplicates, and handles unconfigured/failing Cloudinary with rollback', async () => {
      const unconfiguredStorage = createMockStorage({ configured: false });
      await assert.rejects(
        () =>
          uploadMediaAssets({
            ownerId: userA.user._id,
            files: [{ buffer: PNG_BUF, originalname: 'a.png', size: PNG_BUF.length }],
            storage: unconfiguredStorage,
          }),
        (err) => err.statusCode === 503
      );

      // Partial batch failure rolls back earlier uploaded Cloudinary file AND DB records
      const failingStorage = createMockStorage({ failUploadOnCall: 2 });
      await assert.rejects(() =>
        uploadMediaAssets({
          ownerId: userA.user._id,
          files: [
            { buffer: PNG_BUF, originalname: 'first.png', size: PNG_BUF.length },
            { buffer: JPEG_BUF, originalname: 'second.jpg', size: JPEG_BUF.length },
          ],
          storage: failingStorage,
        })
      );
      assert.equal(failingStorage.destroyed.length, 1);
      assert.equal(await MediaAsset.countDocuments({ owner: userA.user._id }), 0);

      // Successful multi-upload + duplicate detection
      const okStorage = createMockStorage();
      const firstUpload = await uploadMediaAssets({
        ownerId: userA.user._id,
        files: [
          { buffer: PNG_BUF, originalname: 'studio_desk.png', size: PNG_BUF.length },
          { buffer: WEBP_BUF, originalname: 'kyoto.webp', size: WEBP_BUF.length },
        ],
        storage: okStorage,
      });
      assert.equal(firstUpload.createdCount, 2);
      assert.equal(firstUpload.duplicateCount, 0);

      const dupUpload = await uploadMediaAssets({
        ownerId: userA.user._id,
        files: [{ buffer: PNG_BUF, originalname: 'studio_desk_copy.png', size: PNG_BUF.length }],
        storage: okStorage,
      });
      assert.equal(dupUpload.createdCount, 0);
      assert.equal(dupUpload.duplicateCount, 1);
      assert.equal(okStorage.uploadCalls, 2); // did NOT re-upload duplicate bytes
    });
  });

  describe('List, search, filter, sort, stats, metadata & cross-user isolation', () => {
    it('supports filtering, sorting, pagination, stats, metadata updates, and blocks cross-user access', async () => {
      const storage = createMockStorage();
      const uploaded = await uploadMediaAssets({
        ownerId: userA.user._id,
        files: [
          { buffer: PNG_BUF, originalname: 'alpha.png', size: PNG_BUF.length },
          { buffer: JPEG_BUF, originalname: 'beta.jpg', size: JPEG_BUF.length },
          { buffer: WEBP_BUF, originalname: 'gamma.webp', size: WEBP_BUF.length },
        ],
        storage,
      });

      const [a1, a2] = uploaded.items;

      // Metadata update normalizes/dedupes tags and updates displayName/altText/isFavorite
      const patchRes = await request(app)
        .patch(`/api/v1/media/${a1._id}`)
        .set('Authorization', `Bearer ${userA.token}`)
        .send({
          displayName: 'Morning Studio',
          altText: 'Warm morning sunlight on desk',
          tags: ['Workspace', 'workspace', 'Calm'],
          isFavorite: true,
        });
      assert.equal(patchRes.status, 200);
      assert.equal(patchRes.body.data.asset.displayName, 'Morning Studio');
      assert.deepEqual(patchRes.body.data.asset.tags, ['workspace', 'calm']);
      assert.equal(patchRes.body.data.asset.isFavorite, true);

      // Reject protected fields
      const massRes = await request(app)
        .patch(`/api/v1/media/${a1._id}`)
        .set('Authorization', `Bearer ${userA.token}`)
        .send({ publicId: 'hacked', owner: userB.user._id });
      assert.equal(massRes.status, 422);

      // Cross-user access & update rejected
      const crossGet = await request(app)
        .get(`/api/v1/media/${a1._id}`)
        .set('Authorization', `Bearer ${userB.token}`);
      assert.equal(crossGet.status, 404);

      const crossPatch = await request(app)
        .patch(`/api/v1/media/${a1._id}`)
        .set('Authorization', `Bearer ${userB.token}`)
        .send({ isFavorite: false });
      assert.equal(crossPatch.status, 404);

      // Search, filter by favorite & format, sort, paginate
      const searchRes = await request(app)
        .get(
          '/api/v1/media?search=Morning&isFavorite=true&format=png&sort=name_asc&page=1&limit=10'
        )
        .set('Authorization', `Bearer ${userA.token}`);
      assert.equal(searchRes.status, 200);
      assert.equal(searchRes.body.data.items.length, 1);
      assert.equal(searchRes.body.data.items[0]._id, String(a1._id));

      // Tag filter
      const tagRes = await request(app)
        .get('/api/v1/media?tags=calm')
        .set('Authorization', `Bearer ${userA.token}`);
      assert.equal(tagRes.body.data.items.length, 1);

      // Stats isolation
      const statsA = await request(app)
        .get('/api/v1/media/stats')
        .set('Authorization', `Bearer ${userA.token}`);
      assert.equal(statsA.body.data.stats.totalAssets, 3);
      assert.equal(statsA.body.data.stats.favoriteCount, 1);
      assert.equal(statsA.body.data.stats.uploadedCount, 3);

      const statsB = await request(app)
        .get('/api/v1/media/stats')
        .set('Authorization', `Bearer ${userB.token}`);
      assert.equal(statsB.body.data.stats.totalAssets, 0);

      // User B listing never sees User A's assets
      const listB = await request(app)
        .get('/api/v1/media')
        .set('Authorization', `Bearer ${userB.token}`);
      assert.equal(listB.body.data.items.length, 0);

      assert.ok(a2);
    });
  });

  describe('Asset references, safe deletion & bulk delete', () => {
    it('attaches assets across multiple boards, blocks unsafe deletes, handles force delete & Cloudinary failures', async () => {
      const storage = createMockStorage();
      const uploaded = await uploadMediaAssets({
        ownerId: userA.user._id,
        files: [
          { buffer: PNG_BUF, originalname: 'shared.png', size: PNG_BUF.length },
          { buffer: JPEG_BUF, originalname: 'unused.jpg', size: JPEG_BUF.length },
        ],
        storage,
      });
      const [sharedAsset, unusedAsset] = uploaded.items;

      // Create two boards & themes for User A
      const board1 = await VisionBoard.create({ owner: userA.user._id, title: 'Board 1' });
      const board2 = await VisionBoard.create({ owner: userA.user._id, title: 'Board 2' });
      const theme1 = await VisionTheme.create({
        board: board1._id,
        owner: userA.user._id,
        name: 'Career Theme',
        slug: 'career-theme',
        category: 'Career',
      });
      const theme2 = await VisionTheme.create({
        board: board2._id,
        owner: userA.user._id,
        name: 'Travel Theme',
        slug: 'travel-theme',
        category: 'Travel',
      });

      // Reuse same asset on both themes
      await attachAssetsToTheme({
        boardId: board1._id,
        themeId: theme1._id,
        ownerId: userA.user._id,
        assetIds: [sharedAsset._id],
      });
      await attachAssetsToTheme({
        boardId: board2._id,
        themeId: theme2._id,
        ownerId: userA.user._id,
        assetIds: [sharedAsset._id],
      });

      // User B cannot attach User A's asset
      const boardB = await VisionBoard.create({ owner: userB.user._id, title: 'Bob Board' });
      const themeB = await VisionTheme.create({
        board: boardB._id,
        owner: userB.user._id,
        name: 'Bob Theme',
        slug: 'bob-theme',
        category: 'Career',
      });
      await assert.rejects(
        () =>
          attachAssetsToTheme({
            boardId: boardB._id,
            themeId: themeB._id,
            ownerId: userB.user._id,
            assetIds: [sharedAsset._id],
          }),
        (err) => err.statusCode === 404
      );

      // Bulk delete reports mixed deleted vs blocked clearly
      const bulkResult = await bulkDeleteMediaAssets({
        assetIds: [sharedAsset._id, unusedAsset._id],
        ownerId: userA.user._id,
        force: false,
        storage,
      });
      assert.deepEqual(bulkResult.deleted, [String(unusedAsset._id)]);
      assert.equal(bulkResult.blocked.length, 1);
      assert.equal(bulkResult.blocked[0].assetId, String(sharedAsset._id));

      // Referenced asset delete blocked without force
      await assert.rejects(
        () =>
          deleteMediaAsset({
            assetId: sharedAsset._id,
            ownerId: userA.user._id,
            force: false,
            storage,
          }),
        (err) => err.statusCode === 409
      );

      // Detach from board1, keep on board2; original MediaAsset still exists
      await detachAssetFromTheme({
        boardId: board1._id,
        themeId: theme1._id,
        assetId: sharedAsset._id,
        ownerId: userA.user._id,
      });
      assert.ok(await MediaAsset.findById(sharedAsset._id));

      // Cloudinary delete failure marks record pending_cleanup instead of silently losing it
      const failDestroyStorage = createMockStorage({ failDestroy: true });
      await assert.rejects(
        () =>
          deleteMediaAsset({
            assetId: sharedAsset._id,
            ownerId: userA.user._id,
            force: true,
            storage: failDestroyStorage,
          }),
        (err) => err.statusCode === 503
      );
      const flagged = await MediaAsset.findById(sharedAsset._id);
      assert.equal(flagged.deleteStatus, 'pending_cleanup');

      // Retrying force delete once Cloudinary recovers succeeds and cleans references
      const okForce = await deleteMediaAsset({
        assetId: sharedAsset._id,
        ownerId: userA.user._id,
        force: true,
        storage,
      });
      assert.equal(okForce.deleted, true);
      assert.equal(okForce.detached.updatedThemes, 1);
      assert.equal(await MediaAsset.findById(sharedAsset._id), null);
    });
  });
});

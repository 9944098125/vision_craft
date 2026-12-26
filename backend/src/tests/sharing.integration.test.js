import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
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
import { hashToken } from '../utils/crypto.js';

function findFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close((error) => (error ? reject(error) : resolve(port)));
    });
    server.once('error', reject);
  });
}

async function startIsolatedMongod() {
  const dbDir = fs.mkdtempSync(path.join(os.tmpdir(), 'visioncraft-sharing-mongo-'));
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
    proc.once('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
    check();
  });
  return {
    uri: `mongodb://127.0.0.1:${port}/visioncraft_sharing_test`,
    async stop() {
      if (proc.exitCode === null && !proc.killed) {
        await new Promise((resolve) => {
          proc.once('exit', resolve);
          proc.kill('SIGTERM');
        });
      }
      fs.rmSync(dbDir, { recursive: true, force: true });
    },
  };
}

async function register(app, name, email) {
  const response = await request(app).post('/api/v1/auth/register').send({
    name,
    email,
    password: 'Password123',
    confirmPassword: 'Password123',
  });
  assert.equal(response.status, 201);
  return { user: response.body.data.user, token: response.body.data.accessToken };
}

describe('Private-by-default board sharing, password access, and public DTOs', () => {
  let mongo;
  let app;
  let owner;
  let other;
  let board;

  before(async () => {
    mongo = await startIsolatedMongod();
    assert.equal((await connectDatabase(mongo.uri)).connected, true);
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
    owner = await register(app, 'Share Owner', 'share-owner@example.test');
    other = await register(app, 'Other User', 'share-other@example.test');
    const created = await request(app)
      .post('/api/v1/boards')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ title: 'A private board', description: 'Owner supplied public copy' });
    assert.equal(created.status, 201);
    board = created.body.data.board;
    assert.equal(board.visibility, 'private');
  });

  after(async () => {
    await disconnectDatabase();
    await mongo?.stop();
  });

  it('creates unlisted links with hashed random tokens, hides them from owner APIs, and serves a minimal read-only DTO', async () => {
    const created = await request(app)
      .post(`/api/v1/boards/${board._id}/shares`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ accessMode: 'unlisted', expiration: '7d', label: 'Family' });
    assert.equal(created.status, 201);
    const { token, share } = created.body.data;
    assert.match(token, /^[A-Za-z0-9_-]{43}$/);
    assert.equal(share.status, 'active');
    assert.equal(share.accessMode, 'unlisted');
    const stored = await BoardShare.findById(share.id).select('+tokenHash +passwordHash').lean();
    assert.equal(stored.tokenHash, hashToken(token));
    assert.notEqual(stored.tokenHash, token);
    assert.equal(stored.passwordHash, null);

    const listed = await request(app)
      .get(`/api/v1/boards/${board._id}/shares`)
      .set('Authorization', `Bearer ${owner.token}`);
    assert.equal(listed.status, 200);
    assert.equal(JSON.stringify(listed.body).includes(token), false);
    assert.equal(JSON.stringify(listed.body).includes('tokenHash'), false);
    assert.equal(JSON.stringify(listed.body).includes('passwordHash'), false);

    const opened = await request(app).get(`/api/v1/public/shares/${token}`);
    assert.equal(opened.status, 200);
    assert.equal(opened.headers['cache-control'], 'private, no-store, max-age=0');
    assert.equal(opened.headers['x-robots-tag'], 'noindex, nofollow, noarchive');
    assert.equal(opened.body.data.board.title, 'A private board');
    assert.equal(opened.body.data.board.description, 'Owner supplied public copy');
    assert.equal(opened.body.data.board.owner, undefined);
    assert.equal(opened.body.data.board.discovery, undefined);
    assert.equal(opened.body.data.board.revisions, undefined);
    assert.equal(opened.body.data.board._id, undefined);
  });

  it('password-protects links, gives generic failures, and rejects writes with the temporary access credential', async () => {
    const created = await request(app)
      .post(`/api/v1/boards/${board._id}/shares`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ accessMode: 'unlisted', expiration: '24h', password: 'PrivateBoard!2026' });
    assert.equal(created.status, 201);
    const { token, share } = created.body.data;
    const stored = await BoardShare.findById(share.id).select('+passwordHash');
    assert.ok(stored.passwordHash?.startsWith('$2'));
    assert.equal(stored.passwordHash.includes('PrivateBoard!2026'), false);

    const locked = await request(app).get(`/api/v1/public/shares/${token}`);
    assert.equal(locked.body.data.passwordRequired, true);
    assert.equal(locked.body.data.board, null);
    const wrong = await request(app)
      .post(`/api/v1/public/shares/${token}/verify-password`)
      .send({ password: 'wrong password' });
    assert.equal(wrong.status, 401);
    assert.equal(wrong.body.message, 'Incorrect password.');
    const verified = await request(app)
      .post(`/api/v1/public/shares/${token}/verify-password`)
      .send({ password: 'PrivateBoard!2026' });
    assert.equal(verified.status, 200);
    const accessToken = verified.body.data.accessToken;
    const opened = await request(app)
      .get(`/api/v1/public/shares/${token}`)
      .set('X-Board-Share-Access', accessToken);
    assert.equal(opened.body.data.passwordRequired, false);
    assert.equal(opened.body.data.board.title, 'A private board');
    const mutation = await request(app)
      .post(`/api/v1/boards/${board._id}/themes`)
      .set('X-Board-Share-Access', accessToken)
      .send({ name: 'No write', category: 'career', targetYear: 2027 });
    assert.equal(mutation.status, 401);
  });

  it('returns only media referenced by the shared board and rate-limits password attempts', async () => {
    const referencedAsset = await MediaAsset.create({
      owner: owner.user._id,
      originalName: 'shared.png',
      secureUrl: 'https://res.cloudinary.com/demo/image/upload/shared.png',
      previewUrl: 'https://res.cloudinary.com/demo/image/upload/shared-preview.png',
      format: 'png',
      mimeType: 'image/png',
      size: 10,
      dimensions: { width: 1, height: 1 },
      source: 'upload',
    });
    const unrelatedAsset = await MediaAsset.create({
      owner: owner.user._id,
      originalName: 'private-library-item.png',
      secureUrl: 'https://res.cloudinary.com/demo/image/upload/not-shared.png',
      format: 'png',
      mimeType: 'image/png',
      size: 10,
      dimensions: { width: 1, height: 1 },
      source: 'upload',
    });
    await VisionBoard.updateOne(
      { _id: board._id, owner: owner.user._id },
      {
        $set: {
          elements: [
            {
              id: 'public-image',
              type: 'image',
              x: 20,
              y: 20,
              width: 220,
              height: 160,
              assetId: referencedAsset._id,
              content: { alt: 'Only this image is shared' },
            },
          ],
        },
      }
    );
    const created = await request(app)
      .post(`/api/v1/boards/${board._id}/shares`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ accessMode: 'unlisted', password: 'ReferencedAsset!42' });
    const token = created.body.data.token;
    const locked = await request(app).get(`/api/v1/public/shares/${token}`);
    assert.equal(locked.body.data.board, null);
    const verified = await request(app)
      .post(`/api/v1/public/shares/${token}/verify-password`)
      .send({ password: 'ReferencedAsset!42' });
    const opened = await request(app)
      .get(`/api/v1/public/shares/${token}`)
      .set('X-Board-Share-Access', verified.body.data.accessToken);
    const publicJson = JSON.stringify(opened.body.data);
    assert.match(publicJson, /shared-preview\.png/);
    assert.equal(publicJson.includes(String(referencedAsset._id)), false);
    assert.equal(publicJson.includes(String(unrelatedAsset._id)), false);
    assert.equal(publicJson.includes('not-shared.png'), false);

    const limitedApp = createApp({ enableRateLimit: true });
    const attempts = [];
    for (let index = 0; index < 9; index += 1) {
      attempts.push(
        await request(limitedApp)
          .post(`/api/v1/public/shares/${token}/verify-password`)
          .send({ password: 'wrong password' })
      );
    }
    assert.equal(
      attempts.slice(0, 8).every((response) => response.status === 401),
      true
    );
    assert.equal(attempts[8].status, 429);
  });

  it('enforces ownership, explicit publishing, privacy revocation, expiration, regeneration, and invalid-token rejection', async () => {
    const unauthenticated = await request(app).get(`/api/v1/boards/${board._id}/shares`);
    assert.equal(unauthenticated.status, 401);
    const unconfirmedPublic = await request(app)
      .post(`/api/v1/boards/${board._id}/shares`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ accessMode: 'public' });
    assert.equal(unconfirmedPublic.status, 422);
    const created = await request(app)
      .post(`/api/v1/boards/${board._id}/shares`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ accessMode: 'unlisted', expiration: 'none' });
    const original = created.body.data;
    const forbiddenOwner = await request(app)
      .delete(`/api/v1/boards/${board._id}/shares/${original.share.id}`)
      .set('Authorization', `Bearer ${other.token}`);
    assert.equal(forbiddenOwner.status, 404);

    const regenerated = await request(app)
      .post(`/api/v1/boards/${board._id}/shares/${original.share.id}/regenerate`)
      .set('Authorization', `Bearer ${owner.token}`);
    assert.equal(regenerated.status, 200);
    assert.notEqual(regenerated.body.data.token, original.token);
    assert.equal((await request(app).get(`/api/v1/public/shares/${original.token}`)).status, 404);
    assert.equal(
      (await request(app).get(`/api/v1/public/shares/${regenerated.body.data.token}`)).status,
      200
    );

    const published = await request(app)
      .patch(`/api/v1/boards/${board._id}/privacy`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ mode: 'public', confirmPublic: true });
    assert.equal(published.status, 200);
    assert.equal(published.body.data.privacy, 'public');
    assert.equal(
      (await request(app).get(`/api/v1/public/shares/${published.body.data.token}`)).status,
      200
    );
    const privateAgain = await request(app)
      .patch(`/api/v1/boards/${board._id}/privacy`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ mode: 'private' });
    assert.equal(privateAgain.status, 200);
    assert.equal(
      (await request(app).get(`/api/v1/public/shares/${published.body.data.token}`)).status,
      404
    );

    const expired = await request(app)
      .post(`/api/v1/boards/${board._id}/shares`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ accessMode: 'unlisted', expiration: '24h' });
    await BoardShare.updateOne(
      { _id: expired.body.data.share.id },
      { $set: { expiresAt: new Date(Date.now() - 1000) } }
    );
    assert.equal(
      (await request(app).get(`/api/v1/public/shares/${expired.body.data.token}`)).status,
      404
    );
    const badToken = await request(app).get(`/api/v1/public/shares/not-a-valid-share-token`);
    assert.equal(badToken.status, 422);
  });
});

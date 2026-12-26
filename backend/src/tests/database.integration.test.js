import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../app.js';
import { checkDatabaseReadiness, connectDatabase, disconnectDatabase } from '../config/database.js';
import {
  AIUsage,
  BoardShare,
  MediaAsset,
  User,
  VisionBoard,
  VisionTheme,
} from '../models/index.js';
import { deleteMediaAssetSafely, softDeleteBoard } from '../services/dataIntegrityService.js';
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
  const dbDir = fs.mkdtempSync(path.join(os.tmpdir(), 'visioncraft-test-mongo-'));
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
    uri: `mongodb://127.0.0.1:${port}/visioncraft_isolated_test`,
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

describe('Database integration (isolated mongod)', () => {
  let mongo;
  const app = createApp({ enableRateLimit: false });

  before(async () => {
    mongo = await startIsolatedMongod();
    const result = await connectDatabase(mongo.uri);
    assert.equal(result.connected, true);

    await Promise.all([
      User.syncIndexes(),
      VisionBoard.syncIndexes(),
      VisionTheme.syncIndexes(),
      MediaAsset.syncIndexes(),
      BoardShare.syncIndexes(),
      AIUsage.syncIndexes(),
    ]);
  });

  after(async () => {
    await disconnectDatabase();
    await mongo?.stop();
  });

  it('reports readiness 200 when MongoDB is connected and ping succeeds', async () => {
    const readiness = await checkDatabaseReadiness();
    assert.equal(readiness.ready, true);

    const res = await request(app).get('/api/v1/health/ready');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.status, 'ready');
  });

  it('creates expected indexes on all collections', async () => {
    const [userIdx, boardIdx, themeIdx, mediaIdx, shareIdx, aiIdx] = await Promise.all([
      User.collection.indexes(),
      VisionBoard.collection.indexes(),
      VisionTheme.collection.indexes(),
      MediaAsset.collection.indexes(),
      BoardShare.collection.indexes(),
      AIUsage.collection.indexes(),
    ]);

    assert.ok(userIdx.some((i) => i.key.email === 1 && i.unique));
    assert.ok(boardIdx.some((i) => i.key.owner === 1 && i.key.updatedAt === -1));
    assert.ok(themeIdx.some((i) => i.key.board === 1 && i.key.position === 1));
    assert.ok(mediaIdx.some((i) => i.key.owner === 1 && i.key.createdAt === -1));
    assert.ok(shareIdx.some((i) => i.key.tokenHash === 1 && i.unique));
    assert.ok(shareIdx.some((i) => i.key.expiresAt === 1 && i.expireAfterSeconds === 0));
    assert.ok(aiIdx.some((i) => i.key.user === 1 && i.key.createdAt === -1));
  });

  it('enforces unique normalized email and hides passwordHash on query', async () => {
    await User.create({
      name: 'First User',
      email: 'Unique@VisionCraft.Local',
      passwordHash: 'hashed-value-1',
    });

    await assert.rejects(
      () =>
        User.create({
          name: 'Second User',
          email: 'unique@visioncraft.local',
          passwordHash: 'hashed-value-2',
        }),
      (err) => err.code === 11000
    );

    const found = await User.findOne({ email: 'unique@visioncraft.local' });
    assert.equal(found.passwordHash, undefined);
    assert.equal(found.toJSON().passwordHash, undefined);
  });

  it('persists relationships, safely soft-deletes boards, and cleans up media references', async () => {
    const user = await User.create({
      name: 'Creator',
      email: 'creator@visioncraft.local',
      passwordHash: 'hash',
    });

    const asset = await MediaAsset.create({
      owner: user._id,
      originalName: 'desk.png',
      publicId: 'visioncraft/test/desk',
      secureUrl: 'https://res.cloudinary.com/demo/image/upload/desk.png',
      format: 'png',
      mimeType: 'image/png',
      size: 50000,
      dimensions: { width: 1000, height: 700 },
      source: 'upload',
    });

    const board1 = await VisionBoard.create({
      owner: user._id,
      title: 'Board One',
      visibility: 'public',
      elements: [
        {
          id: 'img-1',
          type: 'image',
          x: 0,
          y: 0,
          width: 300,
          height: 200,
          assetId: asset._id,
        },
      ],
    });

    const board2 = await VisionBoard.create({
      owner: user._id,
      title: 'Board Two',
      elements: [
        {
          id: 'img-2',
          type: 'image',
          x: 10,
          y: 10,
          width: 200,
          height: 150,
          assetId: asset._id,
        },
      ],
    });

    const theme = await VisionTheme.create({
      board: board1._id,
      owner: user._id,
      name: 'Career Growth',
      slug: 'career-growth',
      category: 'Career',
      imageAssets: [asset._id],
    });

    const share = await BoardShare.create({
      board: board1._id,
      owner: user._id,
      tokenHash: hashToken(generateShareToken()),
      isActive: true,
    });

    // Soft delete board1 -> archives theme, revokes share, preserves reusable media asset
    const deleted = await softDeleteBoard({ boardId: board1._id, ownerId: user._id });
    assert.equal(deleted.board.status, 'deleted');
    assert.equal(deleted.board.visibility, 'private');
    assert.equal(deleted.archivedThemes, 1);
    assert.equal(deleted.revokedShares, 1);

    const refreshedTheme = await VisionTheme.findById(theme._id);
    const refreshedShare = await BoardShare.findById(share._id);
    const stillThereAsset = await MediaAsset.findById(asset._id);
    assert.equal(refreshedTheme.status, 'archived');
    assert.equal(refreshedShare.isActive, false);
    assert.ok(refreshedShare.revokedAt);
    assert.ok(stillThereAsset);

    // Deleting the asset clears references from board2 and theme cleanly
    const mediaRemoval = await deleteMediaAssetSafely({ assetId: asset._id, ownerId: user._id });
    assert.equal(mediaRemoval.updatedBoards, 2);
    assert.equal(mediaRemoval.updatedThemes, 1);

    const board2After = await VisionBoard.findById(board2._id);
    assert.equal(board2After.elements[0].assetId, null);
    assert.equal(board2After.elements[0].metadata.assetRemoved, true);

    const themeAfter = await VisionTheme.findById(theme._id);
    assert.equal(themeAfter.imageAssets.length, 0);
  });

  it('handles connection failure gracefully in non-production environments', async () => {
    await disconnectDatabase();
    assert.equal(mongoose.connection.readyState, 0);

    const res = await request(app).get('/api/v1/health/ready');
    assert.equal(res.status, 503);
    assert.equal(res.body.code, 'DATABASE_UNAVAILABLE');
  });
});

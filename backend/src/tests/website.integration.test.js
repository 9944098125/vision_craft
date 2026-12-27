import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';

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
  const dbDir = fs.mkdtempSync(path.join(os.tmpdir(), 'visioncraft-site-mongo-'));
  const port = await findFreePort();
  const proc = spawn(
    'mongod',
    ['--dbpath', dbDir, '--port', String(port), '--bind_ip', '127.0.0.1', '--quiet'],
    { stdio: ['ignore', 'ignore', 'pipe'] }
  );

  const uri = `mongodb://127.0.0.1:${port}/visioncraft_site_test`;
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
let boardAId;
let boardBId;

async function registerUser(email, name) {
  const res = await request(app).post('/api/v1/auth/register').send({
    name,
    email,
    password: 'StrongPassword!123',
    confirmPassword: 'StrongPassword!123',
  });
  return res.body.data.accessToken;
}

describe('Board-to-Website Converter API (Prompt 20)', () => {
  before(async () => {
    mongo = await startIsolatedMongod();
    await connectDatabase(mongo.uri);
    app = createApp({ enableRateLimit: false });
    rateLimitedApp = createApp({ enableRateLimit: true });

    tokenA = await registerUser('site-owner-a@yopmail.com', 'Owner A');
    tokenB = await registerUser('site-owner-b@yopmail.com', 'Owner B');

    const resA = await request(app)
      .post('/api/v1/boards')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        title: 'Career Growth Journey',
        description: 'Building a purposeful engineering career.',
        targetYear: 2027,
        elements: [
          {
            id: 'img-hero-1',
            type: 'image',
            x: 80,
            y: 80,
            width: 480,
            height: 320,
            rotation: 0,
            zIndex: 0,
            opacity: 1,
            content: {
              url: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
              alt: 'Sunlit workspace',
            },
            metadata: { label: 'Workspace' },
          },
          {
            id: 'img-hidden-note',
            type: 'image',
            x: 600,
            y: 80,
            width: 320,
            height: 240,
            rotation: 0,
            zIndex: 1,
            opacity: 1,
            content: {
              url: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
              alt: 'Notebook sketch',
            },
            metadata: { label: 'Sketch' },
          },
        ],
      });
    boardAId = resA.body.data.board._id;

    await request(app)
      .post(`/api/v1/boards/${boardAId}/themes`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Ship 2 SaaS Apps',
        category: 'Career',
        goalDescription: 'Build and launch production MERN apps.',
        measurableOutcome: '2 deployed apps with passing tests',
        affirmation: 'I build thoughtfully and consistently.',
        status: 'active',
      });

    const resB = await request(app)
      .post('/api/v1/boards')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ title: 'Travel Board B', targetYear: 2027 });
    boardBId = resB.body.data.board._id;
  });

  after(async () => {
    await disconnectDatabase();
    if (mongo) await mongo.stop();
  });

  it('requires auth and enforces ownership across create, read, update, publish, and unpublish', async () => {
    assert.equal(
      (await request(app).post(`/api/v1/boards/${boardAId}/website`).send({})).status,
      401
    );
    assert.equal((await request(app).get(`/api/v1/boards/${boardAId}/website`)).status, 401);

    // Create draft for board A
    const createRes = await request(app)
      .post(`/api/v1/boards/${boardAId}/website`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ slug: 'career-growth-site' });
    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.data.website.status, 'draft');
    assert.equal(createRes.body.data.website.slug, 'career-growth-site');
    assert.equal(createRes.body.data.website.publishedAt, null);
    assert.equal(createRes.headers['cache-control'], 'no-store');

    // Duplicate website config for same board rejected (409)
    const dupRes = await request(app)
      .post(`/api/v1/boards/${boardAId}/website`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({});
    assert.equal(dupRes.status, 409);

    // Slug uniqueness enforced (409)
    const slugConflict = await request(app)
      .post(`/api/v1/boards/${boardBId}/website`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ slug: 'career-growth-site' });
    assert.equal(slugConflict.status, 409);

    // Cross-user access blocked (404)
    assert.equal(
      (
        await request(app)
          .get(`/api/v1/boards/${boardAId}/website`)
          .set('Authorization', `Bearer ${tokenB}`)
      ).status,
      404
    );
    assert.equal(
      (
        await request(app)
          .patch(`/api/v1/boards/${boardAId}/website`)
          .set('Authorization', `Bearer ${tokenB}`)
          .send({ title: 'Hijack' })
      ).status,
      404
    );
    assert.equal(
      (
        await request(app)
          .post(`/api/v1/boards/${boardAId}/website/publish`)
          .set('Authorization', `Bearer ${tokenB}`)
          .send({ confirmPublic: true })
      ).status,
      404
    );
  });

  it('rejects invalid layout, sections, and unsafe javascript:/data: external links', async () => {
    const badLayout = await request(app)
      .patch(`/api/v1/boards/${boardAId}/website`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ layout: 'flash-3d' });
    assert.equal(badLayout.status, 422);

    const badSection = await request(app)
      .patch(`/api/v1/boards/${boardAId}/website`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        sections: [{ id: 's1', type: 'script', enabled: true, order: 0, title: 'Bad' }],
      });
    assert.equal(badSection.status, 422);

    const unsafeJsLink = await request(app)
      .patch(`/api/v1/boards/${boardAId}/website`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        imageNotes: [
          {
            id: 'n1',
            elementId: 'img-hero-1',
            title: 'XSS test',
            externalLink: 'javascript:alert(1)',
            visible: true,
          },
        ],
      });
    assert.equal(unsafeJsLink.status, 422);

    const unsafeDataLink = await request(app)
      .patch(`/api/v1/boards/${boardAId}/website`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        imageNotes: [
          {
            id: 'n1',
            elementId: 'img-hero-1',
            title: 'Data test',
            externalLink: 'data:text/html,<script>alert(1)</script>',
            visible: true,
          },
        ],
      });
    assert.equal(unsafeDataLink.status, 422);
  });

  it('updates config, blocks unpublished public reads, publishes only on confirmation, excludes private fields, and unpublishes cleanly', async () => {
    const updateRes = await request(app)
      .patch(`/api/v1/boards/${boardAId}/website`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        layout: 'portfolio',
        theme: { mode: 'dark', primaryColor: '#4F6D5A', fontPairing: 'editorial-classic' },
        sections: [
          {
            id: 'sec-hero',
            type: 'hero',
            enabled: true,
            order: 0,
            title: 'My Portfolio',
            description: 'Focus.',
          },
          {
            id: 'sec-about',
            type: 'about',
            enabled: false,
            order: 1,
            title: 'Secret Draft',
            description: 'Hidden.',
          },
          {
            id: 'sec-goals',
            type: 'goals',
            enabled: true,
            order: 2,
            title: 'Goals',
            description: '',
          },
          {
            id: 'sec-gallery',
            type: 'gallery',
            enabled: true,
            order: 3,
            title: 'Gallery',
            description: '',
          },
        ],
        imageNotes: [
          {
            id: 'note-visible',
            elementId: 'img-hero-1',
            title: 'My Dream Desk',
            description: 'Sunlight and clarity.',
            relatedGoal: 'Ship 2 SaaS Apps',
            externalLink: 'https://visioncraft.example.com',
            visible: true,
          },
          {
            id: 'note-hidden',
            elementId: 'img-hidden-note',
            title: 'Private Note Should Hide',
            description: 'Never expose this.',
            visible: false,
          },
        ],
      });
    assert.equal(updateRes.status, 200);

    // Unpublished site returns 404 publicly with no-store & noindex
    const unpubGet = await request(app).get('/api/v1/public/websites/career-growth-site');
    assert.equal(unpubGet.status, 404);
    assert.equal(unpubGet.headers['cache-control'], 'no-store');
    assert.match(unpubGet.headers['x-robots-tag'] || '', /noindex/i);

    // Publish requires confirmPublic: true
    const noConfirm = await request(app)
      .post(`/api/v1/boards/${boardAId}/website/publish`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ confirmPublic: false });
    assert.equal(noConfirm.status, 422);

    const pubRes = await request(app)
      .post(`/api/v1/boards/${boardAId}/website/publish`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ confirmPublic: true });
    assert.equal(pubRes.status, 200);
    assert.equal(pubRes.body.data.website.status, 'published');

    // Original board MUST remain private
    const boardRes = await request(app)
      .get(`/api/v1/boards/${boardAId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    assert.equal(boardRes.body.data.board.visibility, 'private');

    // Public read returns allowlisted DTO only
    const publicRes = await request(app).get('/api/v1/public/websites/career-growth-site');
    assert.equal(publicRes.status, 200);
    const pub = publicRes.body.data;
    assert.equal(pub.layout, 'portfolio');
    assert.equal(pub.ownerId, undefined);
    assert.equal(pub.boardId, undefined);
    assert.equal(JSON.stringify(pub).includes('site-owner-a@yopmail.com'), false);
    assert.equal(JSON.stringify(pub).includes('Secret Draft'), false);
    assert.equal(JSON.stringify(pub).includes('Private Note Should Hide'), false);
    assert.equal(pub.content.gallery[0].note.title, 'My Dream Desk');
    assert.equal(pub.content.gallery[1].note, null);

    // Public rate limiter responds 429 on bursts (>60/min)
    let saw429 = false;
    for (let i = 0; i < 65; i += 1) {
      const r = await request(rateLimitedApp).get('/api/v1/public/websites/career-growth-site');
      if (r.status === 429) {
        saw429 = true;
        break;
      }
    }
    assert.equal(saw429, true);

    // Unpublish disables public access immediately
    const unpubRes = await request(app)
      .post(`/api/v1/boards/${boardAId}/website/unpublish`)
      .set('Authorization', `Bearer ${tokenA}`);
    assert.equal(unpubRes.status, 200);
    assert.equal(unpubRes.body.data.website.status, 'draft');
    assert.equal(
      (await request(app).get('/api/v1/public/websites/career-growth-site')).status,
      404
    );
  });
});

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';
import { createApp } from '../app.js';
import { validate } from '../middleware/validate.js';
import { errorHandler } from '../middleware/errorHandler.js';
import {
  createBoardBodySchema,
  idParamSchema,
  paginationQuerySchema,
} from '../validators/index.js';
import { buildPaginationResult, parsePagination } from '../utils/pagination.js';

describe('API integration and validation foundation', () => {
  const app = createApp({ bodyLimit: '1kb', enableRateLimit: false });

  it('GET /api/v1/health returns the standard success envelope', async () => {
    const res = await request(app).get('/api/v1/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(typeof res.body.message, 'string');
    assert.equal(res.body.data.service, 'visioncraft-api');
    assert.ok(res.body.meta);
  });

  it('GET /api/v1/health/ready returns 503 when database is not connected', async () => {
    const res = await request(app).get('/api/v1/health/ready');
    assert.equal(res.status, 503);
    assert.equal(res.body.success, false);
    assert.equal(res.body.code, 'DATABASE_UNAVAILABLE');
    assert.ok(Array.isArray(res.body.errors));
  });

  it('returns 404 standard error envelope for unknown routes', async () => {
    const res = await request(app).get('/api/v1/does-not-exist');
    assert.equal(res.status, 404);
    assert.equal(res.body.success, false);
    assert.equal(res.body.code, 'NOT_FOUND');
    assert.ok(Array.isArray(res.body.errors));
  });

  it('rejects oversized JSON request payloads with 413', async () => {
    const hugeBody = { payload: 'x'.repeat(3000) };
    const res = await request(app).post('/api/v1/health').send(hugeBody);
    assert.equal(res.status, 413);
    assert.equal(res.body.success, false);
    assert.equal(res.body.code, 'PAYLOAD_TOO_LARGE');
  });

  it('rejects invalid body, query params, and ObjectId params via Zod validate middleware', async () => {
    const testApp = express();
    testApp.use(express.json());
    testApp.post(
      '/boards/:id',
      validate({
        params: idParamSchema('id'),
        query: paginationQuerySchema,
        body: createBoardBodySchema,
      }),
      (req, res) => res.json({ ok: true, body: req.body })
    );
    testApp.use(errorHandler);

    const res = await request(testApp)
      .post('/boards/not-an-object-id?page=0&limit=500')
      .send({ title: '', opacity: 9 });

    assert.equal(res.status, 422);
    assert.equal(res.body.success, false);
    assert.equal(res.body.code, 'VALIDATION_ERROR');
    assert.ok(res.body.errors.some((e) => e.location === 'params'));
    assert.ok(res.body.errors.some((e) => e.location === 'query'));
    assert.ok(res.body.errors.some((e) => e.location === 'body'));
  });

  it('computes pagination metadata accurately', () => {
    const parsed = parsePagination({ page: '2', limit: '10' });
    assert.deepEqual(parsed, { page: 2, limit: 10, skip: 10 });

    const meta = buildPaginationResult({
      items: ['a', 'b'],
      page: 2,
      limit: 10,
      totalItems: 25,
    });
    assert.equal(meta.totalPages, 3);
    assert.equal(meta.hasNextPage, true);
    assert.equal(meta.hasPreviousPage, true);
  });
});

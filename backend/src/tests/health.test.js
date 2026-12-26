import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../app.js';

describe('Health and API envelope foundation', () => {
  const app = createApp();

  it('GET /api/v1/health returns the standard success envelope', async () => {
    const response = await request(app).get('/api/v1/health');

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.equal(typeof response.body.message, 'string');
    assert.equal(response.body.data.service, 'visioncraft-api');
    assert.equal(response.body.data.version, 'v1');
    assert.equal(response.body.data.status, 'ok');
    assert.ok(response.body.data.integrations);
    assert.ok(response.body.meta);
  });

  it('GET /api/v1/nonexistent returns 404 in the standard error envelope', async () => {
    const response = await request(app).get('/api/v1/nonexistent');

    assert.equal(response.status, 404);
    assert.equal(response.body.success, false);
    assert.equal(typeof response.body.message, 'string');
    assert.ok(Array.isArray(response.body.errors));
  });
});

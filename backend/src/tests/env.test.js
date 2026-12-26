import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { loadEnv } from '../config/env.js';

describe('Environment configuration validation', () => {
  it('loads safely in development without external secrets', () => {
    const config = loadEnv({
      NODE_ENV: 'development',
      PORT: '5000',
      MONGODB_URI: '',
      AI_ENABLED: 'false',
    });

    assert.equal(config.PORT, 5000);
    assert.equal(config.MAX_UPLOAD_SIZE_MB, 10);
    assert.equal(config.maxUploadSizeBytes, 10 * 1024 * 1024);
    assert.equal(config.integrations.mongodbConfigured, false);
    assert.equal(config.integrations.cloudinaryConfigured, false);
    assert.equal(config.integrations.aiTextConfigured, false);
    assert.equal(config.warnings.length, 3);
  });

  it('recognizes Cloudinary, OpenRouter, and CLIENT_URL fallback accurately', () => {
    const config = loadEnv({
      NODE_ENV: 'development',
      PORT: '5000',
      CLIENT_URL: 'http://localhost:3000',
      CLOUDINARY_CLOUD_NAME: 'demo-cloud',
      CLOUDINARY_UPLOAD_PRESET: 'demo-preset',
      CLOUDINARY_API_KEY: '123456',
      CLOUDINARY_SECRET: 'demo-secret',
      AI_ENABLED: 'false',
      AI_PROVIDER: 'openrouter',
      OPEN_ROUTER_API_KEY: 'sk-or-test-key',
      MAX_UPLOAD_SIZE_MB: '15',
    });

    assert.equal(config.integrations.cloudinaryConfigured, true);
    assert.equal(config.CLOUDINARY_UPLOAD_PRESET, 'demo-preset');
    assert.equal(config.integrations.aiTextConfigured, false);
    assert.equal(config.MAX_UPLOAD_SIZE_MB, 15);
    assert.deepEqual(config.clientOrigins, ['http://localhost:3000']);
  });

  it('throws clearly in production when required variables are missing', () => {
    assert.throws(
      () =>
        loadEnv({
          NODE_ENV: 'production',
          PORT: '5000',
        }),
      /Missing required production environment variables/
    );
  });

  it('accepts valid production configuration with optional AI disabled', () => {
    const config = loadEnv({
      NODE_ENV: 'production',
      PORT: '8080',
      MONGODB_URI: 'mongodb+srv://user:pass@cluster.example.net/visioncraft',
      JWT_ACCESS_SECRET: 'access-secret-placeholder',
      JWT_REFRESH_SECRET: 'refresh-secret-placeholder',
      CLIENT_ORIGIN: 'https://visioncraft.example.com',
      AI_ENABLED: 'false',
    });

    assert.equal(config.isProduction, true);
    assert.equal(config.PORT, 8080);
    assert.equal(config.COOKIE_SAME_SITE, 'none');
    assert.equal(config.cookieSecure, true);
    assert.equal(config.integrations.mongodbConfigured, true);
    assert.equal(config.integrations.aiTextConfigured, false);
    assert.deepEqual(config.clientOrigins, ['https://visioncraft.example.com']);
  });

  it('keeps refresh cookies same-site by default in local development', () => {
    const config = loadEnv({
      NODE_ENV: 'development',
      AI_ENABLED: 'false',
    });

    assert.equal(config.COOKIE_SAME_SITE, 'lax');
    assert.equal(config.cookieSecure, false);
  });

  it('rejects wildcard credentialed CORS origins in production', () => {
    assert.throws(
      () =>
        loadEnv({
          NODE_ENV: 'production',
          PORT: '8080',
          MONGODB_URI: 'mongodb+srv://user:pass@cluster.example.net/visioncraft',
          JWT_ACCESS_SECRET: 'access-secret-placeholder',
          JWT_REFRESH_SECRET: 'refresh-secret-placeholder',
          CLIENT_ORIGIN: '*',
        }),
      /CLIENT_ORIGIN cannot use a wildcard/
    );
  });
});

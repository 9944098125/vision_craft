import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import {
  AIUsage,
  BoardShare,
  MediaAsset,
  User,
  VisionBoard,
  VisionTheme,
} from '../models/index.js';
import { THEME_CATEGORIES } from '../constants/domain.js';
import { generateShareToken, hashToken } from '../utils/crypto.js';

const fakeId = () => new mongoose.Types.ObjectId();

async function getValidationError(document) {
  try {
    await document.validate();
    return null;
  } catch (error) {
    return error;
  }
}

describe('User model validation', () => {
  it('applies defaults and normalizes email', async () => {
    const user = new User({
      name: '  Maya Patel  ',
      email: '  MAYA@Example.COM  ',
      passwordHash: '$2a$10$hashedpasswordvalue1234567890',
    });

    await user.validate();
    assert.equal(user.name, 'Maya Patel');
    assert.equal(user.email, 'maya@example.com');
    assert.equal(user.role, 'user');
    assert.equal(user.status, 'active');
    assert.equal(user.emailVerified, false);
    assert.equal(user.preferences.defaultTargetYear, 2027);
    assert.equal(user.preferences.defaultBoardVisibility, 'private');
  });

  it('rejects invalid email and role enums', async () => {
    const user = new User({
      name: 'Test',
      email: 'not-an-email',
      passwordHash: 'hash',
      role: 'superowner',
    });
    const error = await getValidationError(user);
    assert.ok(error?.errors?.email);
    assert.ok(error?.errors?.role);
  });

  it('never exposes passwordHash via toJSON or toObject', () => {
    const user = new User({
      name: 'Maya',
      email: 'maya@example.com',
      passwordHash: 'super-secret-hash',
    });
    assert.equal(user.toJSON().passwordHash, undefined);
    assert.equal(user.toObject().passwordHash, undefined);
  });
});

describe('VisionBoard model validation', () => {
  it('creates a valid board with structured embedded elements and defaults', async () => {
    const board = new VisionBoard({
      owner: fakeId(),
      title: '2027 Clarity',
      elements: [
        {
          id: 'el-1',
          type: 'image',
          x: 24,
          y: 48,
          width: 320,
          height: 240,
          rotation: -2,
          zIndex: 1,
          opacity: 0.95,
          content: { caption: 'Morning studio', url: 'https://example.com/a.jpg' },
        },
        {
          id: 'el-2',
          type: 'text',
          x: 24,
          y: 310,
          width: 400,
          height: 60,
          content: { text: 'Focus on what matters' },
          styles: { fontFamily: 'Poppins', fontSize: 28, fontWeight: 800 },
        },
      ],
    });

    await board.validate();
    assert.equal(board.targetYear, 2027);
    assert.equal(board.visibility, 'private');
    assert.equal(board.status, 'active');
    assert.equal(board.revision, 1);
    assert.equal(board.elements.length, 2);
  });

  it('rejects invalid element types, dimensions, and opacity', async () => {
    const invalidBoard = new VisionBoard({
      owner: fakeId(),
      title: 'Invalid Board',
      elements: [
        {
          id: 'el-bad',
          type: 'unknown-type',
          x: 0,
          y: 0,
          width: -50,
          height: 0,
          opacity: 1.8,
        },
      ],
    });

    const err = await getValidationError(invalidBoard);
    assert.ok(err);
    assert.ok(err.errors['elements.0.type']);
    assert.ok(err.errors['elements.0.width']);
    assert.ok(err.errors['elements.0.height']);
    assert.ok(err.errors['elements.0.opacity']);
  });

  it('rejects duplicate element ids on the same board', async () => {
    const dupBoard = new VisionBoard({
      owner: fakeId(),
      title: 'Duplicate Element IDs',
      elements: [
        { id: 'dup', type: 'text', x: 0, y: 0, width: 100, height: 40 },
        { id: 'dup', type: 'text', x: 20, y: 20, width: 100, height: 40 },
      ],
    });

    const err = await getValidationError(dupBoard);
    assert.ok(err?.errors?.elements);
  });
});

describe('VisionTheme model validation', () => {
  it('accepts all 12 supported categories', async () => {
    assert.equal(THEME_CATEGORIES.length, 12);
    for (const category of THEME_CATEGORIES) {
      const theme = new VisionTheme({
        board: fakeId(),
        owner: fakeId(),
        name: `Theme ${category}`,
        slug: 'valid-slug-1',
        category,
      });
      await theme.validate();
    }
  });

  it('rejects unsupported categories and invalid slugs', async () => {
    const theme = new VisionTheme({
      board: fakeId(),
      owner: fakeId(),
      name: 'Bad Theme',
      slug: 'Not Valid Slug!',
      category: 'InvalidCategory',
    });
    const err = await getValidationError(theme);
    assert.ok(err?.errors?.slug);
    assert.ok(err?.errors?.category);
  });
});

describe('MediaAsset model validation', () => {
  it('validates image metadata and rejects non-image MIME types or bad URLs', async () => {
    const valid = new MediaAsset({
      owner: fakeId(),
      originalName: 'studio.png',
      publicId: 'visioncraft/u1/studio',
      secureUrl: 'https://res.cloudinary.com/demo/image/upload/studio.png',
      format: 'png',
      mimeType: 'image/png',
      size: 102400,
      dimensions: { width: 800, height: 600 },
      source: 'upload',
    });
    await valid.validate();

    const invalid = new MediaAsset({
      owner: fakeId(),
      originalName: 'xss.svg',
      secureUrl: 'javascript:alert(1)',
      format: 'svg',
      mimeType: 'image/svg+xml',
      size: 0,
      dimensions: { width: 0, height: -10 },
    });
    const err = await getValidationError(invalid);
    assert.ok(err?.errors?.secureUrl);
    assert.ok(err?.errors?.format);
    assert.ok(err?.errors?.mimeType);
    assert.ok(err?.errors?.size);
  });
});

describe('BoardShare model validation', () => {
  it('accepts SHA-256 tokenHash, strips it in toJSON, and validates expiration/revocation', async () => {
    const raw = generateShareToken();
    const tokenHash = hashToken(raw);
    const future = new Date(Date.now() + 60_000);
    const past = new Date(Date.now() - 60_000);

    const activeShare = new BoardShare({
      board: fakeId(),
      owner: fakeId(),
      tokenHash,
      permission: 'read-only',
      expiresAt: future,
    });
    await activeShare.validate();
    assert.equal(activeShare.toJSON().tokenHash, undefined);
    assert.equal(activeShare.isCurrentlyValid(), true);

    const expiredShare = new BoardShare({
      board: fakeId(),
      owner: fakeId(),
      tokenHash,
      expiresAt: past,
    });
    assert.equal(expiredShare.isCurrentlyValid(), false);

    const revokedShare = new BoardShare({
      board: fakeId(),
      owner: fakeId(),
      tokenHash,
      isActive: false,
      revokedAt: new Date(),
    });
    assert.equal(revokedShare.isCurrentlyValid(), false);
  });

  it('rejects raw non-hashed sharing tokens', async () => {
    const share = new BoardShare({
      board: fakeId(),
      owner: fakeId(),
      tokenHash: 'plain-raw-token-value',
    });
    const err = await getValidationError(share);
    assert.ok(err?.errors?.tokenHash);
  });
});

describe('AIUsage model validation', () => {
  it('validates usage tracking records and rejects negative tokens or unknown operations', async () => {
    const valid = new AIUsage({
      user: fakeId(),
      provider: 'openrouter',
      operation: 'scene_description',
      model: 'openai/gpt-4o-mini',
      status: 'success',
      inputTokens: 120,
      outputTokens: 240,
      estimatedCost: 0.002,
    });
    await valid.validate();

    const invalid = new AIUsage({
      user: fakeId(),
      provider: 'openrouter',
      operation: 'unsupported_op',
      model: 'm',
      inputTokens: -5,
    });
    const err = await getValidationError(invalid);
    assert.ok(err?.errors?.operation);
    assert.ok(err?.errors?.inputTokens);
  });
});

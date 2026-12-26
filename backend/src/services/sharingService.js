import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { BoardShare, MediaAsset, VisionBoard } from '../models/index.js';
import { generateShareToken, hashToken } from '../utils/crypto.js';
import { ApiError } from '../utils/apiError.js';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { getShareExpiration } from '../validators/sharingSchemas.js';

const PASSWORD_ROUNDS = env.isTest ? 4 : 10;
const ACCESS_SESSION_AUDIENCE = 'visioncraft-board-share';
const ACCESS_SESSION_TTL = '15m';
const SHARE_NOT_FOUND = () =>
  new ApiError(HTTP_STATUS.NOT_FOUND, 'Shared board is unavailable.', [], ERROR_CODES.NOT_FOUND);

function safeShare(share, now = new Date()) {
  const expired = Boolean(share.expiresAt && share.expiresAt <= now);
  return {
    id: String(share._id),
    accessMode: share.accessMode,
    label: share.label || '',
    createdAt: share.createdAt,
    updatedAt: share.updatedAt,
    expiresAt: share.expiresAt || null,
    revokedAt: share.revokedAt || null,
    status: share.revokedAt || !share.isActive ? 'revoked' : expired ? 'expired' : 'active',
    passwordProtected: Boolean(share.passwordHash),
  };
}

async function ownedBoard(boardId, ownerId) {
  const board = await VisionBoard.findOne({
    _id: boardId,
    owner: ownerId,
    status: { $ne: 'deleted' },
  });
  if (!board) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Vision board not found.', [], ERROR_CODES.NOT_FOUND);
  }
  return board;
}

async function issueShare({ board, ownerId, body, now = new Date() }) {
  const token = generateShareToken(32);
  const tokenHash = hashToken(token);
  const passwordHash = body.password ? await bcrypt.hash(body.password, PASSWORD_ROUNDS) : null;
  try {
    const share = await BoardShare.create({
      board: board._id,
      owner: ownerId,
      tokenHash,
      accessMode: body.accessMode || 'unlisted',
      label: body.label || '',
      passwordHash,
      expiresAt: getShareExpiration(body, now.getTime()),
    });
    return { share, token };
  } catch (error) {
    if (error?.code === 11000) return issueShare({ board, ownerId, body, now });
    throw error;
  }
}

export async function createBoardShare({ boardId, ownerId, body }) {
  const board = await ownedBoard(boardId, ownerId);
  const { share, token } = await issueShare({ board, ownerId, body });
  if (share.accessMode === 'public') {
    board.visibility = 'public';
    await board.save();
  }
  return { share: safeShare(share), token };
}

export async function listBoardShares({ boardId, ownerId }) {
  const board = await ownedBoard(boardId, ownerId);
  const shares = await BoardShare.find({ board: board._id, owner: ownerId })
    .select('+passwordHash')
    .sort({ createdAt: -1 })
    .lean();
  return {
    privacy:
      board.visibility === 'public' &&
      shares.some(
        (share) =>
          share.accessMode === 'public' &&
          share.isActive &&
          (!share.expiresAt || share.expiresAt > new Date())
      )
        ? 'public'
        : shares.some(
              (share) =>
                share.accessMode === 'unlisted' &&
                share.isActive &&
                (!share.expiresAt || share.expiresAt > new Date())
            )
          ? 'unlisted'
          : 'private',
    shares: shares.map((share) => safeShare(share)),
  };
}

export async function updateBoardShare({ boardId, shareId, ownerId, body }) {
  const board = await ownedBoard(boardId, ownerId);
  const share = await BoardShare.findOne({ _id: shareId, board: board._id, owner: ownerId }).select(
    '+passwordHash'
  );
  if (!share) throw SHARE_NOT_FOUND();
  if (body.label !== undefined) share.label = body.label;
  if (body.password !== undefined) {
    share.passwordHash = body.password ? await bcrypt.hash(body.password, PASSWORD_ROUNDS) : null;
  }
  if (body.expiration !== undefined) share.expiresAt = getShareExpiration(body);
  await share.save();
  return safeShare(share);
}

export async function revokeBoardShare({ boardId, shareId, ownerId }) {
  const board = await ownedBoard(boardId, ownerId);
  const share = await BoardShare.findOne({ _id: shareId, board: board._id, owner: ownerId });
  if (!share) throw SHARE_NOT_FOUND();
  share.isActive = false;
  share.revokedAt = new Date();
  await share.save();
  return safeShare(share);
}

export async function regenerateBoardShare({ boardId, shareId, ownerId }) {
  const board = await ownedBoard(boardId, ownerId);
  const previous = await BoardShare.findOne({
    _id: shareId,
    board: board._id,
    owner: ownerId,
  }).select('+passwordHash');
  if (!previous) throw SHARE_NOT_FOUND();
  if (!previous.isActive || previous.revokedAt) throw SHARE_NOT_FOUND();
  const now = new Date();
  const passwordHash = previous.passwordHash;
  previous.isActive = false;
  previous.revokedAt = now;
  await previous.save();
  const { share, token } = await issueShare({
    board,
    ownerId,
    body: {
      accessMode: previous.accessMode,
      label: previous.label,
      password: undefined,
      expiration: previous.expiresAt ? 'custom' : 'none',
      ...(previous.expiresAt ? { expiresAt: previous.expiresAt.toISOString() } : {}),
    },
    now,
  });
  share.passwordHash = passwordHash;
  await share.save();
  return { share: safeShare(share), token };
}

export async function updateBoardPrivacy({ boardId, ownerId, mode, confirmPublic }) {
  const board = await ownedBoard(boardId, ownerId);
  const now = new Date();
  if (mode === 'public') {
    if (!confirmPublic) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Confirm publishing this board publicly.',
        [],
        ERROR_CODES.BAD_REQUEST
      );
    }
    await BoardShare.updateMany(
      { board: board._id, owner: ownerId, isActive: true },
      { $set: { isActive: false, revokedAt: now } }
    );
    board.visibility = 'public';
    await board.save();
    const { share, token } = await issueShare({
      board,
      ownerId,
      body: { accessMode: 'public' },
      now,
    });
    return { privacy: 'public', share: safeShare(share), token };
  }

  const filter = { board: board._id, owner: ownerId, isActive: true };
  if (mode === 'unlisted') filter.accessMode = 'public';
  await BoardShare.updateMany(filter, { $set: { isActive: false, revokedAt: now } });
  board.visibility = 'private';
  await board.save();
  return { privacy: mode, share: null, token: null };
}

function signShareAccess(share) {
  if (!env.JWT_ACCESS_SECRET) {
    throw new ApiError(
      HTTP_STATUS.SERVICE_UNAVAILABLE,
      'Share access is unavailable.',
      [],
      ERROR_CODES.SERVICE_UNAVAILABLE
    );
  }
  return jwt.sign(
    { type: 'board-share', sid: String(share._id), bid: String(share.board) },
    env.JWT_ACCESS_SECRET,
    { expiresIn: ACCESS_SESSION_TTL, audience: ACCESS_SESSION_AUDIENCE, jwtid: crypto.randomUUID() }
  );
}

function hasValidShareAccess(accessToken, share) {
  if (!accessToken || !env.JWT_ACCESS_SECRET) return false;
  try {
    const payload = jwt.verify(accessToken, env.JWT_ACCESS_SECRET, {
      audience: ACCESS_SESSION_AUDIENCE,
    });
    return (
      payload.type === 'board-share' &&
      payload.sid === String(share._id) &&
      payload.bid === String(share.board)
    );
  } catch {
    return false;
  }
}

async function findValidShare(rawToken) {
  const computedHash = hashToken(rawToken);
  const share = await BoardShare.findOne({ tokenHash: computedHash }).select(
    '+tokenHash +passwordHash'
  );
  const storedHash = share?.tokenHash || '';
  const hashMatches =
    storedHash.length === computedHash.length &&
    crypto.timingSafeEqual(Buffer.from(storedHash), Buffer.from(computedHash));
  if (!share || !hashMatches || !share.isCurrentlyValid()) throw SHARE_NOT_FOUND();
  const board = await VisionBoard.findOne({
    _id: share.board,
    owner: share.owner,
    status: 'active',
  });
  if (!board || (share.accessMode === 'public' && board.visibility !== 'public'))
    throw SHARE_NOT_FOUND();
  return { share, board };
}

export async function verifyBoardSharePassword({ token, password }) {
  const { share } = await findValidShare(token);
  if (!share.passwordHash) throw SHARE_NOT_FOUND();
  const matches = await bcrypt.compare(password, share.passwordHash);
  if (!matches) {
    throw new ApiError(
      HTTP_STATUS.UNAUTHORIZED,
      'Incorrect password.',
      [],
      ERROR_CODES.INVALID_CREDENTIALS
    );
  }
  return { accessToken: signShareAccess(share), expiresIn: 900 };
}

function safeText(value, maximum = 2000) {
  return typeof value === 'string' ? value.slice(0, maximum) : '';
}

function safeExternalImageUrl(url) {
  if (typeof url !== 'string') return '';
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' ? parsed.toString() : '';
  } catch {
    return '';
  }
}

function serializeElement(element, assetsById) {
  const asset = element.assetId ? assetsById.get(String(element.assetId)) : null;
  const contentUrl = element.assetId
    ? asset?.previewUrl || asset?.secureUrl || ''
    : safeExternalImageUrl(element.content?.url);
  const content = {
    text: safeText(element.content?.text),
    caption: safeText(element.content?.caption, 300),
    url: contentUrl,
    alt: safeText(element.content?.alt, 240),
    fit: ['cover', 'contain', 'fill'].includes(element.content?.fit)
      ? element.content.fit
      : 'cover',
    shapeKind: element.content?.shapeKind || null,
    stickerKey: element.content?.stickerKey || null,
  };
  return {
    id: String(element.id),
    type: element.type,
    x: element.x,
    y: element.y,
    width: element.width,
    height: element.height,
    rotation: element.rotation,
    zIndex: element.zIndex,
    opacity: element.opacity,
    locked: Boolean(element.locked),
    hidden: Boolean(element.hidden),
    content,
    styles: element.styles?.toObject ? element.styles.toObject() : { ...(element.styles || {}) },
    metadata: {
      label: safeText(element.metadata?.label, 100),
      assetRemoved: Boolean(element.metadata?.assetRemoved),
    },
  };
}

async function serializePublicBoard(board) {
  const ids = new Set();
  for (const element of board.elements || []) if (element.assetId) ids.add(String(element.assetId));
  if (board.canvasSettings?.backgroundImageAssetId)
    ids.add(String(board.canvasSettings.backgroundImageAssetId));
  const assets = ids.size
    ? await MediaAsset.find({ _id: { $in: [...ids] }, owner: board.owner })
        .select('_id secureUrl previewUrl')
        .lean()
    : [];
  const assetsById = new Map(assets.map((asset) => [String(asset._id), asset]));
  const canvas = board.canvasSettings?.toObject
    ? board.canvasSettings.toObject()
    : { ...(board.canvasSettings || {}) };
  const backgroundAsset = canvas.backgroundImageAssetId
    ? assetsById.get(String(canvas.backgroundImageAssetId))
    : null;
  return {
    title: safeText(board.title, 120),
    description: safeText(board.description, 1000),
    targetYear: board.targetYear,
    canvasSettings: {
      width: canvas.width,
      height: canvas.height,
      backgroundColor: canvas.backgroundColor,
      backgroundType: backgroundAsset ? 'image' : 'color',
      backgroundOpacity: canvas.backgroundOpacity,
      backgroundImageUrl: backgroundAsset
        ? backgroundAsset.previewUrl || backgroundAsset.secureUrl
        : null,
    },
    designSettings: board.designSettings?.toObject
      ? board.designSettings.toObject()
      : { ...(board.designSettings || {}) },
    elements: (board.elements || []).map((element) => serializeElement(element, assetsById)),
  };
}

export async function getPublicBoardShare({ token, accessToken }) {
  const { share, board } = await findValidShare(token);
  if (share.passwordHash && !hasValidShareAccess(accessToken, share)) {
    return { passwordRequired: true, board: null, accessMode: share.accessMode };
  }
  return {
    passwordRequired: false,
    board: await serializePublicBoard(board),
    accessMode: share.accessMode,
  };
}

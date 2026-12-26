import mongoose from 'mongoose';
import { logger } from '../config/logger.js';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import {
  destroyImage,
  getCloudinaryStatus,
  uploadImageBuffer,
} from '../integrations/cloudinary/cloudinaryClient.js';
import { MediaAsset, VisionBoard, VisionTheme } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import {
  computeBufferHash,
  deriveDisplayName,
  detectImageSignature,
  sanitizeOriginalFilename,
} from '../utils/fileValidation.js';
import { buildPaginationResult, parsePagination } from '../utils/pagination.js';

const SORT_MAP = Object.freeze({
  created_desc: { createdAt: -1 },
  created_asc: { createdAt: 1 },
  name_asc: { displayName: 1, originalName: 1 },
  name_desc: { displayName: -1, originalName: -1 },
  size_desc: { size: -1 },
  size_asc: { size: 1 },
});

const defaultStorageAdapter = {
  uploadImageBuffer,
  destroyImage,
  getCloudinaryStatus,
};

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function toObjectId(id) {
  return new mongoose.Types.ObjectId(id);
}

/**
 * Checks whether an asset is currently referenced by any non-deleted board element
 * or VisionTheme belonging to `ownerId`.
 */
export async function getAssetUsage({ assetId, ownerId }) {
  const assetObjectId = toObjectId(assetId);
  const ownerObjectId = toObjectId(ownerId);

  const [boards, themes] = await Promise.all([
    VisionBoard.find({
      owner: ownerObjectId,
      status: { $ne: 'deleted' },
      'elements.assetId': assetObjectId,
    })
      .select('_id title targetYear')
      .lean(),
    VisionTheme.find({
      owner: ownerObjectId,
      status: { $ne: 'archived' },
      imageAssets: assetObjectId,
    })
      .select('_id name board')
      .populate({ path: 'board', select: 'title status', match: { status: { $ne: 'deleted' } } })
      .lean(),
  ]);

  const activeThemes = themes.filter((t) => t.board);

  return {
    boardCount: boards.length,
    themeCount: activeThemes.length,
    totalReferences: boards.length + activeThemes.length,
    boards: boards.map((b) => ({ _id: b._id, title: b.title, targetYear: b.targetYear })),
    themes: activeThemes.map((t) => ({
      _id: t._id,
      name: t.name,
      boardId: t.board?._id || t.board,
      boardTitle: t.board?.title || 'Board',
    })),
  };
}

/**
 * Clears all references to `assetId` across `ownerId`'s boards and themes.
 */
async function detachAssetReferences({ assetId, ownerId }) {
  const assetObjectId = toObjectId(assetId);
  const ownerObjectId = toObjectId(ownerId);

  const [boardResult, themeResult] = await Promise.all([
    VisionBoard.updateMany(
      { owner: ownerObjectId, 'elements.assetId': assetObjectId },
      {
        $set: {
          'elements.$[elem].assetId': null,
          'elements.$[elem].metadata.assetRemoved': true,
        },
      },
      { arrayFilters: [{ 'elem.assetId': assetObjectId }] }
    ),
    VisionTheme.updateMany(
      { owner: ownerObjectId, imageAssets: assetObjectId },
      { $pull: { imageAssets: assetObjectId } }
    ),
  ]);

  return {
    updatedBoards: boardResult.modifiedCount,
    updatedThemes: themeResult.modifiedCount,
  };
}

/**
 * Uploads one or multiple image files atomically into Cloudinary + MongoDB.
 * Rolls back Cloudinary uploads if any file fails validation or persistence.
 */
export async function uploadMediaAssets({ ownerId, files = [], storage = defaultStorageAdapter }) {
  if (!files.length) {
    throw new ApiError(
      HTTP_STATUS.UNPROCESSABLE_ENTITY,
      'Please attach at least one image file to upload.',
      [{ field: 'files', message: 'At least one image is required.' }],
      ERROR_CODES.VALIDATION_ERROR
    );
  }

  const status = storage.getCloudinaryStatus();
  if (!status.configured) {
    throw new ApiError(
      HTTP_STATUS.SERVICE_UNAVAILABLE,
      'Cloudinary media storage is not configured.',
      [],
      ERROR_CODES.SERVICE_UNAVAILABLE
    );
  }

  // Step 1: validate magic-byte signatures for every file BEFORE uploading anything
  const validatedFiles = files.map((file) => {
    const signature = detectImageSignature(file.buffer);
    if (!signature) {
      const safeName = sanitizeOriginalFilename(file.originalname);
      throw new ApiError(
        HTTP_STATUS.UNPROCESSABLE_ENTITY,
        `File "${safeName}" is not a valid JPEG, PNG, WebP, or AVIF image.`,
        [{ field: 'files', message: `Invalid image signature for "${safeName}".` }],
        ERROR_CODES.VALIDATION_ERROR
      );
    }

    const sanitizedName = sanitizeOriginalFilename(file.originalname);
    return {
      file,
      sanitizedName,
      displayName: deriveDisplayName(sanitizedName),
      format: signature.format,
      mimeType: signature.mimeType,
      contentHash: computeBufferHash(file.buffer),
    };
  });

  // Step 2: check duplicates scoped to this user
  const hashes = [...new Set(validatedFiles.map((item) => item.contentHash))];
  const existingByHash = new Map();
  const existingAssets = await MediaAsset.find({
    owner: ownerId,
    deleteStatus: 'active',
    contentHash: { $in: hashes },
  });
  for (const existing of existingAssets) {
    if (existing.contentHash) existingByHash.set(existing.contentHash, existing);
  }

  const uploadedToCloudinary = [];
  const createdDocs = [];
  const resultItems = [];
  const duplicates = [];

  try {
    // Limit concurrency sequentially so large batches never burst memory or upstream API
    for (const item of validatedFiles) {
      if (existingByHash.has(item.contentHash)) {
        const dup = existingByHash.get(item.contentHash);
        duplicates.push({
          originalName: item.sanitizedName,
          existingAssetId: dup._id,
        });
        resultItems.push(dup);
        continue;
      }

      const uploaded = await storage.uploadImageBuffer({
        buffer: item.file.buffer,
        userId: String(ownerId),
        format: item.format,
      });
      uploadedToCloudinary.push(uploaded.publicId);

      const doc = await MediaAsset.create({
        owner: ownerId,
        originalName: item.sanitizedName,
        displayName: item.displayName,
        publicId: uploaded.publicId,
        secureUrl: uploaded.secureUrl,
        thumbnailUrl: uploaded.thumbnailUrl,
        previewUrl: uploaded.previewUrl,
        resourceType: uploaded.resourceType,
        format: uploaded.format === 'jpeg' ? 'jpg' : uploaded.format,
        mimeType: item.mimeType,
        size: uploaded.bytes || item.file.size,
        dimensions: {
          width: uploaded.width,
          height: uploaded.height,
        },
        source: 'upload',
        provider: 'cloudinary',
        folder: uploaded.folder,
        tags: [],
        altText: '',
        isFavorite: false,
        contentHash: item.contentHash,
        deleteStatus: 'active',
        metadata: { alt: '', tags: [] },
      });

      existingByHash.set(item.contentHash, doc);
      createdDocs.push(doc);
      resultItems.push(doc);
    }

    return {
      items: resultItems,
      createdCount: createdDocs.length,
      duplicateCount: duplicates.length,
      duplicates,
    };
  } catch (error) {
    // Roll back any Cloudinary uploads created during this failed request to prevent orphans
    for (const publicId of uploadedToCloudinary) {
      try {
        await storage.destroyImage(publicId);
      } catch (cleanupErr) {
        logger.error('Failed to roll back Cloudinary upload', {
          publicId,
          message: cleanupErr?.message,
        });
      }
    }
    if (createdDocs.length > 0) {
      await MediaAsset.deleteMany({
        _id: { $in: createdDocs.map((d) => d._id) },
        owner: ownerId,
      });
    }
    throw error;
  }
}

export async function listMediaAssets({ ownerId, query }) {
  const { page, limit, skip } = parsePagination({ page: query.page, limit: query.limit });
  const filter = {
    owner: toObjectId(ownerId),
    deleteStatus: 'active',
  };

  if (query.source) {
    filter.source = query.source;
  }

  if (query.format) {
    filter.format = query.format === 'jpeg' ? 'jpg' : query.format;
  }

  if (query.isFavorite !== undefined) {
    filter.isFavorite = query.isFavorite;
  }

  if (query.tags) {
    const requestedTags = query.tags
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    if (requestedTags.length > 0) {
      filter.tags = { $all: requestedTags };
    }
  }

  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [
      { originalName: pattern },
      { displayName: pattern },
      { altText: pattern },
      { tags: pattern },
    ];
  }

  const sortSpec = SORT_MAP[query.sort] || SORT_MAP.created_desc;

  const [items, totalItems] = await Promise.all([
    MediaAsset.find(filter).sort(sortSpec).skip(skip).limit(limit),
    MediaAsset.countDocuments(filter),
  ]);

  return buildPaginationResult({ items, page, limit, totalItems });
}

export async function getMediaAssetById({ assetId, ownerId }) {
  const asset = await MediaAsset.findOne({
    _id: assetId,
    owner: ownerId,
    deleteStatus: 'active',
  });

  if (!asset) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Media asset not found', [], ERROR_CODES.NOT_FOUND);
  }

  const usage = await getAssetUsage({ assetId: asset._id, ownerId });
  return { asset, usage };
}

export async function updateMediaAsset({ assetId, ownerId, payload }) {
  const asset = await MediaAsset.findOne({
    _id: assetId,
    owner: ownerId,
    deleteStatus: 'active',
  });

  if (!asset) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Media asset not found', [], ERROR_CODES.NOT_FOUND);
  }

  if (payload.displayName !== undefined) {
    asset.displayName = payload.displayName;
  }
  if (payload.altText !== undefined) {
    asset.altText = payload.altText;
    asset.metadata = { ...(asset.metadata?.toObject?.() || {}), alt: payload.altText };
  }
  if (payload.tags !== undefined) {
    asset.tags = payload.tags;
    asset.metadata = { ...(asset.metadata?.toObject?.() || {}), tags: payload.tags };
  }
  if (payload.isFavorite !== undefined) {
    asset.isFavorite = payload.isFavorite;
  }

  await asset.save();
  return asset;
}

export async function deleteMediaAsset({
  assetId,
  ownerId,
  force = false,
  storage = defaultStorageAdapter,
}) {
  const asset = await MediaAsset.findOne({
    _id: assetId,
    owner: ownerId,
  });

  if (!asset) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Media asset not found', [], ERROR_CODES.NOT_FOUND);
  }

  const usage = await getAssetUsage({ assetId: asset._id, ownerId });
  if (usage.totalReferences > 0 && !force) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      `This image is currently used in ${usage.boardCount} ${usage.boardCount === 1 ? 'board' : 'boards'} and ${usage.themeCount} ${usage.themeCount === 1 ? 'goal' : 'goals'}. Remove those references first or confirm force delete.`,
      [{ usage }],
      ERROR_CODES.CONFLICT
    );
  }

  if (asset.publicId && asset.provider === 'cloudinary') {
    try {
      await storage.destroyImage(asset.publicId);
    } catch (err) {
      // Keep record flagged as pending_cleanup so cleanup can be retried later
      asset.deleteStatus = 'pending_cleanup';
      await asset.save();
      logger.error('Cloudinary deletion failed; marked asset pending_cleanup', {
        assetId: String(asset._id),
        publicId: asset.publicId,
        message: err?.message,
      });
      throw new ApiError(
        HTTP_STATUS.SERVICE_UNAVAILABLE,
        'Could not remove the image from cloud storage. It has been queued for cleanup retry.',
        [],
        ERROR_CODES.SERVICE_UNAVAILABLE
      );
    }
  }

  let detached = { updatedBoards: 0, updatedThemes: 0 };
  if (usage.totalReferences > 0 && force) {
    detached = await detachAssetReferences({ assetId: asset._id, ownerId });
  }

  await MediaAsset.deleteOne({ _id: asset._id, owner: ownerId });

  return {
    deleted: true,
    assetId: String(asset._id),
    detached,
  };
}

export async function bulkDeleteMediaAssets({
  assetIds,
  ownerId,
  force = false,
  storage = defaultStorageAdapter,
}) {
  const deleted = [];
  const blocked = [];
  const failed = [];

  for (const assetId of assetIds) {
    try {
      const result = await deleteMediaAsset({ assetId, ownerId, force, storage });
      deleted.push(result.assetId);
    } catch (err) {
      if (err instanceof ApiError && err.statusCode === HTTP_STATUS.CONFLICT) {
        blocked.push({
          assetId: String(assetId),
          reason: err.message,
          usage: err.errors?.[0]?.usage || null,
        });
      } else {
        failed.push({
          assetId: String(assetId),
          reason: err?.message || 'Delete failed',
        });
      }
    }
  }

  return {
    deleted,
    blocked,
    failed,
    summary: {
      requested: assetIds.length,
      deletedCount: deleted.length,
      blockedCount: blocked.length,
      failedCount: failed.length,
    },
  };
}

export async function getMediaStats({ ownerId }) {
  const ownerObjectId = toObjectId(ownerId);

  const [agg] = await MediaAsset.aggregate([
    { $match: { owner: ownerObjectId, deleteStatus: 'active' } },
    {
      $group: {
        _id: null,
        totalAssets: { $sum: 1 },
        totalImages: { $sum: { $cond: [{ $eq: ['$resourceType', 'image'] }, 1, 0] } },
        totalStorageBytes: { $sum: '$size' },
        favoriteCount: { $sum: { $cond: [{ $eq: ['$isFavorite', true] }, 1, 0] } },
        uploadedCount: { $sum: { $cond: [{ $eq: ['$source', 'upload'] }, 1, 0] } },
        generatedCount: { $sum: { $cond: [{ $eq: ['$source', 'generated'] }, 1, 0] } },
      },
    },
  ]);

  const stats = agg || {
    totalAssets: 0,
    totalImages: 0,
    totalStorageBytes: 0,
    favoriteCount: 0,
    uploadedCount: 0,
    generatedCount: 0,
  };

  return {
    totalAssets: stats.totalAssets,
    totalImages: stats.totalImages,
    totalStorageBytes: stats.totalStorageBytes,
    totalStorageMB: Number((stats.totalStorageBytes / (1024 * 1024)).toFixed(2)),
    favoriteCount: stats.favoriteCount,
    uploadedCount: stats.uploadedCount,
    generatedCount: stats.generatedCount,
  };
}

export async function attachAssetsToTheme({ boardId, themeId, ownerId, assetIds }) {
  const board = await VisionBoard.findOne({
    _id: boardId,
    owner: ownerId,
    status: { $ne: 'deleted' },
  }).select('_id');

  if (!board) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Vision board not found', [], ERROR_CODES.NOT_FOUND);
  }

  const theme = await VisionTheme.findOne({
    _id: themeId,
    board: board._id,
    owner: ownerId,
  });

  if (!theme) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Vision theme not found', [], ERROR_CODES.NOT_FOUND);
  }

  const ownedAssets = await MediaAsset.find({
    _id: { $in: assetIds },
    owner: ownerId,
    deleteStatus: 'active',
  })
    .select('_id')
    .lean();

  if (ownedAssets.length !== assetIds.length) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      'One or more selected media assets could not be found.',
      [],
      ERROR_CODES.NOT_FOUND
    );
  }

  const existingSet = new Set((theme.imageAssets || []).map((id) => String(id)));
  for (const id of assetIds) {
    if (!existingSet.has(String(id))) {
      theme.imageAssets.push(id);
    }
  }
  await theme.save();

  await VisionBoard.updateOne(
    { _id: board._id, owner: ownerId },
    { $set: { lastEditedAt: new Date() } }
  );

  return theme.populate({
    path: 'imageAssets',
    select:
      'originalName displayName secureUrl thumbnailUrl previewUrl format dimensions size altText isFavorite',
  });
}

export async function detachAssetFromTheme({ boardId, themeId, assetId, ownerId }) {
  const board = await VisionBoard.findOne({
    _id: boardId,
    owner: ownerId,
    status: { $ne: 'deleted' },
  }).select('_id');

  if (!board) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Vision board not found', [], ERROR_CODES.NOT_FOUND);
  }

  const theme = await VisionTheme.findOne({
    _id: themeId,
    board: board._id,
    owner: ownerId,
  });

  if (!theme) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Vision theme not found', [], ERROR_CODES.NOT_FOUND);
  }

  theme.imageAssets = (theme.imageAssets || []).filter((id) => String(id) !== String(assetId));
  await theme.save();

  await VisionBoard.updateOne(
    { _id: board._id, owner: ownerId },
    { $set: { lastEditedAt: new Date() } }
  );

  return theme.populate({
    path: 'imageAssets',
    select:
      'originalName displayName secureUrl thumbnailUrl previewUrl format dimensions size altText isFavorite',
  });
}

import crypto from 'node:crypto';
import {
  buildCloudinaryDeliveryUrls,
  configureCloudinary,
  getCloudinaryStatus,
} from '../../config/cloudinary.js';
import { env } from '../../config/env.js';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { ApiError } from '../../utils/apiError.js';

/**
 * Media storage adapter isolating Cloudinary SDK calls from controllers and services.
 * Never fabricates uploads when Cloudinary credentials are missing.
 */
export function getMediaClient() {
  const { configured, client } = configureCloudinary();
  if (!configured || !client) {
    throw new ApiError(
      HTTP_STATUS.SERVICE_UNAVAILABLE,
      'Cloudinary media storage is not configured',
      [],
      ERROR_CODES.SERVICE_UNAVAILABLE
    );
  }
  return client;
}

export function buildUserAssetFolder(userId) {
  const safeRoot = String(env.CLOUDINARY_FOLDER || 'visioncraft')
    .replace(/[^a-zA-Z0-9/_-]/g, '')
    .replace(/^\/+|\/+$/g, '');
  const safeUserId = String(userId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  return `${safeRoot || 'visioncraft'}/users/${safeUserId}/originals`;
}

/**
 * Uploads an image buffer directly via upload_stream (no temp files written to disk)
 * using a non-guessable generated public_id scoped to the authenticated user's folder.
 */
export async function uploadImageBuffer({ buffer, userId, format, timeoutMs = 30000 }) {
  const client = getMediaClient();
  const folder = buildUserAssetFolder(userId);
  const uniqueId = `vc_${crypto.randomBytes(12).toString('hex')}`;

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(
        new ApiError(
          HTTP_STATUS.SERVICE_UNAVAILABLE,
          'Image upload timed out. Please try again.',
          [],
          ERROR_CODES.SERVICE_UNAVAILABLE
        )
      );
    }, timeoutMs);

    const stream = client.uploader.upload_stream(
      {
        folder,
        public_id: uniqueId,
        resource_type: 'image',
        overwrite: false,
        unique_filename: false,
        ...(format ? { format } : {}),
        timeout: timeoutMs,
      },
      (error, result) => {
        clearTimeout(timer);
        if (error || !result?.secure_url || !result?.public_id) {
          return reject(
            new ApiError(
              HTTP_STATUS.BAD_GATEWAY || 502,
              'Failed to upload image to media storage.',
              [],
              ERROR_CODES.INTERNAL_ERROR
            )
          );
        }

        const urls = buildCloudinaryDeliveryUrls(result.public_id, result.secure_url);
        return resolve({
          publicId: result.public_id,
          secureUrl: urls.secureUrl,
          thumbnailUrl: urls.thumbnailUrl,
          previewUrl: urls.previewUrl,
          folder,
          resourceType: 'image',
          format: String(result.format || format || 'jpg').toLowerCase(),
          bytes: Number(result.bytes || buffer.length),
          width: Number(result.width || 1),
          height: Number(result.height || 1),
        });
      }
    );

    stream.end(buffer);
  });
}

/**
 * Deletes an asset from Cloudinary by publicId. Throws on upstream failure so callers
 * can keep MongoDB records intact or mark them for retryable cleanup.
 */
export async function destroyImage(publicId) {
  if (!publicId) return { result: 'not_found' };
  const client = getMediaClient();
  const response = await client.uploader.destroy(publicId, {
    resource_type: 'image',
    invalidate: true,
  });

  if (response?.result !== 'ok' && response?.result !== 'not found') {
    throw new Error(
      `Cloudinary destroy returned unexpected result: ${response?.result || 'unknown'}`
    );
  }
  return response;
}

export { buildCloudinaryDeliveryUrls, getCloudinaryStatus };

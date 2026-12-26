import { v2 as cloudinary } from 'cloudinary';
import { env } from './env.js';
import { logger } from './logger.js';

let isConfigured = false;

/**
 * Configures Cloudinary only when all required credentials are provided.
 */
export function configureCloudinary() {
  if (!env.integrations.cloudinaryConfigured) {
    return { configured: false, client: null };
  }

  if (!isConfigured) {
    cloudinary.config({
      cloud_name: env.CLOUDINARY_CLOUD_NAME,
      api_key: env.CLOUDINARY_API_KEY,
      api_secret: env.CLOUDINARY_SECRET,
      secure: true,
    });
    isConfigured = true;
    logger.info('Cloudinary SDK configured');
  }

  return { configured: true, client: cloudinary };
}

export function getCloudinaryStatus() {
  return {
    configured: env.integrations.cloudinaryConfigured,
    uploadPresetConfigured: Boolean(env.CLOUDINARY_UPLOAD_PRESET),
    folder: env.CLOUDINARY_FOLDER,
  };
}

/**
 * Generates non-destructive derived Cloudinary delivery URLs without duplicating uploads.
 */
export function buildCloudinaryDeliveryUrls(publicId, secureUrl) {
  const { configured, client } = configureCloudinary();
  if (!configured || !client || !publicId) {
    return {
      secureUrl,
      thumbnailUrl: secureUrl || null,
      previewUrl: secureUrl || null,
      displayUrl: secureUrl || null,
    };
  }

  const thumbnailUrl = client.url(publicId, {
    secure: true,
    resource_type: 'image',
    transformation: [
      {
        width: 480,
        height: 360,
        crop: 'fill',
        gravity: 'auto',
        quality: 'auto',
        fetch_format: 'auto',
      },
    ],
  });

  const previewUrl = client.url(publicId, {
    secure: true,
    resource_type: 'image',
    transformation: [
      { width: 1400, height: 1400, crop: 'limit', quality: 'auto', fetch_format: 'auto' },
    ],
  });

  const displayUrl = client.url(publicId, {
    secure: true,
    resource_type: 'image',
    transformation: [{ width: 1200, crop: 'limit', quality: 'auto', fetch_format: 'auto' }],
  });

  return {
    secureUrl,
    thumbnailUrl,
    previewUrl,
    displayUrl,
  };
}

export { cloudinary };

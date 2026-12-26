import multer from 'multer';
import { env } from '../config/env.js';
import { UPLOAD_IMAGE_MIME_TYPES } from '../constants/domain.js';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { ApiError } from '../utils/apiError.js';

const storage = multer.memoryStorage();

const uploader = multer({
  storage,
  limits: {
    fileSize: env.maxUploadSizeBytes,
    files: env.MAX_UPLOAD_FILES,
    fields: 10,
    fieldSize: 100 * 1024,
  },
  fileFilter(_req, file, cb) {
    if (!UPLOAD_IMAGE_MIME_TYPES.includes(file.mimetype)) {
      return cb(
        new ApiError(
          HTTP_STATUS.UNPROCESSABLE_ENTITY,
          `Unsupported file format (${file.mimetype || 'unknown'}). Allowed: JPEG, PNG, WebP, AVIF.`,
          [{ field: 'files', message: 'Only JPEG, PNG, WebP, and AVIF images are allowed.' }],
          ERROR_CODES.VALIDATION_ERROR
        )
      );
    }
    return cb(null, true);
  },
});

/**
 * Accepts multipart image uploads under `files` (up to MAX_UPLOAD_FILES) with memory storage
 * so no untrusted files are ever written to disk.
 */
export function handleImageUpload(req, res, next) {
  uploader.array('files', env.MAX_UPLOAD_FILES)(req, res, (err) => {
    if (!err) return next();

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(
          new ApiError(
            413,
            `File exceeds the maximum allowed size of ${env.MAX_UPLOAD_SIZE_MB} MB.`,
            [{ field: 'files', message: `Max file size is ${env.MAX_UPLOAD_SIZE_MB} MB.` }],
            ERROR_CODES.PAYLOAD_TOO_LARGE
          )
        );
      }
      if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
        return next(
          new ApiError(
            HTTP_STATUS.UNPROCESSABLE_ENTITY,
            `You can upload at most ${env.MAX_UPLOAD_FILES} images per request.`,
            [{ field: 'files', message: `Max ${env.MAX_UPLOAD_FILES} files per upload.` }],
            ERROR_CODES.VALIDATION_ERROR
          )
        );
      }
      return next(new ApiError(HTTP_STATUS.BAD_REQUEST, err.message, [], ERROR_CODES.BAD_REQUEST));
    }

    return next(err);
  });
}

import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { ERROR_CODES, defaultCodeForStatus } from '../constants/errorCodes.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { RESPONSE_MESSAGES } from '../constants/messages.js';
import { ApiError } from '../utils/apiError.js';
import { sendError } from '../utils/apiResponse.js';

function safeRequestPath(url = '') {
  return String(url).replace(
    /\/api\/v\d+\/public\/shares\/[^/?]+|\/share\/[^/?]+/g,
    (path) => `${path.slice(0, path.lastIndexOf('/') + 1)}[redacted]`
  );
}

/**
 * Centralized Express error-handling middleware enforcing the standard API error envelope.
 */
export function errorHandler(err, req, res, _next) {
  if (res.headersSent) {
    return;
  }

  let statusCode = HTTP_STATUS.INTERNAL_SERVER_ERROR;
  let message = RESPONSE_MESSAGES.INTERNAL_ERROR;
  let code = ERROR_CODES.INTERNAL_ERROR;
  let errors = [];

  if (err instanceof ApiError) {
    statusCode = err.statusCode;
    message = err.message;
    code = err.code || defaultCodeForStatus(statusCode);
    errors = err.errors;
  } else if (err instanceof ZodError) {
    statusCode = HTTP_STATUS.UNPROCESSABLE_ENTITY;
    message = RESPONSE_MESSAGES.VALIDATION_ERROR;
    code = ERROR_CODES.VALIDATION_ERROR;
    errors = err.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
  } else if (err?.type === 'entity.too.large') {
    statusCode = 413;
    message = 'Request payload exceeds the allowed size limit';
    code = ERROR_CODES.PAYLOAD_TOO_LARGE;
  } else if (err?.type === 'entity.parse.failed') {
    statusCode = HTTP_STATUS.BAD_REQUEST;
    message = 'Invalid JSON request payload';
    code = ERROR_CODES.INVALID_JSON;
  } else if (err?.name === 'CastError') {
    statusCode = HTTP_STATUS.BAD_REQUEST;
    message = `Invalid ${err.path}: ${err.value}`;
    code = err.kind === 'ObjectId' ? ERROR_CODES.INVALID_OBJECT_ID : ERROR_CODES.BAD_REQUEST;
  } else if (err?.name === 'ValidationError' && err.errors) {
    statusCode = HTTP_STATUS.UNPROCESSABLE_ENTITY;
    message = RESPONSE_MESSAGES.VALIDATION_ERROR;
    code = ERROR_CODES.VALIDATION_ERROR;
    errors = Object.entries(err.errors).map(([field, detail]) => ({
      field,
      message: detail.message,
    }));
  } else if (err?.code === 11000) {
    statusCode = HTTP_STATUS.CONFLICT;
    code = ERROR_CODES.CONFLICT;
    const fields = Object.keys(err.keyPattern || {});
    message = fields.length
      ? `Duplicate value for field(s): ${fields.join(', ')}`
      : 'Duplicate resource conflict';
  } else if (err?.name === 'CorsError') {
    statusCode = HTTP_STATUS.FORBIDDEN;
    message = err.message;
    code = ERROR_CODES.CORS_ERROR;
  } else if (err instanceof Error && !env.isProduction) {
    message = err.message || message;
  }

  if (statusCode >= HTTP_STATUS.INTERNAL_SERVER_ERROR) {
    logger.error('Unhandled API error', {
      method: req.method,
      path: safeRequestPath(req.originalUrl),
      code,
      message: err?.message,
      ...(env.isDevelopment ? { stack: err?.stack } : {}),
    });
  }

  return sendError(res, { statusCode, message, code, errors });
}

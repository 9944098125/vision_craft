import { HTTP_STATUS } from '../constants/httpStatus.js';
import { defaultCodeForStatus } from '../constants/errorCodes.js';

/**
 * Standard operational error for predictable HTTP error responses.
 */
export class ApiError extends Error {
  constructor(
    statusCode = HTTP_STATUS.INTERNAL_SERVER_ERROR,
    message = 'Something went wrong',
    errors = [],
    code = null
  ) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code || defaultCodeForStatus(statusCode);
    this.errors = Array.isArray(errors) ? errors : [errors];
    this.isOperational = true;
    Error.captureStackTrace?.(this, this.constructor);
  }
}

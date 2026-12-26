import { HTTP_STATUS } from '../constants/httpStatus.js';
import { RESPONSE_MESSAGES } from '../constants/messages.js';
import { ApiError } from '../utils/apiError.js';

/**
 * Forwards unmatched routes to the centralized error handler.
 */
export function notFoundHandler(req, _res, next) {
  next(
    new ApiError(
      HTTP_STATUS.NOT_FOUND,
      `${RESPONSE_MESSAGES.NOT_FOUND}: ${req.method} ${req.originalUrl}`
    )
  );
}

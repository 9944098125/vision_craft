import { HTTP_STATUS } from '../constants/httpStatus.js';
import { RESPONSE_MESSAGES } from '../constants/messages.js';
import { defaultCodeForStatus } from '../constants/errorCodes.js';

/**
 * Sends a consistent JSON success payload.
 */
export function sendSuccess(
  res,
  { statusCode = HTTP_STATUS.OK, message = RESPONSE_MESSAGES.SUCCESS, data = {}, meta = {} } = {}
) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
    meta,
  });
}

/**
 * Sends a consistent JSON error payload.
 */
export function sendError(
  res,
  {
    statusCode = HTTP_STATUS.INTERNAL_SERVER_ERROR,
    message = RESPONSE_MESSAGES.INTERNAL_ERROR,
    code = null,
    errors = [],
  } = {}
) {
  return res.status(statusCode).json({
    success: false,
    message,
    code: code || defaultCodeForStatus(statusCode),
    errors,
  });
}

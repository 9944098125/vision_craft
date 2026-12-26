import { HTTP_STATUS } from '../constants/httpStatus.js';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { RESPONSE_MESSAGES } from '../constants/messages.js';
import { checkDatabaseReadiness } from '../config/database.js';
import { getHealthStatus } from '../services/healthService.js';
import { sendError, sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const checkHealth = asyncHandler(async (_req, res) => {
  const data = getHealthStatus();

  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: RESPONSE_MESSAGES.HEALTH_OK,
    data,
  });
});

export const checkReadiness = asyncHandler(async (_req, res) => {
  const dbReadiness = await checkDatabaseReadiness();

  if (!dbReadiness.ready) {
    return sendError(res, {
      statusCode: HTTP_STATUS.SERVICE_UNAVAILABLE,
      message: 'Service is not ready to serve database-dependent requests',
      code: ERROR_CODES.DATABASE_UNAVAILABLE,
      errors: [
        {
          field: 'database',
          message: `Database status is ${dbReadiness.status}`,
        },
      ],
    });
  }

  return sendSuccess(res, {
    statusCode: HTTP_STATUS.OK,
    message: 'VisionCraft API is ready',
    data: {
      service: 'visioncraft-api',
      version: 'v1',
      status: 'ready',
      database: dbReadiness,
      timestamp: new Date().toISOString(),
    },
  });
});

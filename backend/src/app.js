import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { requestLogger } from './middleware/requestLogger.js';
import { parseCookies } from './middleware/parseCookies.js';
import { sanitizeNoSql } from './middleware/sanitizeNoSql.js';
import { createRateLimiter } from './middleware/rateLimiter.js';
import { notFoundHandler } from './middleware/notFoundHandler.js';
import { errorHandler } from './middleware/errorHandler.js';
import { createApiRouter } from './routes/index.js';
import { sendSuccess } from './utils/apiResponse.js';

/**
 * Configures and returns the Express application without starting the HTTP listener.
 * Keeping app creation separate from server startup enables clean integration testing.
 */
export function createApp(options = {}) {
  const app = express();
  const allowedOrigins = options.clientOrigins ?? env.clientOrigins;
  const bodyLimit = options.bodyLimit ?? '1mb';

  app.disable('x-powered-by');
  app.use(helmet());

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
          return callback(null, true);
        }
        const err = new Error(`Origin ${origin} is not allowed by CORS policy`);
        err.name = 'CorsError';
        return callback(err);
      },
      credentials: true,
    })
  );

  app.use(requestLogger());
  app.use(parseCookies);
  app.use(express.json({ limit: bodyLimit }));
  app.use(express.urlencoded({ extended: true, limit: bodyLimit }));
  app.use(sanitizeNoSql);

  if (options.enableRateLimit !== false) {
    app.use('/api/v1', createRateLimiter(options.rateLimit));
  }

  app.get('/', (_req, res) =>
    sendSuccess(res, {
      message: 'VisionCraft API root. Use /api/v1/health for service status.',
      data: {
        name: 'VisionCraft API',
        version: 'v1',
        healthEndpoint: '/api/v1/health',
        readinessEndpoint: '/api/v1/health/ready',
      },
    })
  );

  app.use('/api/v1', createApiRouter({ enableRateLimit: options.enableRateLimit }));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();
export default app;

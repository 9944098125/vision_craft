import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';

let server;
let isShuttingDown = false;

async function startServer() {
  for (const warning of env.warnings) {
    logger.warn(warning);
  }

  const dbResult = await connectDatabase();
  logger.info('Database startup check completed', dbResult);

  const app = createApp();

  server = app.listen(env.PORT, () => {
    logger.info(`VisionCraft API listening on http://localhost:${env.PORT}`, {
      env: env.NODE_ENV,
      apiBase: `/api/v1`,
      allowedOrigins: env.clientOrigins,
    });
  });

  server.on('error', (error) => {
    logger.error('HTTP server failed to start', { message: error.message });
    process.exit(1);
  });
}

async function gracefulShutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;

  logger.info(`Received ${signal}; shutting down gracefully...`);

  const forceExitTimer = setTimeout(() => {
    logger.error('Graceful shutdown timed out; forcing exit');
    process.exit(1);
  }, 10000);
  forceExitTimer.unref?.();

  try {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
      logger.info('HTTP server closed');
    }

    await disconnectDatabase();
    clearTimeout(forceExitTimer);
    process.exit(0);
  } catch (error) {
    logger.error('Error during graceful shutdown', { message: error.message });
    clearTimeout(forceExitTimer);
    process.exit(1);
  }
}

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled Promise Rejection', {
    message: reason instanceof Error ? reason.message : String(reason),
  });
});

process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception', { message: error.message, stack: error.stack });
  gracefulShutdown('uncaughtException');
});

startServer().catch((error) => {
  logger.error('Fatal startup error', { message: error.message });
  process.exit(1);
});

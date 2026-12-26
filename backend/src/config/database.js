import mongoose from 'mongoose';
import { DB_STATES } from '../constants/messages.js';
import { env } from './env.js';
import { logger } from './logger.js';

let listenersRegistered = false;

function registerConnectionListeners() {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on('connected', () => {
    logger.info('MongoDB connection established');
  });

  mongoose.connection.on('disconnected', () => {
    logger.warn('MongoDB disconnected');
  });

  mongoose.connection.on('error', (error) => {
    logger.error('MongoDB connection error', { message: error.message });
  });
}

/**
 * Connects to MongoDB when configured (or using an explicit URI for isolated tests).
 * Returns connection status without fabricating a connection when unconfigured.
 */
export async function connectDatabase(uriOverride) {
  const uri = uriOverride ?? env.MONGODB_URI;
  if (!uri) {
    return { status: 'not_configured', connected: false };
  }

  registerConnectionListeners();

  if (mongoose.connection.readyState === 1) {
    return { status: 'connected', connected: true };
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
      // Test suites use isolated standalone mongod instances. Production keeps
      // the driver default so replica-set retryable writes remain available.
      ...(env.isTest ? { retryWrites: false } : {}),
    });
    return { status: 'connected', connected: true };
  } catch (error) {
    logger.error('Failed to connect to MongoDB', { message: error.message });
    if (env.isProduction) {
      throw error;
    }
    return { status: 'error', connected: false, error: error.message };
  }
}

/**
 * Gracefully closes the active MongoDB connection.
 */
export async function disconnectDatabase() {
  if (mongoose.connection.readyState === 0) {
    return;
  }

  await mongoose.connection.close();
  logger.info('MongoDB connection closed cleanly');
}

/**
 * Reports accurate current MongoDB connection state for liveness health checks.
 */
export function getDatabaseStatus() {
  const readyState = mongoose.connection.readyState;
  const configured = Boolean(env.MONGODB_URI) || readyState === 1;

  if (!configured) {
    return {
      configured: false,
      status: 'not_configured',
    };
  }

  return {
    configured: true,
    status: DB_STATES[readyState] ?? 'unknown',
  };
}

/**
 * Actively verifies whether MongoDB can serve database-dependent requests.
 */
export async function checkDatabaseReadiness() {
  const readyState = mongoose.connection.readyState;
  if (readyState !== 1 || !mongoose.connection.db) {
    return {
      ready: false,
      configured: Boolean(env.MONGODB_URI),
      status:
        env.MONGODB_URI || readyState !== 0
          ? (DB_STATES[readyState] ?? 'disconnected')
          : 'not_configured',
    };
  }

  try {
    await mongoose.connection.db.admin().ping();
    return {
      ready: true,
      configured: true,
      status: 'connected',
    };
  } catch (error) {
    logger.error('MongoDB readiness ping failed', { message: error.message });
    return {
      ready: false,
      configured: true,
      status: 'error',
    };
  }
}

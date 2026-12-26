export const RESPONSE_MESSAGES = Object.freeze({
  SUCCESS: 'Operation completed successfully',
  HEALTH_OK: 'VisionCraft API is healthy',
  NOT_FOUND: 'The requested resource was not found',
  VALIDATION_ERROR: 'Request validation failed',
  INTERNAL_ERROR: 'Something went wrong',
  SERVICE_UNAVAILABLE: 'Service is temporarily unavailable',
});

export const DB_STATES = Object.freeze({
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
  99: 'uninitialized',
});

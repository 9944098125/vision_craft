/**
 * Returns a MongoDB sort object limited strictly to allowlisted field names.
 */
export function buildSafeSort(
  sortBy,
  sortOrder = 'desc',
  allowedFields = ['createdAt', 'updatedAt'],
  fallbackField = 'updatedAt'
) {
  const field = allowedFields.includes(sortBy) ? sortBy : fallbackField;
  const direction = String(sortOrder).toLowerCase() === 'asc' ? 1 : -1;
  return { [field]: direction };
}

/**
 * Extracts only allowlisted keys from an input object to prevent mass assignment.
 */
export function pickAllowedFields(source = {}, allowedKeys = []) {
  const result = {};
  if (!source || typeof source !== 'object') {
    return result;
  }

  for (const key of allowedKeys) {
    if (Object.prototype.hasOwnProperty.call(source, key) && source[key] !== undefined) {
      result[key] = source[key];
    }
  }
  return result;
}

/**
 * Strips undefined/sensitive keys when serializing Mongoose documents.
 */
export function stripSensitiveFields(target, sensitiveKeys = ['passwordHash', 'tokenHash', '__v']) {
  if (!target || typeof target !== 'object') return target;
  for (const key of sensitiveKeys) {
    delete target[key];
  }
  return target;
}

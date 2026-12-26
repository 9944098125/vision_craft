function sanitizeObjectInPlace(target) {
  if (!target || typeof target !== 'object') return;

  if (Array.isArray(target)) {
    for (const item of target) {
      sanitizeObjectInPlace(item);
    }
    return;
  }

  for (const key of Object.keys(target)) {
    if (key.startsWith('$') || key.includes('.')) {
      delete target[key];
      continue;
    }
    sanitizeObjectInPlace(target[key]);
  }
}

/**
 * Removes MongoDB operator keys (`$`-prefixed or dotted paths) from incoming requests.
 * Mutates objects in place so it stays compatible with Express 5 read-only getters.
 */
export function sanitizeNoSql(req, _res, next) {
  if (req.body && typeof req.body === 'object') {
    sanitizeObjectInPlace(req.body);
  }
  if (req.params && typeof req.params === 'object') {
    sanitizeObjectInPlace(req.params);
  }
  if (req.query && typeof req.query === 'object') {
    sanitizeObjectInPlace(req.query);
  }
  next();
}

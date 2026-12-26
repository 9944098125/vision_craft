/**
 * Lightweight cookie header parser populating `req.cookies`.
 * Avoids an extra dependency while handling URL-encoded values and `=` signs cleanly.
 */
export function parseCookies(req, _res, next) {
  const cookies = {};
  const header = req.headers?.cookie;

  if (header && typeof header === 'string') {
    for (const pair of header.split(';')) {
      const separatorIndex = pair.indexOf('=');
      if (separatorIndex === -1) continue;

      const key = pair.slice(0, separatorIndex).trim();
      const rawValue = pair.slice(separatorIndex + 1).trim();
      if (!key) continue;

      try {
        cookies[key] = decodeURIComponent(rawValue);
      } catch {
        cookies[key] = rawValue;
      }
    }
  }

  req.cookies = cookies;
  next();
}

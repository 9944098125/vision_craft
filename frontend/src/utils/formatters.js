/**
 * Formats seconds into a short human-readable uptime string.
 */
export function formatUptime(totalSeconds) {
  if (typeof totalSeconds !== 'number' || Number.isNaN(totalSeconds)) {
    return '—';
  }
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const minutes = Math.floor(totalSeconds / 60);
  if (minutes < 60) return `${minutes}m ${totalSeconds % 60}s`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m`;
}

/**
 * Formats an ISO timestamp into a concise relative edited string.
 */
export function formatRelativeTime(value, timeZone) {
  if (!value) return 'Just now';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';

  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSeconds < 45) return 'Just now';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  const validTimeZone = getValidTimeZone(timeZone);
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    ...(validTimeZone ? { timeZone: validTimeZone } : {}),
  });
}

function getValidTimeZone(timeZone) {
  if (!timeZone) return undefined;
  try {
    new Intl.DateTimeFormat('en', { timeZone });
    return timeZone;
  } catch {
    return undefined;
  }
}

export function formatTimestamp(value, timeZone = 'UTC', dateFormat = 'locale') {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const safeTimeZone = getValidTimeZone(timeZone) || 'UTC';
  const options = {
    timeZone: safeTimeZone,
    hour: 'numeric',
    minute: '2-digit',
  };
  if (dateFormat === 'mdy') {
    options.month = '2-digit';
    options.day = '2-digit';
    options.year = 'numeric';
    return new Intl.DateTimeFormat('en-US', options).format(date);
  }
  if (dateFormat === 'dmy') {
    options.day = '2-digit';
    options.month = '2-digit';
    options.year = 'numeric';
    return new Intl.DateTimeFormat('en-GB', options).format(date);
  }
  if (dateFormat === 'ymd') {
    options.year = 'numeric';
    options.month = '2-digit';
    options.day = '2-digit';
    return new Intl.DateTimeFormat('sv-SE', options).format(date);
  }
  return new Intl.DateTimeFormat(undefined, {
    timeZone: safeTimeZone,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

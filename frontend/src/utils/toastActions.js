/**
 * Lightweight in-memory callback registry so Redux notification state remains
 * strictly serializable while still supporting Undo / action buttons on toasts.
 */
const actionRegistry = new Map();

export function registerToastAction(id, handler) {
  if (typeof handler === 'function') {
    actionRegistry.set(id, handler);
  }
}

export function runToastAction(id) {
  const handler = actionRegistry.get(id);
  if (handler) {
    actionRegistry.delete(id);
    handler();
  }
}

export function unregisterToastAction(id) {
  actionRegistry.delete(id);
}

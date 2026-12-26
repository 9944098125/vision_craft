import { useCallback, useMemo } from 'react';
import { useDispatch } from 'react-redux';
import { addNotification, removeNotification } from '@/store/slices/notificationSlice';
import { NOTIFICATION_TYPES } from '@/constants/app';
import { registerToastAction, unregisterToastAction } from '@/utils/toastActions';

let clientToastCounter = 1;

/**
 * Convenience hook for triggering reusable toast notifications (including Undo actions)
 * from any component while keeping Redux state strictly serializable.
 */
export function useNotification() {
  const dispatch = useDispatch();

  const notify = useCallback(
    ({ onAction, ...payload }) => {
      const id = payload.id ?? `vc-toast-${clientToastCounter++}`;
      if (onAction) {
        registerToastAction(id, onAction);
      }
      dispatch(addNotification({ ...payload, id }));
      return id;
    },
    [dispatch]
  );

  const dismiss = useCallback(
    (id) => {
      unregisterToastAction(id);
      dispatch(removeNotification(id));
    },
    [dispatch]
  );

  const success = useCallback(
    (message, title = 'Success', options = {}) =>
      notify({ type: NOTIFICATION_TYPES.SUCCESS, title, message, ...options }),
    [notify]
  );

  const error = useCallback(
    (message, title = 'Error', options = {}) =>
      notify({ type: NOTIFICATION_TYPES.ERROR, title, message, ...options }),
    [notify]
  );

  const info = useCallback(
    (message, title = 'Notice', options = {}) =>
      notify({ type: NOTIFICATION_TYPES.INFO, title, message, ...options }),
    [notify]
  );

  const warning = useCallback(
    (message, title = 'Warning', options = {}) =>
      notify({ type: NOTIFICATION_TYPES.WARNING, title, message, ...options }),
    [notify]
  );

  return useMemo(
    () => ({ notify, dismiss, success, error, info, warning }),
    [notify, dismiss, success, error, info, warning]
  );
}

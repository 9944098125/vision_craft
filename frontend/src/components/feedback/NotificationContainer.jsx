import { useDispatch, useSelector } from 'react-redux';
import { AnimatePresence } from 'framer-motion';
import { removeNotification } from '@/store/slices/notificationSlice';
import { Toast } from '@/components/ui/Toast';
import { runToastAction, unregisterToastAction } from '@/utils/toastActions';

export function NotificationContainer() {
  const items = useSelector((state) => state.notifications.items);
  const dispatch = useDispatch();

  const handleDismiss = (id) => {
    unregisterToastAction(id);
    dispatch(removeNotification(id));
  };

  const handleAction = (id) => {
    runToastAction(id);
    dispatch(removeNotification(id));
  };

  return (
    <div className="pointer-events-none fixed right-4 bottom-4 z-[60] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2">
      <AnimatePresence initial={false}>
        {items.map((item) => (
          <Toast
            key={item.id}
            {...item}
            onDismiss={handleDismiss}
            onAction={item.actionLabel ? handleAction : undefined}
          />
        ))}
      </AnimatePresence>
    </div>
  );
}

export default NotificationContainer;

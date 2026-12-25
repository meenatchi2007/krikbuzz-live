import { useNotifications } from '../context/NotificationContext';

export function useNotificationCount() {
  const { unreadCount } = useNotifications();
  return { unreadCount };
}

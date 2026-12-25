import { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { notificationApi } from '../services/api';

const NotificationContext = createContext(null);

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || window.location.origin;

export function NotificationProvider({ children }) {
  const { isAuthenticated, token } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const socketRef = useRef(null);

  const load = useCallback(async () => {
    if (!isAuthenticated) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    setLoading(true);
    try {
      const data = await notificationApi.list(null);
      setNotifications(data.notifications || []);
      setUnreadCount(Number(data.unreadCount) || 0);
    } catch {
      // silently fail — UI shows stale data
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    load();
  }, [load, token]);

  // Single persistent Socket.IO connection for the entire app
  useEffect(() => {
    if (!isAuthenticated || !token) {
      socketRef.current?.disconnect();
      socketRef.current = null;
      return;
    }
    if (socketRef.current?.connected) return;

    const socket = io(SOCKET_URL, {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      auth: { token },
    });

    socket.on('connect', () => socket.emit('auth', { token }));

    socket.on('notification', (evt) => {
      const notif = evt?.notification;
      if (!notif) return;
      setNotifications((prev) => {
        const id = notif.id || notif._id;
        if (prev.some((n) => (n.id || n._id) === id)) return prev;
        return [notif, ...prev].slice(0, 100);
      });
      if (!notif.read) setUnreadCount((c) => c + 1);
    });

    socketRef.current = socket;
    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [isAuthenticated, token]);

  const markRead = useCallback(async (notif) => {
    if (!notif || notif.read) return;
    const id = notif.id || notif._id;
    await notificationApi.markRead(id);
    setNotifications((prev) =>
      prev.map((n) => ((n.id || n._id) === id ? { ...n, read: true } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));
  }, []);

  const markAllRead = useCallback(async (matchId = null) => {
    await notificationApi.markAllRead(matchId);
    setNotifications((prev) =>
      matchId
        ? prev.map((n) => (n.matchId === matchId ? { ...n, read: true } : n))
        : prev.map((n) => ({ ...n, read: true }))
    );
    if (matchId) {
      // Recount unread from remaining notifications after partial mark
      setNotifications((prev) => {
        const remaining = prev.filter((n) => !n.read).length;
        setUnreadCount(remaining);
        return prev;
      });
    } else {
      setUnreadCount(0);
    }
  }, []);

  const clearAll = useCallback(async (matchId = null) => {
    await notificationApi.clearAll(matchId);
    if (matchId) {
      setNotifications((prev) => {
        const remaining = prev.filter((n) => n.matchId !== matchId);
        setUnreadCount(remaining.filter((n) => !n.read).length);
        return remaining;
      });
    } else {
      setNotifications([]);
      setUnreadCount(0);
    }
  }, []);

  return (
    <NotificationContext.Provider value={{
      notifications,
      unreadCount,
      loading,
      load,
      markRead,
      markAllRead,
      clearAll,
      socket: socketRef,
    }}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotifications must be used inside NotificationProvider');
  return ctx;
}

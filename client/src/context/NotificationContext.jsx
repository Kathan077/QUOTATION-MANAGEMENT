import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { notificationApi } from '../api/notificationApi';
import { useAuth } from '../hooks/useAuth';

const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [summary, setSummary] = useState({
    unreadCount: 0,
    dueTodayCount: 0,
    overdueCount: 0,
    upcomingCount: 0,
  });

  const refreshSummary = useCallback(async () => {
    if (!isAuthenticated) {
      setSummary({ unreadCount: 0, dueTodayCount: 0, overdueCount: 0, upcomingCount: 0 });
      return;
    }
    try {
      const data = await notificationApi.getRemindersSummary();
      if (data) {
        setSummary((prev) => ({
          ...prev,
          ...data,
          unreadCount: data.unreadNotifications ?? data.unreadCount ?? 0,
        }));
      }
    } catch {
      // Keep previous summary on transient network errors
    }
  }, [isAuthenticated]);

  useEffect(() => {
    refreshSummary();
  }, [refreshSummary]);

  return (
    <NotificationContext.Provider value={{ summary, refreshSummary }}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return ctx;
}

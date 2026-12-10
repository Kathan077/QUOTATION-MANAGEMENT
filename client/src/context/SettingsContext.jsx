import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { settingsApi } from '../api/settingsApi';
import { useAuth } from '../hooks/useAuth';

const SettingsContext = createContext(null);

export function SettingsProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(false);

  const fetchSettings = useCallback(async () => {
    if (!isAuthenticated) {
      setSettings(null);
      return;
    }
    setLoading(true);
    try {
      const data = await settingsApi.getSettings();
      setSettings(data.settings || data);
    } catch {
      // Non-blocking if settings fail to load
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  return (
    <SettingsContext.Provider
      value={{
        settings,
        loading,
        refreshSettings: fetchSettings,
        setSettings,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return ctx;
}

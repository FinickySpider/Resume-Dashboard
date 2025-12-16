import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { AppState, AppSettings, MasterProfile } from '../types';
import { initializeSettings, getSettings, saveSettings, getDefaultMasterProfile } from '../db';

interface AppContextType extends AppState {
  settings: AppSettings | undefined;
  currentProfile: MasterProfile | undefined;
  setCurrentProfile: (profile: MasterProfile | undefined) => void;
  updateSettings: (settings: Partial<AppSettings>) => Promise<void>;
  refreshSettings: () => Promise<void>;
  setError: (error: string | undefined) => void;
  setLoading: (loading: boolean) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>({
    isInitialized: false,
    isLoading: true,
  });
  const [settings, setSettingsState] = useState<AppSettings | undefined>();
  const [currentProfile, setCurrentProfile] = useState<MasterProfile | undefined>();

  // Initialize app on mount
  useEffect(() => {
    async function initialize() {
      try {
        // Initialize settings
        const appSettings = await initializeSettings();
        setSettingsState(appSettings);

        // Load default profile if exists
        const defaultProfile = await getDefaultMasterProfile();
        if (defaultProfile) {
          setCurrentProfile(defaultProfile);
          setState(prev => ({ ...prev, currentProfileId: defaultProfile.id }));
        }

        setState(prev => ({
          ...prev,
          isInitialized: true,
          isLoading: false,
          settings: appSettings,
        }));
      } catch (error) {
        console.error('Failed to initialize app:', error);
        setState(prev => ({
          ...prev,
          isInitialized: true,
          isLoading: false,
          error: 'Failed to initialize application',
        }));
      }
    }

    initialize();
  }, []);

  const updateSettings = useCallback(async (newSettings: Partial<AppSettings>) => {
    await saveSettings(newSettings);
    const updated = await getSettings();
    setSettingsState(updated);
  }, []);

  // Apply theme when settings change
  useEffect(() => {
    if (!settings) return;
    
    const applyTheme = (theme: 'light' | 'dark' | 'system') => {
      const root = document.documentElement;
      if (theme === 'dark') {
        root.classList.add('dark');
      } else if (theme === 'light') {
        root.classList.remove('dark');
      } else {
        // System preference
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        if (prefersDark) {
          root.classList.add('dark');
        } else {
          root.classList.remove('dark');
        }
      }
    };
    
    applyTheme(settings.theme);
    
    // Listen for system theme changes if using system theme
    if (settings.theme === 'system') {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      const handler = (e: MediaQueryListEvent) => {
        if (e.matches) {
          document.documentElement.classList.add('dark');
        } else {
          document.documentElement.classList.remove('dark');
        }
      };
      mediaQuery.addEventListener('change', handler);
      return () => mediaQuery.removeEventListener('change', handler);
    }
  }, [settings?.theme]);

  const refreshSettings = useCallback(async () => {
    const updated = await getSettings();
    setSettingsState(updated);
  }, []);

  const setError = useCallback((error: string | undefined) => {
    setState(prev => ({ ...prev, error }));
  }, []);

  const setLoading = useCallback((isLoading: boolean) => {
    setState(prev => ({ ...prev, isLoading }));
  }, []);

  const value: AppContextType = {
    ...state,
    settings,
    currentProfile,
    setCurrentProfile,
    updateSettings,
    refreshSettings,
    setError,
    setLoading,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}

export function useSettings() {
  const { settings, updateSettings, refreshSettings } = useApp();
  return { settings, updateSettings, refreshSettings };
}

export function useCurrentProfile() {
  const { currentProfile, setCurrentProfile } = useApp();
  return { currentProfile, setCurrentProfile };
}

import { useEffect, useState } from 'react';

export interface AppSettings {
  autoSaveSingle: boolean;
  autoSaveBulk: boolean;
}

const SETTINGS_KEY = 'spamguard_settings';

const DEFAULT_SETTINGS: AppSettings = {
  autoSaveSingle: true,
  autoSaveBulk: true,
};

export function useSettings() {
  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return DEFAULT_SETTINGS;
      return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  useEffect(() => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }, [settings]);

  const updateSettings = (patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  return { settings, updateSettings };
}

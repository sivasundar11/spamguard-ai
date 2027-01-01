import { useState } from 'react';
import {
  Activity,
  Database,
  Loader2,
  Moon,
  Server,
  Sun,
  Trash2,
} from 'lucide-react';
import type { AppSettings } from '../hooks/useSettings';
import type { ThemeMode } from '../hooks/useTheme';
import { extractApiError, spamGuardApi } from '../services/api';
import type { HealthResponse } from '../types';

interface SettingsPageProps {
  theme: ThemeMode;
  onSetTheme: (theme: ThemeMode) => void;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  health: HealthResponse | null;
  onRunHealthCheck: () => Promise<void>;
  onHistoryCleared: () => void;
  onNotify: (toast: {
    type: 'success' | 'error' | 'info';
    title: string;
    description?: string;
  }) => void;
}

export function SettingsPage({
  theme,
  onSetTheme,
  settings,
  onUpdateSettings,
  health,
  onRunHealthCheck,
  onHistoryCleared,
  onNotify,
}: SettingsPageProps) {
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);

  const handleHealthTest = async () => {
    setCheckingHealth(true);
    try {
      await onRunHealthCheck();
      onNotify({
        type: 'success',
        title: 'Health Check Complete',
        description: 'Backend API and dependencies status refreshed.',
      });
    } finally {
      setCheckingHealth(false);
    }
  };

  const handleClearAll = async () => {
    setClearing(true);
    try {
      const res = await spamGuardApi.purgeHistory();
      setConfirmClear(false);
      onHistoryCleared();
      onNotify({
        type: 'success',
        title: 'History Cleared',
        description: `Removed ${res.deleted_count} record(s) from MongoDB.`,
      });
    } catch (err) {
      onNotify({
        type: 'error',
        title: 'Clear Failed',
        description: extractApiError(err),
      });
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Theme Selection */}
      <div className="sg-card p-6">
        <h2 className="text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
          Appearance & Theme
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Switch between Cyber Dark mode and high-contrast Light mode.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => onSetTheme('dark')}
            className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-all ${
              theme === 'dark'
                ? 'border-[#6366F1] bg-[#6366F1]/10'
                : 'border-slate-200 hover:border-slate-300 dark:border-slate-700'
            }`}
          >
            <div className="rounded-xl bg-[#0B1120] p-2.5 text-[#22D3EE]">
              <Moon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                Cyber Dark Mode
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Deep navy surface (#0B1120) with elevated slate cards
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSetTheme('light')}
            className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-all ${
              theme === 'light'
                ? 'border-[#6366F1] bg-[#6366F1]/10'
                : 'border-slate-200 hover:border-slate-300 dark:border-slate-700'
            }`}
          >
            <div className="rounded-xl bg-amber-100 p-2.5 text-amber-600">
              <Sun className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                Clean Light Mode
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Bright enterprise workspace with crisp slate borders
              </p>
            </div>
          </button>
        </div>
      </div>

      {/* Persistence Preferences */}
      <div className="sg-card p-6">
        <h2 className="text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
          MongoDB Logging Preferences
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Control whether single and bulk email analyses are automatically saved to MongoDB history.
        </p>

        <div className="mt-4 space-y-4">
          <label className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 p-4 dark:border-slate-700/70">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-[#F8FAFC]">
                Auto-save single email classifications
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Persist every prediction from Detect Spam in MongoDB
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.autoSaveSingle}
              onChange={(e) =>
                onUpdateSettings({ autoSaveSingle: e.target.checked })
              }
              className="h-4 w-4 accent-[#6366F1]"
            />
          </label>

          <label className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 p-4 dark:border-slate-700/70">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-[#F8FAFC]">
                Auto-save bulk CSV scan results
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Include batch CSV email predictions in History & Analytics
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.autoSaveBulk}
              onChange={(e) =>
                onUpdateSettings({ autoSaveBulk: e.target.checked })
              }
              className="h-4 w-4 accent-[#6366F1]"
            />
          </label>
        </div>
      </div>

      {/* Backend Diagnostics */}
      <div className="sg-card p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
              System & Service Health
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Live status verified via <code className="font-mono">GET /api/health</code>
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleHealthTest()}
            disabled={checkingHealth}
            className="inline-flex items-center gap-2 rounded-xl bg-[#6366F1] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5558E6] disabled:opacity-60"
          >
            {checkingHealth ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Activity className="h-3.5 w-3.5" />
            )}
            Run Health Check
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700/60 dark:bg-[#0B1120]">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Server className="h-4 w-4 text-[#6366F1]" />
              Backend API
            </div>
            <p className="mt-2 text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
              {health ? health.status.toUpperCase() : 'UNKNOWN'}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700/60 dark:bg-[#0B1120]">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Activity className="h-4 w-4 text-[#22D3EE]" />
              TensorFlow BiLSTM Model
            </div>
            <p className="mt-2 text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
              {health?.model_loaded ? 'Loaded & Ready' : 'Not Loaded'}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700/60 dark:bg-[#0B1120]">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Database className="h-4 w-4 text-[#22C55E]" />
              MongoDB Connection
            </div>
            <p className="mt-2 text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
              {health?.database_connected ? 'Connected' : 'Disconnected'}
            </p>
          </div>
        </div>
      </div>

      {/* Danger Zone */}
      <div className="sg-card border-red-500/25 p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold text-[#EF4444]">
              Clear Stored Classification History
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Permanently remove all email analysis logs from the MongoDB database. Model weights remain intact.
            </p>
          </div>
          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2 text-xs font-semibold text-[#EF4444] hover:bg-red-500/20"
            >
              <Trash2 className="h-4 w-4" />
              Purge History
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleClearAll()}
                disabled={clearing}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#EF4444] px-4 py-2 text-xs font-semibold text-white hover:bg-red-600 disabled:opacity-50"
              >
                {clearing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Confirm Purge
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

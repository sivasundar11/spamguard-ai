import { useCallback, useEffect, useState } from 'react';
import { ToastContainer } from './components/ToastContainer';
import { useSettings } from './hooks/useSettings';
import { useTheme } from './hooks/useTheme';
import { useToast } from './hooks/useToast';
import { DashboardLayout } from './layouts/DashboardLayout';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { BulkDetectionPage } from './pages/BulkDetectionPage';
import { DashboardPage } from './pages/DashboardPage';
import { DetectSpamPage } from './pages/DetectSpamPage';
import { EmailHistoryPage } from './pages/EmailHistoryPage';
import { ModelInfoPage } from './pages/ModelInfoPage';
import { SettingsPage } from './pages/SettingsPage';
import { extractApiError, spamGuardApi } from './services/api';
import type {
  AnalyticsResponse,
  HealthResponse,
  ModelInfoResponse,
  NavPage,
} from './types';

export function App() {
  const [activePage, setActivePage] = useState<NavPage>('dashboard');
  const { theme, setTheme, toggleTheme } = useTheme();
  const { toasts, showToast, dismissToast } = useToast();
  const { settings, updateSettings } = useSettings();

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [modelInfo, setModelInfo] = useState<ModelInfoResponse | null>(null);
  const [modelInfoLoading, setModelInfoLoading] = useState(false);
  const [historyRefreshSignal, setHistoryRefreshSignal] = useState(0);

  const fetchHealth = useCallback(async () => {
    try {
      const h = await spamGuardApi.getHealth();
      setHealth(h);
    } catch {
      setHealth({
        status: 'degraded',
        service: 'SpamGuard AI Backend',
        model_loaded: false,
        database_connected: false,
        timestamp: new Date().toISOString(),
      });
    }
  }, []);

  const fetchAnalytics = useCallback(async () => {
    setAnalyticsLoading(true);
    try {
      const data = await spamGuardApi.getAnalytics();
      setAnalytics(data);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Analytics Sync Error',
        description: extractApiError(err),
      });
    } finally {
      setAnalyticsLoading(false);
    }
  }, [showToast]);

  const fetchModelInfo = useCallback(async () => {
    setModelInfoLoading(true);
    try {
      const info = await spamGuardApi.getModelInfo();
      setModelInfo(info);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Model Info Unavailable',
        description: extractApiError(err),
      });
    } finally {
      setModelInfoLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    let cancelled = false;
    async function initDashboard() {
      const [healthRes, analyticsRes, modelRes] = await Promise.allSettled([
        spamGuardApi.getHealth(),
        spamGuardApi.getAnalytics(),
        spamGuardApi.getModelInfo(),
      ]);
      if (cancelled) return;
      if (healthRes.status === 'fulfilled') {
        setHealth(healthRes.value);
      } else {
        setHealth({
          status: 'degraded',
          service: 'SpamGuard AI Backend',
          model_loaded: false,
          database_connected: false,
          timestamp: new Date().toISOString(),
        });
      }
      if (analyticsRes.status === 'fulfilled') {
        setAnalytics(analyticsRes.value);
      }
      if (modelRes.status === 'fulfilled') {
        setModelInfo(modelRes.value);
      }
    }
    void initDashboard();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleDataChanged = useCallback(() => {
    setHistoryRefreshSignal((n) => n + 1);
    void fetchAnalytics();
  }, [fetchAnalytics]);

  const handleNavigate = (page: NavPage) => {
    setActivePage(page);
    if (page === 'dashboard' || page === 'analytics') {
      void fetchAnalytics();
    } else if (page === 'model-info' && !modelInfo) {
      void fetchModelInfo();
    } else if (page === 'settings') {
      void fetchHealth();
    }
  };

  return (
    <>
      <DashboardLayout
        activePage={activePage}
        onNavigate={handleNavigate}
        theme={theme}
        onToggleTheme={toggleTheme}
        health={health}
      >
        {activePage === 'dashboard' && (
          <DashboardPage
            analytics={analytics}
            loading={analyticsLoading}
            onRefresh={() => void fetchAnalytics()}
            onNavigate={handleNavigate}
          />
        )}
        {activePage === 'detect' && (
          <DetectSpamPage
            autoSaveToHistory={settings.autoSaveSingle}
            onPredictionSaved={handleDataChanged}
            onNotify={showToast}
          />
        )}
        {activePage === 'bulk' && (
          <BulkDetectionPage
            autoSaveToHistory={settings.autoSaveBulk}
            onBulkSaved={handleDataChanged}
            onNotify={showToast}
          />
        )}
        {activePage === 'history' && (
          <EmailHistoryPage
            refreshSignal={historyRefreshSignal}
            onHistoryChanged={handleDataChanged}
            onNotify={showToast}
          />
        )}
        {activePage === 'analytics' && <AnalyticsPage analytics={analytics} />}
        {activePage === 'model-info' && (
          <ModelInfoPage modelInfo={modelInfo} loading={modelInfoLoading} />
        )}
        {activePage === 'settings' && (
          <SettingsPage
            theme={theme}
            onSetTheme={setTheme}
            settings={settings}
            onUpdateSettings={updateSettings}
            health={health}
            onRunHealthCheck={fetchHealth}
            onHistoryCleared={handleDataChanged}
            onNotify={showToast}
          />
        )}
      </DashboardLayout>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

export default App;

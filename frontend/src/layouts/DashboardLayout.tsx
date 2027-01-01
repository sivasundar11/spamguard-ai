import { useState, type ReactNode } from 'react';
import {
  BarChart3,
  BrainCircuit,
  FileSpreadsheet,
  History,
  LayoutDashboard,
  Menu,
  Moon,
  ScanSearch,
  Settings,
  Shield,
  Sun,
  X,
} from 'lucide-react';
import type { HealthResponse, NavPage } from '../types';
import type { ThemeMode } from '../hooks/useTheme';

interface DashboardLayoutProps {
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  health: HealthResponse | null;
  children: ReactNode;
}

const NAV_ITEMS: { id: NavPage; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'detect', label: 'Detect Spam', icon: ScanSearch },
  { id: 'bulk', label: 'Bulk Detection', icon: FileSpreadsheet },
  { id: 'history', label: 'Email History', icon: History },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'model-info', label: 'Model Information', icon: BrainCircuit },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const PAGE_TITLES: Record<NavPage, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Security Overview',
    subtitle: 'Real-time spam telemetry and classification activity',
  },
  detect: {
    title: 'Email Threat Scanner',
    subtitle: 'Analyze single messages using the trained Bidirectional LSTM model',
  },
  bulk: {
    title: 'Bulk CSV Inspection',
    subtitle: 'Batch classify email datasets and export threat intelligence reports',
  },
  history: {
    title: 'Classification History',
    subtitle: 'Search, filter, and audit stored MongoDB classification logs',
  },
  analytics: {
    title: 'Threat Analytics',
    subtitle: 'Volume trends, class distribution, and model accuracy insights',
  },
  'model-info': {
    title: 'Model Intelligence & Evaluation',
    subtitle: 'Verified training metrics, confusion matrix, and TensorFlow architecture',
  },
  settings: {
    title: 'Platform Settings',
    subtitle: 'Theme preferences, system diagnostics, and data management',
  },
};

export function DashboardLayout({
  activePage,
  onNavigate,
  theme,
  onToggleTheme,
  health,
  children,
}: DashboardLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelect = (page: NavPage) => {
    onNavigate(page);
    setMobileOpen(false);
  };

  const currentMeta = PAGE_TITLES[activePage];
  const isHealthy = health?.status === 'healthy';

  const sidebarBody = (
    <div className="flex h-full flex-col justify-between px-3 py-5">
      <div>
        <div className="flex items-center justify-between px-2.5 pb-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#6366F1] text-white shadow-sm">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
                SpamGuard AI
              </p>
              <p className="text-[11px] font-medium text-slate-500 dark:text-[#22D3EE]">
                BiLSTM Threat Engine
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-1" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                id={`nav-${item.id}`}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-all duration-150 ${
                  active
                    ? 'bg-[#6366F1] text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-[#F8FAFC]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-700/60 dark:bg-[#0B1120]/70">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Inference Status
          </span>
          <span className="flex items-center gap-1.5 text-[11px] font-semibold">
            <span
              className={`h-2 w-2 rounded-full ${
                health === null
                  ? 'bg-slate-400'
                  : isHealthy
                    ? 'bg-[#22C55E]'
                    : 'bg-amber-400'
              }`}
            />
            <span
              className={
                health === null
                  ? 'text-slate-500'
                  : isHealthy
                    ? 'text-[#22C55E]'
                    : 'text-amber-500'
              }
            >
              {health === null ? 'Checking' : isHealthy ? 'Online' : 'Degraded'}
            </span>
          </span>
        </div>
        <div className="mt-2 space-y-1 text-[11px] text-slate-500 dark:text-slate-400">
          <div className="flex justify-between">
            <span>BiLSTM Model</span>
            <span className="font-mono font-medium text-slate-700 dark:text-slate-200">
              {health?.model_loaded ? 'Loaded' : 'Unavailable'}
            </span>
          </div>
          <div className="flex justify-between">
            <span>MongoDB</span>
            <span className="font-mono font-medium text-slate-700 dark:text-slate-200">
              {health?.database_connected ? 'Connected' : 'Offline'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 dark:bg-[#0B1120] dark:text-[#F8FAFC]">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200 bg-white dark:border-slate-800/80 dark:bg-[#151F32] lg:block">
        {sidebarBody}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-50 w-64 border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-[#151F32]">
            {sidebarBody}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex min-h-screen flex-col lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/85 px-4 py-3.5 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#0B1120]/85 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
                aria-label="Open navigation menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC] sm:text-xl">
                  {currentMeta.title}
                </h1>
                <p className="hidden truncate text-xs text-slate-500 dark:text-slate-400 sm:block">
                  {currentMeta.subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                id="theme-toggle-btn"
                type="button"
                onClick={onToggleTheme}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700/80 dark:bg-[#151F32] dark:text-slate-200 dark:hover:bg-slate-800"
                aria-label="Toggle color theme"
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="h-4 w-4 text-amber-400" />
                    <span className="hidden sm:inline">Light Mode</span>
                  </>
                ) : (
                  <>
                    <Moon className="h-4 w-4 text-[#6366F1]" />
                    <span className="hidden sm:inline">Dark Mode</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}

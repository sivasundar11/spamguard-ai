import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Mail,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ClassificationBadge } from '../components/ClassificationBadge';
import { StatCard } from '../components/StatCard';
import type { AnalyticsResponse, NavPage } from '../types';

interface DashboardPageProps {
  analytics: AnalyticsResponse | null;
  loading: boolean;
  onRefresh: () => void;
  onNavigate: (page: NavPage) => void;
}

const PIE_COLORS: Record<'SPAM' | 'HAM', string> = {
  SPAM: '#EF4444',
  HAM: '#22C55E',
};

function formatDateTime(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function DashboardPage({
  analytics,
  loading,
  onRefresh,
  onNavigate,
}: DashboardPageProps) {
  const total = analytics?.total_emails ?? 0;
  const spamCount = analytics?.spam_count ?? 0;
  const hamCount = analytics?.ham_count ?? 0;
  const spamPct = analytics?.spam_percentage ?? 0;
  const hamPct = analytics?.ham_percentage ?? 0;
  const distribution = analytics?.distribution ?? [
    { name: 'SPAM' as const, value: 0 },
    { name: 'HAM' as const, value: 0 },
  ];
  const dailyCounts = analytics?.daily_counts ?? [];
  const recentEmails = analytics?.recent_emails ?? [];

  return (
    <div className="space-y-6">
      {/* Quick Action Bar */}
      <div className="sg-card flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
            Real-Time Email Security Telemetry
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            All metrics below are aggregated live from MongoDB classification history and our trained TensorFlow BiLSTM model.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-[#0B1120] dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => onNavigate('bulk')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-[#0B1120] dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Bulk CSV Scan
          </button>
          <button
            type="button"
            onClick={() => onNavigate('detect')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#6366F1] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#5558E6]"
          >
            Analyze Email
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Emails Analyzed"
          value={total.toLocaleString()}
          subtext={`Avg confidence: ${(analytics?.average_confidence ?? 0).toFixed(1)}%`}
          icon={<Mail className="h-5 w-5" />}
          tone="primary"
        />
        <StatCard
          label="Spam Emails Detected"
          value={spamCount.toLocaleString()}
          subtext="Flagged threats & unwanted mail"
          icon={<ShieldAlert className="h-5 w-5" />}
          tone="danger"
        />
        <StatCard
          label="Legitimate Emails (Ham)"
          value={hamCount.toLocaleString()}
          subtext="Verified safe communications"
          icon={<ShieldCheck className="h-5 w-5" />}
          tone="success"
        />
        <StatCard
          label="Spam Detection Rate"
          value={`${spamPct.toFixed(1)}%`}
          subtext={`${hamPct.toFixed(1)}% legitimate ratio`}
          icon={<Activity className="h-5 w-5" />}
          tone="accent"
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="sg-card p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                Daily Email Classification Volume
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Spam vs Ham volume grouped by analysis date
              </p>
            </div>
          </div>
          {dailyCounts.length === 0 ? (
            <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 text-center dark:border-slate-700/70">
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                No daily classification records yet
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Analyze an email or upload a CSV to populate live charts.
              </p>
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyCounts}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" />
                  <XAxis
                    dataKey="date"
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#151F32',
                      borderColor: 'rgba(148,163,184,0.2)',
                      borderRadius: '0.75rem',
                      color: '#F8FAFC',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="ham" name="HAM (Legitimate)" fill="#22C55E" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="spam" name="SPAM (Threat)" fill="#EF4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="sg-card p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
              Spam vs Ham Split
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Proportional distribution in database
            </p>
          </div>
          {total === 0 ? (
            <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 text-center dark:border-slate-700/70">
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                Awaiting first analysis
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center">
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={distribution}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={74}
                      paddingAngle={4}
                    >
                      {distribution.map((entry) => (
                        <Cell
                          key={entry.name}
                          fill={PIE_COLORS[entry.name]}
                          stroke="transparent"
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#151F32',
                        borderColor: 'rgba(148,163,184,0.2)',
                        borderRadius: '0.75rem',
                        color: '#F8FAFC',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 grid w-full grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg bg-red-500/10 px-3 py-2 text-center">
                  <p className="font-semibold text-[#EF4444]">SPAM</p>
                  <p className="tabular-nums mt-0.5 font-bold text-slate-900 dark:text-[#F8FAFC]">
                    {spamCount} ({spamPct.toFixed(1)}%)
                  </p>
                </div>
                <div className="rounded-lg bg-emerald-500/10 px-3 py-2 text-center">
                  <p className="font-semibold text-[#22C55E]">HAM</p>
                  <p className="tabular-nums mt-0.5 font-bold text-slate-900 dark:text-[#F8FAFC]">
                    {hamCount} ({hamPct.toFixed(1)}%)
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Recent Email Analysis */}
      <div className="sg-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800/80">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
              Recent Email Analysis
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Latest classifications persisted in MongoDB
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className="text-xs font-semibold text-[#6366F1] hover:underline"
          >
            View All History
          </button>
        </div>

        {recentEmails.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <CheckCircle2 className="h-9 w-9 text-[#22D3EE]" />
            <p className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-200">
              No analyzed emails recorded yet
            </p>
            <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
              Run your first email scan on the Detect Spam page or upload a CSV dataset to see live threat telemetry here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-[#0B1120]/50 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-medium">Subject</th>
                  <th className="px-5 py-3 font-medium">Classification</th>
                  <th className="px-5 py-3 font-medium">Confidence</th>
                  <th className="px-5 py-3 font-medium">Source</th>
                  <th className="px-5 py-3 font-medium">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
                {recentEmails.map((item) => (
                  <tr
                    key={item.id}
                    className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  >
                    <td className="max-w-xs px-5 py-3.5">
                      <p className="truncate font-medium text-slate-900 dark:text-[#F8FAFC]">
                        {item.subject}
                      </p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {item.content_preview}
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      <ClassificationBadge prediction={item.prediction} />
                    </td>
                    <td className="tabular-nums px-5 py-3.5 font-semibold text-slate-700 dark:text-slate-200">
                      {item.confidence.toFixed(1)}%
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium capitalize text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {item.source}
                      </span>
                    </td>
                    <td className="tabular-nums whitespace-nowrap px-5 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                      {formatDateTime(item.timestamp)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

import {
  BarChart3,
  CheckCircle2,
  Mail,
  Percent,
  ShieldAlert,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { StatCard } from '../components/StatCard';
import type { AnalyticsResponse } from '../types';

interface AnalyticsPageProps {
  analytics: AnalyticsResponse | null;
}

const PIE_COLORS: Record<'SPAM' | 'HAM', string> = {
  SPAM: '#EF4444',
  HAM: '#22C55E',
};

export function AnalyticsPage({ analytics }: AnalyticsPageProps) {
  const total = analytics?.total_emails ?? 0;
  const spamCount = analytics?.spam_count ?? 0;
  const hamCount = analytics?.ham_count ?? 0;
  const spamPct = analytics?.spam_percentage ?? 0;
  const avgConfidence = analytics?.average_confidence ?? 0;
  const distribution = analytics?.distribution ?? [];
  const dailyCounts = analytics?.daily_counts ?? [];
  const perf = analytics?.model_performance ?? {};

  const modelMetricsData = [
    { metric: 'Train Acc', score: Number(((perf.training_accuracy ?? 0) * 100).toFixed(2)) },
    { metric: 'Val Acc', score: Number(((perf.validation_accuracy ?? 0) * 100).toFixed(2)) },
    { metric: 'Test Acc', score: Number(((perf.test_accuracy ?? 0) * 100).toFixed(2)) },
    { metric: 'Precision', score: Number(((perf.precision ?? 0) * 100).toFixed(2)) },
    { metric: 'Recall', score: Number(((perf.recall ?? 0) * 100).toFixed(2)) },
    { metric: 'F1-Score', score: Number(((perf.f1_score ?? 0) * 100).toFixed(2)) },
  ];

  return (
    <div className="space-y-6">
      {/* Total Email Statistics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Emails Scanned"
          value={total.toLocaleString()}
          subtext="Persisted in MongoDB"
          icon={<Mail className="h-5 w-5" />}
          tone="primary"
        />
        <StatCard
          label="Spam Intercepted"
          value={spamCount.toLocaleString()}
          subtext={`${spamPct.toFixed(1)}% of total traffic`}
          icon={<ShieldAlert className="h-5 w-5" />}
          tone="danger"
        />
        <StatCard
          label="Legitimate Cleared"
          value={hamCount.toLocaleString()}
          subtext={`${(analytics?.ham_percentage ?? 0).toFixed(1)}% of total traffic`}
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone="success"
        />
        <StatCard
          label="Mean Model Confidence"
          value={`${avgConfidence.toFixed(1)}%`}
          subtext="Across all stored classifications"
          icon={<Percent className="h-5 w-5" />}
          tone="accent"
        />
      </div>

      {/* Pie & Daily Bar Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="sg-card p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
            Spam vs Ham Distribution
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Ratio of malicious/spam versus legitimate email detections
          </p>
          {total === 0 ? (
            <div className="mt-4 flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-500 dark:border-slate-700">
              No email classifications recorded yet.
            </div>
          ) : (
            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={distribution}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={58}
                    outerRadius={95}
                    paddingAngle={4}
                    label={({ name, percent }) =>
                      `${name} ${((percent ?? 0) * 100).toFixed(1)}%`
                    }
                  >
                    {distribution.map((entry) => (
                      <Cell key={entry.name} fill={PIE_COLORS[entry.name]} />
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
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="sg-card p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
            Daily Email Detection Volume
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Daily counts of SPAM vs HAM classifications
          </p>
          {dailyCounts.length === 0 ? (
            <div className="mt-4 flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-500 dark:border-slate-700">
              Analyze emails to generate daily activity bars.
            </div>
          ) : (
            <div className="mt-4 h-72 w-full">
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
                  <Legend />
                  <Bar dataKey="ham" name="HAM" fill="#22C55E" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="spam" name="SPAM" fill="#EF4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Classification Trends & Model Performance */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="sg-card p-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                Classification Volume Trend
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Cumulative scan trajectory across active days
              </p>
            </div>
          </div>
          {dailyCounts.length === 0 ? (
            <div className="mt-4 flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-500 dark:border-slate-700">
              Trend line appears once emails are processed.
            </div>
          ) : (
            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailyCounts}>
                  <defs>
                    <linearGradient id="totalGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366F1" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#6366F1" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="spamGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#EF4444" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#EF4444" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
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
                  <Legend />
                  <Area
                    type="monotone"
                    dataKey="total"
                    name="Total Analyzed"
                    stroke="#6366F1"
                    fillOpacity={1}
                    fill="url(#totalGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="spam"
                    name="Spam Detected"
                    stroke="#EF4444"
                    fillOpacity={1}
                    fill="url(#spamGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="sg-card p-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                Evaluated BiLSTM Model Benchmarks (%)
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Measured on held-out Enron-Spam test split
              </p>
            </div>
            <BarChart3 className="h-4 w-4 text-[#22D3EE]" />
          </div>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={modelMetricsData} layout="vertical" margin={{ left: 10, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" />
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="metric"
                  width={74}
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(v) => [`${v}%`, 'Score']}
                  contentStyle={{
                    backgroundColor: '#151F32',
                    borderColor: 'rgba(148,163,184,0.2)',
                    borderRadius: '0.75rem',
                    color: '#F8FAFC',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="score" fill="#22D3EE" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

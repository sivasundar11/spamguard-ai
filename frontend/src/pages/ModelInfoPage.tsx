import { BrainCircuit, CheckCircle2, Database, Layers, Loader2 } from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { StatCard } from '../components/StatCard';
import type { ModelInfoResponse } from '../types';

interface ModelInfoPageProps {
  modelInfo: ModelInfoResponse | null;
  loading: boolean;
}

export function ModelInfoPage({ modelInfo, loading }: ModelInfoPageProps) {
  if (loading && !modelInfo) {
    return (
      <div className="sg-card flex items-center justify-center py-20">
        <Loader2 className="h-7 w-7 animate-spin text-[#6366F1]" />
      </div>
    );
  }

  if (!modelInfo) {
    return (
      <div className="sg-card p-8 text-center">
        <BrainCircuit className="mx-auto h-10 w-10 text-slate-400" />
        <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
          Model Metadata Unavailable
        </h3>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Ensure the TensorFlow model has been trained and the backend is running.
        </p>
      </div>
    );
  }

  const { dataset, hyperparameters, metrics, architecture } = modelInfo;
  const cm = metrics.confusion_matrix;
  const totalTest =
    cm.true_negative + cm.false_positive + cm.false_negative + cm.true_positive;

  return (
    <div className="space-y-6">
      {/* Algorithm Banner */}
      <div className="sg-card p-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#6366F1]/12 px-3 py-1 text-xs font-semibold text-[#6366F1]">
              <BrainCircuit className="h-3.5 w-3.5" />
              {modelInfo.framework}
            </span>
            <h2 className="mt-2.5 text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
              {modelInfo.algorithm}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Trained on {new Date(modelInfo.trained_at).toLocaleString()} ·{' '}
              {architecture.total_params.toLocaleString()} total trainable parameters
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-700/60 dark:bg-[#0B1120]">
              <p className="text-slate-500 dark:text-slate-400">Vocab Size</p>
              <p className="tabular-nums mt-0.5 font-semibold text-slate-900 dark:text-[#F8FAFC]">
                {hyperparameters.actual_vocab_size.toLocaleString()}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-700/60 dark:bg-[#0B1120]">
              <p className="text-slate-500 dark:text-slate-400">Seq Length</p>
              <p className="tabular-nums mt-0.5 font-semibold text-slate-900 dark:text-[#F8FAFC]">
                {hyperparameters.max_sequence_length} tokens
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-700/60 dark:bg-[#0B1120]">
              <p className="text-slate-500 dark:text-slate-400">Epochs Run</p>
              <p className="tabular-nums mt-0.5 font-semibold text-slate-900 dark:text-[#F8FAFC]">
                {hyperparameters.epochs_trained} / {hyperparameters.max_epochs}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Primary Metrics Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label="Training Accuracy"
          value={`${(metrics.training_accuracy * 100).toFixed(2)}%`}
          icon={<CheckCircle2 className="h-4 w-4" />}
          tone="primary"
        />
        <StatCard
          label="Validation Accuracy"
          value={`${(metrics.validation_accuracy * 100).toFixed(2)}%`}
          icon={<CheckCircle2 className="h-4 w-4" />}
          tone="accent"
        />
        <StatCard
          label="Test Accuracy"
          value={`${(metrics.test_accuracy * 100).toFixed(2)}%`}
          icon={<CheckCircle2 className="h-4 w-4" />}
          tone="success"
        />
        <StatCard
          label="Precision"
          value={`${(metrics.precision * 100).toFixed(2)}%`}
          icon={<BrainCircuit className="h-4 w-4" />}
          tone="primary"
        />
        <StatCard
          label="Recall"
          value={`${(metrics.recall * 100).toFixed(2)}%`}
          icon={<BrainCircuit className="h-4 w-4" />}
          tone="accent"
        />
        <StatCard
          label="F1-Score"
          value={`${(metrics.f1_score * 100).toFixed(2)}%`}
          subtext={`ROC-AUC: ${(metrics.roc_auc * 100).toFixed(2)}%`}
          icon={<BrainCircuit className="h-4 w-4" />}
          tone="success"
        />
      </div>

      {/* Confusion Matrix + Dataset Info */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="sg-card p-6">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
            Held-Out Test Confusion Matrix ({totalTest.toLocaleString()} emails)
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Actual model evaluation on unseen 15% stratified test split
          </p>

          <div className="mt-5 grid grid-cols-2 gap-3 text-center">
            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#22C55E]">
                True Negative (HAM → HAM)
              </p>
              <p className="tabular-nums mt-2 text-2xl font-bold text-slate-900 dark:text-[#F8FAFC]">
                {cm.true_negative.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {((cm.true_negative / totalTest) * 100).toFixed(2)}% of test set
              </p>
            </div>

            <div className="rounded-xl border border-red-500/25 bg-red-500/10 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#EF4444]">
                False Positive (HAM → SPAM)
              </p>
              <p className="tabular-nums mt-2 text-2xl font-bold text-slate-900 dark:text-[#F8FAFC]">
                {cm.false_positive.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {((cm.false_positive / totalTest) * 100).toFixed(2)}% false alarm rate
              </p>
            </div>

            <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-500">
                False Negative (SPAM → HAM)
              </p>
              <p className="tabular-nums mt-2 text-2xl font-bold text-slate-900 dark:text-[#F8FAFC]">
                {cm.false_negative.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {((cm.false_negative / totalTest) * 100).toFixed(2)}% missed spam
              </p>
            </div>

            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#22C55E]">
                True Positive (SPAM → SPAM)
              </p>
              <p className="tabular-nums mt-2 text-2xl font-bold text-slate-900 dark:text-[#F8FAFC]">
                {cm.true_positive.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {((cm.true_positive / totalTest) * 100).toFixed(2)}% of test set
              </p>
            </div>
          </div>
        </div>

        <div className="sg-card p-6">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-[#22D3EE]" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
              Dataset & Leakage Prevention Pipeline
            </h3>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {dataset.name} · {dataset.split_ratio}
          </p>

          <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
            <div className="rounded-lg bg-slate-50 p-3 dark:bg-[#0B1120]">
              <p className="text-slate-500">Raw Records</p>
              <p className="tabular-nums mt-0.5 font-bold text-slate-900 dark:text-[#F8FAFC]">
                {dataset.raw_records.toLocaleString()}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3 dark:bg-[#0B1120]">
              <p className="text-slate-500">Duplicates Removed</p>
              <p className="tabular-nums mt-0.5 font-bold text-slate-900 dark:text-[#F8FAFC]">
                {dataset.duplicates_removed.toLocaleString()}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3 dark:bg-[#0B1120]">
              <p className="text-slate-500">Unique Emails</p>
              <p className="tabular-nums mt-0.5 font-bold text-slate-900 dark:text-[#F8FAFC]">
                {dataset.unique_records.toLocaleString()}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3 dark:bg-[#0B1120]">
              <p className="text-slate-500">Train / Val / Test</p>
              <p className="tabular-nums mt-0.5 font-bold text-slate-900 dark:text-[#F8FAFC]">
                {dataset.train_size.toLocaleString()} / {dataset.validation_size.toLocaleString()} / {dataset.test_size.toLocaleString()}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3 dark:bg-[#0B1120]">
              <p className="text-slate-500">HAM Corpus</p>
              <p className="tabular-nums mt-0.5 font-bold text-[#22C55E]">
                {dataset.ham_count.toLocaleString()}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3 dark:bg-[#0B1120]">
              <p className="text-slate-500">SPAM Corpus</p>
              <p className="tabular-nums mt-0.5 font-bold text-[#EF4444]">
                {dataset.spam_count.toLocaleString()}
              </p>
            </div>
          </div>

          <ul className="mt-4 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
            {dataset.preprocessing.map((step) => (
              <li key={step} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#22D3EE]" />
                <span>{step}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Training History Curves */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="sg-card p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
            Training vs Validation Accuracy
          </h3>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={metrics.training_history}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" />
                <XAxis
                  dataKey="epoch"
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={['auto', 1]}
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
                <Line
                  type="monotone"
                  dataKey="accuracy"
                  name="Train Accuracy"
                  stroke="#6366F1"
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="val_accuracy"
                  name="Val Accuracy"
                  stroke="#22C55E"
                  strokeWidth={2}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="sg-card p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
            Training vs Validation Loss
          </h3>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={metrics.training_history}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" />
                <XAxis
                  dataKey="epoch"
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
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
                <Line
                  type="monotone"
                  dataKey="loss"
                  name="Train Loss"
                  stroke="#22D3EE"
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="val_loss"
                  name="Val Loss"
                  stroke="#EF4444"
                  strokeWidth={2}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Model Architecture Table */}
      <div className="sg-card overflow-hidden">
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4 dark:border-slate-800/80">
          <Layers className="h-4 w-4 text-[#6366F1]" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
            Neural Network Layer Architecture ({architecture.model_name})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-[#0B1120]/50 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3 font-medium">Layer Name</th>
                <th className="px-5 py-3 font-medium">Layer Type</th>
                <th className="px-5 py-3 font-medium">Output Shape</th>
                <th className="px-5 py-3 text-right font-medium">Parameters</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
              {architecture.layers.map((layer) => (
                <tr key={layer.name}>
                  <td className="px-5 py-3 font-mono text-xs font-medium text-slate-900 dark:text-[#F8FAFC]">
                    {layer.name}
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-300">
                    {layer.type}
                  </td>
                  <td className="px-5 py-3 font-mono text-xs text-[#22D3EE]">
                    {layer.output_shape}
                  </td>
                  <td className="tabular-nums px-5 py-3 text-right font-mono text-xs text-slate-700 dark:text-slate-200">
                    {layer.params.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

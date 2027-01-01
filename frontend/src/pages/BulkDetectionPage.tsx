import { useRef, useState } from 'react';
import {
  AlertCircle,
  Download,
  FileSpreadsheet,
  Loader2,
  UploadCloud,
} from 'lucide-react';
import { ClassificationBadge } from '../components/ClassificationBadge';
import { StatCard } from '../components/StatCard';
import { extractApiError, spamGuardApi } from '../services/api';
import type { BulkPredictResponse } from '../types';

interface BulkDetectionPageProps {
  autoSaveToHistory: boolean;
  onBulkSaved: () => void;
  onNotify: (toast: {
    type: 'success' | 'error' | 'info';
    title: string;
    description?: string;
  }) => void;
}

function escapeCsvCell(val: string | number): string {
  const str = String(val ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

const SAMPLE_CSV_ROWS = [
  ['subject', 'content'],
  [
    'Weekly Engineering Standup Notes',
    'Hi everyone, please review the sprint backlog notes before our Friday standup at 10 AM.',
  ],
  [
    'URGENT: Claim Your $5,000 Cash Reward Now!',
    'Congratulations! You won a limited time cash prize! Click http://claim-prize-bonus.example.com immediately!',
  ],
  [
    'Account Security Notice: Verify Password',
    'Your mailbox quota is full and account suspended. Re-enter your login credentials at http://webmail-login-verify.example.com within 12 hours.',
  ],
  [
    'Invoice #4812 for Cloud Hosting',
    'Attached is your monthly cloud hosting receipt for December. No action is required.',
  ],
  [
    'Buy Cheap Meds Online Overnight Delivery',
    'Low cost prescription medications without a doctor visit! Save 75 percent today with free shipping!',
  ],
];

function buildSampleCsvText(): string {
  return SAMPLE_CSV_ROWS.map((r) => r.map((cell) => escapeCsvCell(cell)).join(',')).join('\n');
}

export function BulkDetectionPage({
  autoSaveToHistory,
  onBulkSaved,
  onNotify,
}: BulkDetectionPageProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [bulkResult, setBulkResult] = useState<BulkPredictResponse | null>(null);
  const [filterLabel, setFilterLabel] = useState<'ALL' | 'SPAM' | 'HAM'>('ALL');

  const handleFilePicked = (file: File | undefined) => {
    setErrorMsg(null);
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv')) {
      const msg = 'Invalid file selected. Please upload a .csv file.';
      setErrorMsg(msg);
      setSelectedFile(null);
      onNotify({ type: 'error', title: 'Invalid File Type', description: msg });
      return;
    }
    if (file.size === 0) {
      const msg = 'Selected CSV file is empty.';
      setErrorMsg(msg);
      setSelectedFile(null);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      const msg = 'CSV file exceeds the 5 MB limit.';
      setErrorMsg(msg);
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
  };

  const handleUploadAndClassify = async () => {
    if (!selectedFile) {
      setErrorMsg('Please select a CSV file before running bulk classification.');
      return;
    }
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await spamGuardApi.bulkPredictCsv(selectedFile, autoSaveToHistory);
      setBulkResult(res);
      setFilterLabel('ALL');
      onBulkSaved();
      onNotify({
        type: 'success',
        title: `Processed ${res.total_processed} emails`,
        description: `Detected ${res.spam_count} SPAM and ${res.ham_count} HAM messages.`,
      });
    } catch (err) {
      const msg = extractApiError(err, 'Bulk CSV classification failed.');
      setErrorMsg(msg);
      onNotify({ type: 'error', title: 'Bulk Classification Error', description: msg });
    } finally {
      setLoading(false);
    }
  };

  const handleLoadSampleCsv = () => {
    const csvContent = buildSampleCsvText();
    const sampleFile = new File([csvContent], 'spamguard_sample_emails.csv', {
      type: 'text/csv',
    });
    setErrorMsg(null);
    setSelectedFile(sampleFile);
    onNotify({
      type: 'info',
      title: 'Sample CSV Loaded',
      description: '5 sample emails staged. Click Classify CSV Emails to run batch inference.',
    });
  };

  const handleDownloadSampleCsv = () => {
    const csvContent = buildSampleCsvText();
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'spamguard_sample_emails.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportResultsCsv = () => {
    if (!bulkResult || bulkResult.results.length === 0) return;
    const headers = [
      'row_number',
      'subject',
      'content_preview',
      'prediction',
      'confidence_pct',
      'spam_probability_pct',
      'timestamp',
    ];
    const rows = bulkResult.results.map((r) =>
      [
        r.row_number,
        r.subject,
        r.content_preview,
        r.prediction,
        r.confidence,
        r.spam_probability,
        r.timestamp,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `spamguard_results_${Date.now()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const filteredRows =
    bulkResult?.results.filter((r) =>
      filterLabel === 'ALL' ? true : r.prediction === filterLabel,
    ) ?? [];

  return (
    <div className="space-y-6">
      {/* Upload Card */}
      <div className="sg-card p-6">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800/80 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
              Upload CSV Batch for Classification
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Required column: <code className="rounded bg-slate-100 px-1.5 py-0.5 dark:bg-slate-800">content</code> (or{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 dark:bg-slate-800">message</code> /{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 dark:bg-slate-800">body</code> /{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 dark:bg-slate-800">text</code>). Optional:{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 dark:bg-slate-800">subject</code>. Max 5 MB, up to 2,000 rows.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              id="load-sample-csv-btn"
              type="button"
              onClick={handleLoadSampleCsv}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#6366F1]/40 bg-[#6366F1]/10 px-3.5 py-2 text-xs font-semibold text-[#6366F1] transition-colors hover:bg-[#6366F1]/20"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Use Sample CSV
            </button>
            <button
              type="button"
              onClick={handleDownloadSampleCsv}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-[#0B1120] dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              Download Sample CSV
            </button>
          </div>
        </div>

        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFilePicked(e.dataTransfer.files[0]);
          }}
          className="mt-5 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-6 py-10 text-center transition-colors hover:border-[#6366F1] dark:border-slate-700 dark:bg-[#0B1120]/60"
        >
          <UploadCloud className="h-10 w-10 text-[#6366F1]" />
          <p className="mt-3 text-sm font-semibold text-slate-800 dark:text-[#F8FAFC]">
            {selectedFile ? selectedFile.name : 'Drag & drop a CSV file here'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {selectedFile
              ? `${(selectedFile.size / 1024).toFixed(1)} KB ready for classification`
              : 'Or browse from your device (.csv UTF-8)'}
          </p>
          <input
            ref={fileInputRef}
            id="bulk-csv-input"
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => handleFilePicked(e.target.files?.[0])}
          />
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-[#151F32] dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Choose CSV File
            </button>
            <button
              id="run-bulk-btn"
              type="button"
              onClick={handleUploadAndClassify}
              disabled={!selectedFile || loading}
              className="inline-flex items-center gap-2 rounded-xl bg-[#6366F1] px-5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#5558E6] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Classifying Batch...
                </>
              ) : (
                <>
                  <FileSpreadsheet className="h-4 w-4" />
                  Classify CSV Emails
                </>
              )}
            </button>
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-[#EF4444]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {/* Bulk Results */}
      {bulkResult && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Total Processed"
              value={bulkResult.total_processed}
              subtext={bulkResult.saved_to_history ? 'Saved to MongoDB' : 'Not persisted'}
              icon={<FileSpreadsheet className="h-5 w-5" />}
              tone="primary"
            />
            <StatCard
              label="Spam Detected"
              value={bulkResult.spam_count}
              subtext="Flagged messages"
              icon={<AlertCircle className="h-5 w-5" />}
              tone="danger"
            />
            <StatCard
              label="Ham (Legitimate)"
              value={bulkResult.ham_count}
              subtext="Cleared messages"
              icon={<FileSpreadsheet className="h-5 w-5" />}
              tone="success"
            />
            <StatCard
              label="Batch Spam Ratio"
              value={`${bulkResult.spam_percentage.toFixed(1)}%`}
              subtext="Of uploaded batch"
              icon={<UploadCloud className="h-5 w-5" />}
              tone="accent"
            />
          </div>

          <div className="sg-card overflow-hidden">
            <div className="flex flex-col justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800/80 sm:flex-row sm:items-center">
              <div className="flex items-center gap-2">
                {(['ALL', 'SPAM', 'HAM'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setFilterLabel(tab)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      filterLabel === tab
                        ? 'bg-[#6366F1] text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
              <button
                id="export-bulk-csv-btn"
                type="button"
                onClick={handleExportResultsCsv}
                className="inline-flex items-center gap-2 rounded-xl bg-[#22C55E] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#16A34A]"
              >
                <Download className="h-4 w-4" />
                Download Results CSV
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full table-fixed text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-[#0B1120]/50 dark:text-slate-400">
                  <tr>
                    <th className="w-12 px-4 py-3 font-medium">#</th>
                    <th className="w-56 px-4 py-3 font-medium">Subject</th>
                    <th className="px-4 py-3 font-medium">Message Preview</th>
                    <th className="w-32 px-4 py-3 font-medium">Classification</th>
                    <th className="w-28 px-4 py-3 text-right font-medium">Confidence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
                  {filteredRows.map((row) => (
                    <tr
                      key={row.row_number}
                      className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    >
                      <td className="tabular-nums px-4 py-3.5 text-xs text-slate-500">
                        {row.row_number}
                      </td>
                      <td className="truncate px-4 py-3.5 font-medium text-slate-900 dark:text-[#F8FAFC]">
                        {row.subject}
                      </td>
                      <td className="truncate px-4 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                        {row.content_preview}
                      </td>
                      <td className="px-4 py-3.5">
                        <ClassificationBadge prediction={row.prediction} />
                      </td>
                      <td className="tabular-nums px-4 py-3.5 text-right font-semibold text-slate-800 dark:text-slate-200">
                        {row.confidence.toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

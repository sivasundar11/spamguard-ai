import { useState } from 'react';
import {
  AlertCircle,
  Clock,
  Eraser,
  Loader2,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { ClassificationBadge } from '../components/ClassificationBadge';
import { ConfidenceGauge } from '../components/ConfidenceGauge';
import { extractApiError, spamGuardApi } from '../services/api';
import type { PredictResponse } from '../types';

interface DetectSpamPageProps {
  autoSaveToHistory: boolean;
  onPredictionSaved: () => void;
  onNotify: (toast: {
    type: 'success' | 'error' | 'info';
    title: string;
    description?: string;
  }) => void;
}

const SAMPLE_PRESETS = [
  {
    id: 'ham-sample',
    label: 'Normal Work Email',
    subject: 'Q1 Budget Review Meeting Tomorrow at 10 AM',
    content:
      'Hi team,\n\nJust a quick reminder that our Q1 budget review meeting is scheduled for tomorrow morning at 10:00 AM in Conference Room B. Please bring your updated project forecasts and let me know if you need the dial-in link.\n\nThanks,\nRachel',
  },
  {
    id: 'promo-sample',
    label: 'Promotional Offer',
    subject: 'LIMITED TIME: 80% OFF Luxury Watches & Free Shipping Today!',
    content:
      'CONGRATULATIONS! You have been selected for an exclusive 80% discount on designer watches. Click here now to claim your special bonus gift before midnight! Limited stock available. Visit http://deals-promo-offer.example.com/claim today!',
  },
  {
    id: 'phish-sample',
    label: 'Phishing Alert',
    subject: 'URGENT: Your Bank Account Access Has Been Suspended',
    content:
      'Dear Customer,\n\nWe detected unauthorized login attempts on your online banking profile. Your account will be permanently locked within 24 hours unless you verify your password, credit card PIN, and social security number immediately.\n\nClick here to confirm your identity now: http://secure-verify-account-login.example.com/auth',
  },
];

export function DetectSpamPage({
  autoSaveToHistory,
  onPredictionSaved,
  onNotify,
}: DetectSpamPageProps) {
  const [subject, setSubject] = useState('');
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<PredictResponse | null>(null);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!content.trim()) {
      const msg = 'Email content cannot be empty. Please paste or enter a message to analyze.';
      setErrorMsg(msg);
      onNotify({ type: 'error', title: 'Validation Error', description: msg });
      return;
    }

    setLoading(true);
    try {
      const res = await spamGuardApi.predictEmail({
        subject,
        content,
        save_to_history: autoSaveToHistory,
      });
      setResult(res);
      onPredictionSaved();
      onNotify({
        type: res.prediction === 'SPAM' ? 'error' : 'success',
        title: `Classified as ${res.prediction}`,
        description: `Model confidence: ${res.confidence.toFixed(1)}%${
          res.id ? ' · Saved to MongoDB history' : ''
        }`,
      });
    } catch (err) {
      const msg = extractApiError(err, 'Unable to analyze email.');
      setErrorMsg(msg);
      onNotify({ type: 'error', title: 'Analysis Failed', description: msg });
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setSubject('');
    setContent('');
    setErrorMsg(null);
    setResult(null);
  };

  const loadPreset = (preset: (typeof SAMPLE_PRESETS)[number]) => {
    setSubject(preset.subject);
    setContent(preset.content);
    setErrorMsg(null);
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Input Form */}
      <div className="sg-card p-6 xl:col-span-7">
        <div className="border-b border-slate-200 pb-4 dark:border-slate-800/80">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
              Compose or Paste Email
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Email content is treated strictly as untrusted text and evaluated by the trained TensorFlow BiLSTM network.
            </p>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-medium text-slate-400">Quick samples:</span>
            {SAMPLE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => loadPreset(preset)}
                className="whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:border-[#6366F1]/50 hover:text-[#6366F1] dark:border-slate-700 dark:bg-[#0B1120] dark:text-slate-300 dark:hover:border-[#22D3EE]/50 dark:hover:text-[#22D3EE]"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleAnalyze} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="email-subject"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300"
            >
              Email Subject (Optional)
            </label>
            <input
              id="email-subject"
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              maxLength={500}
              placeholder="e.g., Urgent: Verify your account billing details"
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#6366F1] focus:outline-none focus:ring-2 focus:ring-[#6366F1]/20 dark:border-slate-700 dark:bg-[#0B1120] dark:text-[#F8FAFC] dark:placeholder:text-slate-500"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="email-content"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300"
              >
                Email Message Body <span className="text-[#EF4444]">*</span>
              </label>
              <span className="tabular-nums text-[11px] text-slate-400">
                {content.length.toLocaleString()} / 50,000 chars
              </span>
            </div>
            <textarea
              id="email-content"
              rows={11}
              value={content}
              onChange={(e) => {
                setContent(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              maxLength={50000}
              placeholder="Paste the full email text here for deep-learning classification..."
              className="mt-1.5 w-full resize-y rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-[#6366F1] focus:outline-none focus:ring-2 focus:ring-[#6366F1]/20 dark:border-slate-700 dark:bg-[#0B1120] dark:text-[#F8FAFC] dark:placeholder:text-slate-500"
            />
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-[#EF4444]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {autoSaveToHistory
                ? 'Auto-saving results to MongoDB history'
                : 'History auto-save disabled in Settings'}
            </span>
            <div className="flex items-center gap-2.5">
              <button
                id="clear-email-btn"
                type="button"
                onClick={handleClear}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-[#0B1120] dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Eraser className="h-4 w-4" />
                Clear
              </button>
              <button
                id="analyze-email-btn"
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-xl bg-[#6366F1] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#5558E6] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Analyzing Email...
                  </>
                ) : (
                  <>
                    <ScanSearch className="h-4 w-4" />
                    Analyze Email
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Prediction Result Panel */}
      <div className="sg-card flex flex-col justify-between p-6 xl:col-span-5">
        {loading ? (
          <div className="flex h-full min-h-[360px] flex-col items-center justify-center text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#6366F1]/15 text-[#6366F1] animate-scan">
              <Sparkles className="h-7 w-7" />
            </div>
            <p className="mt-4 text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
              Running Bidirectional LSTM Inference
            </p>
            <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
              Preprocessing text, padding token sequences, and computing neural token attribution...
            </p>
          </div>
        ) : result ? (
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800/80">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Classification Verdict
                </p>
                <div className="mt-2 flex items-center gap-3">
                  <ClassificationBadge prediction={result.prediction} size="lg" />
                  <span
                    className={`text-sm font-semibold ${
                      result.prediction === 'SPAM' ? 'text-[#EF4444]' : 'text-[#22C55E]'
                    }`}
                  >
                    {result.prediction === 'SPAM'
                      ? 'Suspicious / Unwanted Email'
                      : 'Legitimate Communication'}
                  </span>
                </div>
              </div>
              <div
                className={`rounded-xl p-2.5 ${
                  result.prediction === 'SPAM'
                    ? 'bg-red-500/12 text-[#EF4444]'
                    : 'bg-emerald-500/12 text-[#22C55E]'
                }`}
              >
                {result.prediction === 'SPAM' ? (
                  <ShieldAlert className="h-6 w-6" />
                ) : (
                  <ShieldCheck className="h-6 w-6" />
                )}
              </div>
            </div>

            <ConfidenceGauge
              prediction={result.prediction}
              confidence={result.confidence}
              spamProbability={result.spam_probability}
              hamProbability={result.ham_probability}
            />

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700/60 dark:bg-[#0B1120]/60">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Model Explanation
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                {result.explanation}
              </p>
            </div>

            {/* Model-Driven Token Signals */}
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                BiLSTM Token Sensitivity ({result.signals.recognized_tokens} recognized tokens)
              </p>

              {result.signals.spam_tokens.length > 0 && (
                <div>
                  <p className="mb-1.5 text-[11px] font-medium text-[#EF4444]">
                    Tokens Increasing Spam Score
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {result.signals.spam_tokens.map((sig) => (
                      <span
                        key={`spam-${sig.token}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-red-500/12 px-2.5 py-1 font-mono text-xs text-[#EF4444]"
                      >
                        {sig.token}
                        <span className="opacity-75">+{sig.impact.toFixed(1)}%</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {result.signals.ham_tokens.length > 0 && (
                <div>
                  <p className="mb-1.5 text-[11px] font-medium text-[#22C55E]">
                    Tokens Supporting Legitimacy
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {result.signals.ham_tokens.map((sig) => (
                      <span
                        key={`ham-${sig.token}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/12 px-2.5 py-1 font-mono text-xs text-[#22C55E]"
                      >
                        {sig.token}
                        <span className="opacity-75">-{sig.impact.toFixed(1)}%</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {result.signals.spam_tokens.length === 0 &&
                result.signals.ham_tokens.length === 0 && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No single token shifted the classification probability independently by more than 0.5%.
                  </p>
                )}
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 pt-3 text-xs text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" />
                {new Date(result.timestamp).toLocaleString()}
              </span>
              {result.id && <span className="font-mono">ID: {result.id.slice(-8)}</span>}
            </div>
          </div>
        ) : (
          <div className="flex h-full min-h-[360px] flex-col items-center justify-center text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-[#0B1120] dark:text-slate-500">
              <ScanSearch className="h-7 w-7" />
            </div>
            <h3 className="mt-4 text-sm font-semibold text-slate-800 dark:text-slate-200">
              Ready for Email Inspection
            </h3>
            <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Enter a subject and email body on the left, or load one of the quick presets, then click{' '}
              <strong className="text-slate-700 dark:text-slate-200">Analyze Email</strong> to run real-time classification.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

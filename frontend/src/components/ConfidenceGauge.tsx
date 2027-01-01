import type { ClassificationLabel } from '../types';

interface ConfidenceGaugeProps {
  prediction: ClassificationLabel;
  confidence: number;
  spamProbability: number;
  hamProbability: number;
}

export function ConfidenceGauge({
  prediction,
  confidence,
  spamProbability,
  hamProbability,
}: ConfidenceGaugeProps) {
  const isSpam = prediction === 'SPAM';
  const barColor = isSpam ? 'bg-[#EF4444]' : 'bg-[#22C55E]';
  const textColor = isSpam ? 'text-[#EF4444]' : 'text-[#22C55E]';

  return (
    <div className="space-y-4">
      <div>
        <div className="flex items-baseline justify-between">
          <span className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Model Confidence
          </span>
          <span className={`tabular-nums text-2xl font-bold ${textColor}`}>
            {confidence.toFixed(2)}%
          </span>
        </div>
        <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div
            className={`h-full rounded-full transition-all duration-500 ${barColor}`}
            style={{ width: `${Math.min(100, Math.max(0, confidence))}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 text-xs">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700/60 dark:bg-[#0B1120]/60">
          <div className="flex items-center justify-between">
            <span className="font-medium text-slate-600 dark:text-slate-400">
              SPAM Probability
            </span>
            <span className="tabular-nums font-semibold text-[#EF4444]">
              {spamProbability.toFixed(2)}%
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-[#EF4444] transition-all duration-500"
              style={{ width: `${Math.min(100, Math.max(0, spamProbability))}%` }}
            />
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700/60 dark:bg-[#0B1120]/60">
          <div className="flex items-center justify-between">
            <span className="font-medium text-slate-600 dark:text-slate-400">
              HAM Probability
            </span>
            <span className="tabular-nums font-semibold text-[#22C55E]">
              {hamProbability.toFixed(2)}%
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-[#22C55E] transition-all duration-500"
              style={{ width: `${Math.min(100, Math.max(0, hamProbability))}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

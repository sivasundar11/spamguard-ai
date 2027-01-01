import type { ReactNode } from 'react';

interface StatCardProps {
  label: string;
  value: string | number;
  subtext?: string;
  icon: ReactNode;
  tone?: 'primary' | 'danger' | 'success' | 'accent';
}

const TONE_MAP = {
  primary: 'bg-[#6366F1]/12 text-[#6366F1]',
  danger: 'bg-[#EF4444]/12 text-[#EF4444]',
  success: 'bg-[#22C55E]/12 text-[#22C55E]',
  accent: 'bg-[#22D3EE]/12 text-[#0891B2] dark:text-[#22D3EE]',
};

export function StatCard({
  label,
  value,
  subtext,
  icon,
  tone = 'primary',
}: StatCardProps) {
  return (
    <div className="sg-card sg-card-hover p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {label}
          </p>
          <p className="tabular-nums mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
            {value}
          </p>
          {subtext && (
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              {subtext}
            </p>
          )}
        </div>
        <div className={`shrink-0 rounded-xl p-2.5 ${TONE_MAP[tone]}`}>
          {icon}
        </div>
      </div>
    </div>
  );
}

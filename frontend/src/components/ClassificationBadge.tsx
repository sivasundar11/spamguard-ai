import { ShieldAlert, ShieldCheck } from 'lucide-react';
import type { ClassificationLabel } from '../types';

interface ClassificationBadgeProps {
  prediction: ClassificationLabel;
  size?: 'sm' | 'md' | 'lg';
}

export function ClassificationBadge({
  prediction,
  size = 'sm',
}: ClassificationBadgeProps) {
  const isSpam = prediction === 'SPAM';

  const sizeClasses =
    size === 'lg'
      ? 'px-3.5 py-1.5 text-sm gap-2'
      : size === 'md'
        ? 'px-2.5 py-1 text-xs gap-1.5'
        : 'px-2 py-0.5 text-xs gap-1';

  const iconClass =
    size === 'lg' ? 'h-4 w-4' : size === 'md' ? 'h-3.5 w-3.5' : 'h-3 w-3';

  return (
    <span
      className={`inline-flex items-center rounded-full font-semibold tracking-wide ${sizeClasses} ${
        isSpam
          ? 'bg-red-500/15 text-[#EF4444] ring-1 ring-red-500/30'
          : 'bg-emerald-500/15 text-[#22C55E] ring-1 ring-emerald-500/30'
      }`}
    >
      {isSpam ? (
        <ShieldAlert className={iconClass} />
      ) : (
        <ShieldCheck className={iconClass} />
      )}
      {prediction}
    </span>
  );
}

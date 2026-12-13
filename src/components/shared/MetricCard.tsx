import React from 'react';
import { ArrowUpRight, LucideIcon } from 'lucide-react';
import { cn } from '@/utils/cn';

interface MetricCardProps {
  label: string;
  value: string | number;
  helper?: string;
  ratioLabel?: string;
  icon: LucideIcon;
  accent?: 'violet' | 'emerald' | 'sky' | 'amber' | 'slate';
  onClick?: () => void;
}

const ACCENT_MAP: Record<NonNullable<MetricCardProps['accent']>, string> = {
  violet: 'bg-[#faf7ff] text-[#7c3aed] border-[#e2dce9]',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  sky: 'bg-sky-50 text-sky-700 border-sky-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  slate: 'bg-[#f1edf7] text-[#514a59] border-[#ded5e9]',
};

const STRIPE_MAP: Record<NonNullable<MetricCardProps['accent']>, string> = {
  violet: 'bg-[#7c3aed]',
  emerald: 'bg-emerald-500',
  sky: 'bg-sky-500',
  amber: 'bg-amber-500',
  slate: 'bg-[#6f6878]',
};

export const MetricCard: React.FC<MetricCardProps> = ({
  label,
  value,
  helper,
  ratioLabel,
  icon: Icon,
  accent = 'violet',
  onClick,
}) => {
  const Wrapper = onClick ? 'button' : 'div';
  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'group relative w-full overflow-hidden rounded-xl border border-[#eae6f0] bg-white p-4 text-left transition-all duration-150',
        onClick &&
          'hover:-translate-y-0.5 hover:border-[#c4b5fd] hover:shadow-md hover:shadow-[#7c3aed]/5'
      )}
    >
      <span
        aria-hidden="true"
        className={cn('absolute inset-x-0 top-0 h-[2.5px] opacity-80', STRIPE_MAP[accent])}
      />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold uppercase tracking-wide text-[#6f6878] leading-snug">
            {label}
          </p>
          <div className="mt-1.5 flex items-baseline gap-2">
            <p className="text-2xl font-extrabold tracking-tight tabular-nums text-[#17131f]">
              {value}
            </p>
            {ratioLabel && (
              <span className="rounded-md bg-[#faf7ff] border border-[#e2dce9] px-1.5 py-0.5 text-[10px] font-bold text-[#671eb8]">
                {ratioLabel}
              </span>
            )}
          </div>
          {helper && (
            <p className="mt-1 text-xs text-[#615869] leading-snug">{helper}</p>
          )}
        </div>
        <div className="flex flex-col items-end gap-2 shrink-0">
          <div
            className={cn(
              'flex h-10 w-10 items-center justify-center rounded-lg border transition-transform group-hover:scale-105',
              ACCENT_MAP[accent]
            )}
          >
            <Icon className="h-5 w-5" />
          </div>
          {onClick && (
            <ArrowUpRight className="h-3.5 w-3.5 text-[#81798a] opacity-0 transition-opacity group-hover:opacity-100 group-hover:text-[#7c3aed]" />
          )}
        </div>
      </div>
    </Wrapper>
  );
};

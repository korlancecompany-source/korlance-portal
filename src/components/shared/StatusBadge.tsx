import React from 'react';
import { cn } from '@/utils/cn';

type BadgeTone = 'neutral' | 'violet' | 'success' | 'warning' | 'danger' | 'info';

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-[#f1edf7] text-[#514a59] border-[#ded5e9]',
  violet: 'bg-[#faf7ff] text-[#671eb8] border-[#c4b5fd]',
  success: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  warning: 'bg-amber-50 text-amber-800 border-amber-200',
  danger: 'bg-rose-50 text-rose-800 border-rose-200',
  info: 'bg-sky-50 text-sky-800 border-sky-200',
};

function inferTone(value?: string | null): BadgeTone {
  const v = String(value ?? '').toLowerCase();
  if (
    v.includes('final selected') ||
    v.includes('strongly recommended') ||
    v.includes('recommended') ||
    v.includes('completed') ||
    v.includes('cleared') ||
    v.includes('granted') ||
    v.includes('verified') ||
    v === 'active' ||
    v === 'passed' ||
    v === 'selected'
  ) {
    return 'success';
  }
  if (
    v.includes('round 2') ||
    v.includes('shortlisted') ||
    v.includes('technical') ||
    v.includes('hr interview') ||
    v.includes('evaluated')
  ) {
    return 'violet';
  }
  if (
    v.includes('scheduled') ||
    v.includes('in progress') ||
    v.includes('submitted') ||
    v.includes('upcoming') ||
    v.includes('informational') ||
    v.includes('reviewed')
  ) {
    return 'info';
  }
  if (
    v.includes('hold') ||
    v.includes('warning') ||
    v.includes('requires') ||
    v.includes('pending') ||
    v.includes('rescheduled') ||
    v.includes('interrupted')
  ) {
    return 'warning';
  }
  if (
    v.includes('rejected') ||
    v.includes('denied') ||
    v.includes('cancelled') ||
    v.includes('failed') ||
    v.includes('expired') ||
    v.includes('not recommended') ||
    v === 'hard'
  ) {
    return 'danger';
  }
  return 'neutral';
}

interface StatusBadgeProps {
  label?: string | null;
  tone?: BadgeTone;
  className?: string;
  dot?: boolean;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  label,
  tone,
  className,
  dot = false,
}) => {
  const safeLabel = label ?? 'Pending';
  const resolved = tone ?? inferTone(safeLabel);
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        TONE_CLASSES[resolved],
        className
      )}
    >
      {dot && (
        <span
          className={cn(
            'h-1.5 w-1.5 rounded-full',
            resolved === 'success' && 'bg-emerald-600',
            resolved === 'violet' && 'bg-[#7c3aed]',
            resolved === 'warning' && 'bg-amber-600',
            resolved === 'danger' && 'bg-rose-600',
            resolved === 'info' && 'bg-sky-600',
            resolved === 'neutral' && 'bg-[#6f6878]'
          )}
        />
      )}
      {safeLabel}
    </span>
  );
};

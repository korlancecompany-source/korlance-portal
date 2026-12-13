import React from 'react';

interface ChartTooltipPayloadItem {
  name?: string;
  value?: number | string;
  color?: string;
}

interface ChartTooltipProps {
  active?: boolean;
  payload?: ChartTooltipPayloadItem[];
  label?: string;
}

export const ChartTooltip: React.FC<ChartTooltipProps> = ({
  active,
  payload,
  label,
}) => {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-lg border border-[#2a194d] bg-[#130a24] px-3 py-2 text-xs text-white shadow-lg">
      {label !== undefined && (
        <p className="mb-1 font-bold text-[#c4b5fd]">{label}</p>
      )}
      <div className="space-y-0.5">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-white/80">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color ?? '#7c3aed' }}
              />
              {entry.name}
            </span>
            <span className="font-mono font-bold tabular-nums text-white">
              {entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

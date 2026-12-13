import React from 'react';
import { BRAND } from '@/assets/brand/brandConfig';
import { cn } from '@/utils/cn';

interface BrandMarkProps {
  compact?: boolean;
  dark?: boolean;
  showTagline?: boolean;
  className?: string;
}

export const BrandMark: React.FC<BrandMarkProps> = ({
  compact = false,
  dark = false,
  showTagline = false,
  className,
}) => {
  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <div
        className={cn(
          'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border p-1.5',
          dark
            ? 'border-white/15 bg-white/10'
            : 'border-[#eae6f0] bg-[#130a24]'
        )}
      >
        <img
          src={BRAND.assets.mark}
          alt="KORLANCE logo"
          className="h-full w-full object-contain"
        />
      </div>
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div
            className={cn(
              'text-[15px] font-extrabold tracking-[0.06em]',
              dark ? 'text-white' : 'text-[#17131f]'
            )}
          >
            {BRAND.name}
          </div>
          {showTagline && (
            <div
              className={cn(
                'text-[11px] font-medium truncate',
                dark ? 'text-[#c4b5fd]' : 'text-[#6f6878]'
              )}
            >
              {BRAND.tagline}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

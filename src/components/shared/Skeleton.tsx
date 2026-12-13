import React from 'react';
import { cn } from '@/utils/cn';

interface SkeletonProps {
  className?: string;
}

export const Skeleton: React.FC<SkeletonProps> = ({ className }) => (
  <div
    aria-hidden="true"
    className={cn('animate-pulse rounded-lg bg-[#eae6f0]/75', className)}
  />
);

export const PageSkeleton: React.FC = () => (
  <div className="space-y-6" aria-label="Loading view">
    <div className="space-y-2">
      <Skeleton className="h-3 w-36" />
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-4 w-96 max-w-full" />
    </div>
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <div
          key={i}
          className="rounded-xl border border-[#eae6f0] bg-white p-4 space-y-3"
        >
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-8 w-16" />
          <Skeleton className="h-3 w-40" />
        </div>
      ))}
    </div>
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <div className="rounded-xl border border-[#eae6f0] bg-white p-5">
        <Skeleton className="h-4 w-48 mb-4" />
        <Skeleton className="h-60 w-full" />
      </div>
      <div className="rounded-xl border border-[#eae6f0] bg-white p-5">
        <Skeleton className="h-4 w-48 mb-4" />
        <Skeleton className="h-60 w-full" />
      </div>
    </div>
  </div>
);

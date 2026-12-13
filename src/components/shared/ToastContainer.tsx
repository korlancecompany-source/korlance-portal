import React from 'react';
import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';
import { usePortal } from '@/context/PortalContext';
import { cn } from '@/utils/cn';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = usePortal();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed top-20 right-4 z-40 flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.variant === 'success'
            ? CheckCircle2
            : toast.variant === 'warning'
            ? AlertTriangle
            : toast.variant === 'error'
            ? AlertCircle
            : Info;

        return (
          <div
            key={toast.id}
            className={cn(
              'flex items-start gap-3 rounded-xl border bg-white p-3.5 shadow-lg',
              toast.variant === 'success' && 'border-emerald-200',
              toast.variant === 'warning' && 'border-amber-200',
              toast.variant === 'error' && 'border-rose-200',
              toast.variant === 'info' && 'border-[#c4b5fd]'
            )}
          >
            <Icon
              className={cn(
                'mt-0.5 h-5 w-5 shrink-0',
                toast.variant === 'success' && 'text-emerald-600',
                toast.variant === 'warning' && 'text-amber-600',
                toast.variant === 'error' && 'text-rose-600',
                toast.variant === 'info' && 'text-[#7c3aed]'
              )}
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-[#17131f]">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-xs text-[#514a59] leading-relaxed">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="rounded p-1 text-[#6f6878] hover:bg-[#f1edf7]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};

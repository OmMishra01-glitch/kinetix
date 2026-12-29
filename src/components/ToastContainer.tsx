import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useIronPulse } from '../hooks/useIronPulseStore';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useIronPulse();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-24 lg:bottom-6 left-1/2 -translate-x-1/2 z-[90] flex flex-col gap-2 pointer-events-none w-[calc(100%-2rem)] max-w-md safe-area-toast">
      {toasts.map((toast) => {
        const icon =
          toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-[#C8F558] shrink-0" />
          ) : toast.type === 'warning' ? (
            <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0" />
          ) : toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-[#F43F5E] shrink-0" />
          ) : (
            <Info className="w-4 h-4 text-[#38BDF8] shrink-0" />
          );

        const borderClass =
          toast.type === 'success'
            ? 'border-[#C8F558]/35'
            : toast.type === 'warning'
            ? 'border-[#F59E0B]/35'
            : toast.type === 'error'
            ? 'border-[#F43F5E]/45'
            : 'border-[#38BDF8]/35';

        return (
          <div
            key={toast.id}
            role="status"
            aria-live="polite"
            className={`pointer-events-auto animate-slide-up flex items-center gap-3 px-4 py-3 rounded-2xl bg-[#1E1E24]/95 backdrop-blur-md border ${borderClass} shadow-2xl shadow-black/50`}
          >
            {icon}
            <span className="text-sm font-medium text-[#F4F4F6] flex-1">{toast.message}</span>
            {toast.actionLabel && toast.onAction && (
              <button
                onClick={() => {
                  toast.onAction?.();
                  dismissToast(toast.id);
                }}
                className="pressable px-2.5 py-1 rounded-lg bg-[#C8F558] text-[#0A0A0B] text-xs font-bold shrink-0"
              >
                {toast.actionLabel}
              </button>
            )}
            <button
              onClick={() => dismissToast(toast.id)}
              className="text-zinc-300 hover:text-white transition-colors shrink-0"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};

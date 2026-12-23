import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import type { ToastItem } from '../types';

const TONE_ICON: Record<ToastItem['tone'], React.ReactNode> = {
  success: <CheckCircle2 className="h-4 w-4 text-[#139E46] shrink-0" />,
  info: <Info className="h-4 w-4 text-[#38BDF8] shrink-0" />,
  warning: <AlertTriangle className="h-4 w-4 text-[#F59E0B] shrink-0" />,
  error: <XCircle className="h-4 w-4 text-[#EF4444] shrink-0" />,
};

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-50 flex flex-col gap-2.5 w-[calc(100vw-2rem)] max-w-sm pointer-events-none no-print"
      role="status"
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto animate-ipam-enter flex items-start gap-3 rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] shadow-lg px-4 py-3"
        >
          <div className="mt-0.5">{TONE_ICON[toast.tone]}</div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-[#1A241E] dark:text-[#F1F6F3] leading-snug">
              {toast.title}
            </p>
            {toast.description && (
              <p className="mt-0.5 text-xs text-[#4D5E54] dark:text-[#B7C9BE] leading-snug">
                {toast.description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            className="text-[#6C7D72] hover:text-[#1A241E] dark:hover:text-white transition-colors p-0.5 rounded-md cursor-pointer"
            aria-label="Fechar notificação"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
};

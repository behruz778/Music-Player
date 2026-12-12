import React from 'react';
import { CheckCircle2, Info, AlertCircle, X } from 'lucide-react';
import { useUnifiedPlayer } from '../context/UnifiedPlayerContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useUnifiedPlayer();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[80] flex flex-col gap-2 w-[calc(100vw-2rem)] max-w-sm pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto rounded-2xl liquid-glass-strong px-4 py-3 flex items-center gap-2.5 text-xs font-medium text-white animate-spring-in"
        >
          {toast.type === 'success' ? (
            <CheckCircle2 size={16} className="text-[#FF9F0A] shrink-0" />
          ) : toast.type === 'error' ? (
            <AlertCircle size={16} className="text-[#FF2D55] shrink-0" />
          ) : (
            <Info size={16} className="text-neutral-300 shrink-0" />
          )}
          <span className="flex-1 leading-snug">{toast.text}</span>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            className="text-neutral-400 hover:text-white p-0.5 cursor-pointer"
            aria-label="Yopish"
          >
            <X size={13} />
          </button>
        </div>
      ))}
    </div>
  );
};

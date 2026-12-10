import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useUnifiedPlayer } from '../context/UnifiedPlayerContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useUnifiedPlayer();

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed top-4 right-4 z-[85] flex flex-col gap-2 max-w-xs w-[calc(100vw-2rem)] pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl backdrop-blur-xl border shadow-xl text-xs font-medium ${
            toast.type === 'error'
              ? 'bg-red-950/95 border-red-500/35 text-red-100'
              : toast.type === 'success'
              ? 'bg-[#17281D]/95 border-[#1DB954]/35 text-emerald-50'
              : 'bg-[#1D1D1D]/95 border-white/12 text-neutral-100'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle size={15} className="text-red-400 shrink-0" />
          ) : toast.type === 'success' ? (
            <CheckCircle2 size={15} className="text-[#1DB954] shrink-0" />
          ) : (
            <Info size={15} className="text-neutral-300 shrink-0" />
          )}
          <span className="flex-1 leading-snug">{toast.text}</span>
          <button
            onClick={() => dismissToast(toast.id)}
            className="p-1 rounded text-neutral-400 hover:text-white cursor-pointer"
            aria-label="Yopish"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
};

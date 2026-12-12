import React from 'react';
import { Loader2, LogOut } from 'lucide-react';
import { useUnifiedPlayer } from '../context/UnifiedPlayerContext';

export const GoogleYouTubeSignInButton: React.FC<{ compact?: boolean }> = ({
  compact = false,
}) => {
  const {
    ytUser,
    ytChannel,
    isYouTubeConnecting,
    connectYouTubeAccount,
    disconnectYouTubeAccount,
  } = useUnifiedPlayer();

  if (ytUser) {
    const displayName = ytChannel?.title || ytUser.displayName || 'YouTube akkaunt';
    const avatar = ytChannel?.avatar || ytUser.photoURL || undefined;

    return (
      <div className="inline-flex items-center gap-2.5 rounded-xl bg-white/8 border border-white/10 pl-2 pr-2.5 py-1.5 max-w-full">
        {avatar ? (
          <img
            src={avatar}
            alt={displayName}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="w-7 h-7 rounded-full object-cover shrink-0"
          />
        ) : (
          <div className="w-7 h-7 rounded-full bg-[#1DB954] text-black text-xs font-bold flex items-center justify-center shrink-0">
            {displayName.charAt(0).toUpperCase()}
          </div>
        )}
        <div className="min-w-0">
          <p className="text-xs font-semibold text-white truncate max-w-[140px]">
            {displayName}
          </p>
          {!compact && ytChannel?.subscriberCount && (
            <p className="text-[10px] text-neutral-400 font-mono tabular-nums">
              {Number(ytChannel.subscriberCount).toLocaleString()} obunachi
            </p>
          )}
        </div>
        <button
          onClick={disconnectYouTubeAccount}
          className="p-1.5 rounded-lg text-neutral-400 hover:text-red-400 hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          title="YouTube akkauntdan chiqish"
          aria-label="YouTube akkauntdan chiqish"
        >
          <LogOut size={14} />
        </button>
      </div>
    );
  }

  return (
    <button
      onClick={connectYouTubeAccount}
      disabled={isYouTubeConnecting}
      className={`inline-flex items-center justify-center gap-2.5 rounded-xl bg-white text-[#1F1F1F] hover:bg-neutral-100 active:scale-[0.98] transition-all font-semibold shadow-sm border border-neutral-300 cursor-pointer disabled:opacity-60 whitespace-nowrap ${
        compact ? 'px-3.5 py-2 text-xs min-h-[40px]' : 'px-4 py-2.5 text-sm min-h-[44px]'
      }`}
    >
      {isYouTubeConnecting ? (
        <Loader2 size={16} className="animate-spin text-[#4285F4]" />
      ) : (
        <svg viewBox="0 0 48 48" className="w-4 h-4 shrink-0" aria-hidden="true">
          <path
            fill="#EA4335"
            d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
          />
          <path
            fill="#4285F4"
            d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
          />
          <path
            fill="#FBBC05"
            d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
          />
          <path
            fill="#34A853"
            d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
          />
        </svg>
      )}
      <span>{isYouTubeConnecting ? 'Ulanmoqda...' : 'Google / YouTube bilan kirish'}</span>
    </button>
  );
};

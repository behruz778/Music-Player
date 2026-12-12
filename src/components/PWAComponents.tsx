import React, { useEffect, useState } from 'react';
import { Check, Download, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWA';

export function PWAInstallPrompt() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem('sado_pwa_banner_dismissed') === '1';
    } catch {
      return false;
    }
  });
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled || dismissed || (!isInstallable && !isIOS)) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem('sado_pwa_banner_dismissed', '1');
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed top-4 right-4 left-4 sm:left-auto sm:w-[360px] z-[66] animate-spring-in">
      <div className="rounded-2xl liquid-glass-strong p-3.5 flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#FF9F0A] to-[#FF2D55] text-white flex items-center justify-center shrink-0 shadow-md">
          <Smartphone size={18} />
        </div>

        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold text-white">Sado ilovasini o‘rnating</p>
          <p className="text-[11px] text-neutral-300 mt-0.5 leading-snug">
            Tezkor ochish va ekran bloklanganda fon ijrosi uchun bosh ekranga qo‘shing
          </p>

          {showIOSGuide && (
            <div className="mt-2 p-2.5 rounded-xl bg-black/50 border border-white/10 text-[11px] text-neutral-200 flex items-center gap-2">
              <Share size={14} className="text-[#FF9F0A] shrink-0" />
              <span>Safari’da «Ulashish» → «Bosh ekranga qo‘shish»ni bosing.</span>
            </div>
          )}

          <div className="flex items-center gap-2 mt-2.5">
            {isInstallable ? (
              <button
                type="button"
                onClick={() => {
                  install();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FF9F0A] hover:bg-[#FFB340] text-black text-[11px] font-bold transition-colors cursor-pointer"
              >
                <Download size={12} />
                <span>O‘rnatish</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowIOSGuide((p) => !p)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FF9F0A] hover:bg-[#FFB340] text-black text-[11px] font-bold transition-colors cursor-pointer"
              >
                <Share size={12} />
                <span>Qanday o‘rnatish?</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleDismiss}
              className="px-2.5 py-1.5 rounded-full text-[11px] text-neutral-400 hover:text-white cursor-pointer"
            >
              Keyinroq
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          className="text-neutral-400 hover:text-white p-1 cursor-pointer"
          aria-label="Yopish"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
}

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSHint, setShowIOSHint] = useState(false);

  if (isInstalled) {
    return (
      <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold">
        <Check size={14} />
        <span>Ilova o‘rnatilgan</span>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => {
          if (isInstallable) {
            install();
          } else {
            setShowIOSHint((p) => !p);
          }
        }}
        className={`inline-flex items-center justify-center gap-2 rounded-full font-bold transition-all cursor-pointer ${
          compact
            ? 'w-full px-3.5 py-2 bg-white/[0.08] hover:bg-[#FF9F0A] hover:text-black text-white text-xs'
            : 'px-5 py-2.5 bg-[#FF9F0A] hover:bg-[#FFB340] text-black text-xs shadow-lg shadow-[#FF9F0A]/25'
        }`}
      >
        <Download size={14} />
        <span>{isIOS ? 'iPhone’ga o‘rnatish' : 'Ilovani o‘rnatish'}</span>
      </button>

      {showIOSHint && !isInstallable && (
        <p className="text-[11px] text-neutral-400 leading-relaxed">
          {isIOS
            ? 'Safari pastki panelidagi «Ulashish» tugmasini bosib «Bosh ekranga qo‘shish»ni tanlang.'
            : 'Brauzer manzil satridagi «O‘rnatish» belgisini yoki menyudagi «Ilovani o‘rnatish» bandini bosing.'}
        </p>
      )}
    </div>
  );
}

export function OfflineIndicator() {
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  useEffect(() => {
    const onOffline = () => setIsOffline(true);
    const onOnline = () => setIsOffline(false);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div className="fixed top-3 left-1/2 -translate-x-1/2 z-[75] px-4 py-2 rounded-full liquid-glass-strong border border-[#FF9F0A]/35 text-xs font-semibold text-[#FFD18A] flex items-center gap-2 shadow-xl">
      <WifiOff size={14} className="text-[#FF9F0A]" />
      <span>Oflayn rejim · Mahalliy audio tinglash faol</span>
    </div>
  );
}

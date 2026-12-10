import React, { useState } from 'react';
import { Download, MoreVertical, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWA';

export const PWAInstallButton: React.FC<{
  compact?: boolean;
  alwaysShow?: boolean;
}> = ({ compact = false, alwaysShow = true }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [guideTab, setGuideTab] = useState<'android' | 'ios'>(isIOS ? 'ios' : 'android');

  if (isInstalled) return null;
  if (!isInstallable && !alwaysShow && !isIOS) return null;

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) return;
      return;
    }
    setGuideTab(isIOS ? 'ios' : 'android');
    setShowGuide(true);
  };

  return (
    <>
      <button
        onClick={handleClick}
        className={`inline-flex items-center justify-center gap-2 rounded-xl bg-[#1DB954]/15 text-[#1DB954] border border-[#1DB954]/30 hover:bg-[#1DB954] hover:text-black font-semibold transition-colors cursor-pointer whitespace-nowrap ${
          compact ? 'px-3 py-2 text-xs min-h-[40px] w-full' : 'px-3.5 py-2 text-xs min-h-[40px]'
        }`}
      >
        <Download size={15} />
        <span>Ilovani o‘rnatish</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-xs p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Telefonga ilova qilib o‘rnatish"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#181818] border border-white/12 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#1DB954]/15 text-[#1DB954] flex items-center justify-center">
                  <Smartphone size={18} />
                </div>
                <div>
                  <h3 className="text-base font-bold font-display text-white">
                    Sado’ni telefonga o‘rnatish
                  </h3>
                  <p className="text-[11px] text-neutral-400">
                    Boshqa ilovalar kabi asosiy ekranda turadi
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowGuide(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-neutral-400 hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Yopish"
              >
                <X size={18} />
              </button>
            </div>

            {/* Android / iOS switcher */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#121212] border border-white/8">
              <button
                onClick={() => setGuideTab('android')}
                className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  guideTab === 'android'
                    ? 'bg-[#1DB954] text-black'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                Android (Chrome)
              </button>
              <button
                onClick={() => setGuideTab('ios')}
                className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  guideTab === 'ios'
                    ? 'bg-[#1DB954] text-black'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                iPhone / iPad (Safari)
              </button>
            </div>

            {guideTab === 'android' ? (
              <ol className="text-sm text-neutral-200 space-y-2.5 list-decimal list-inside leading-relaxed">
                <li>
                  Brauzer yuqori o‘ng burchagidagi{' '}
                  <span className="inline-flex items-center align-middle px-1.5 py-0.5 rounded bg-white/10 text-white">
                    <MoreVertical size={13} />
                  </span>{' '}
                  menyu tugmasini bosing.
                </li>
                <li>
                  <strong>“Ilovani o‘rnatish”</strong> yoki{' '}
                  <strong>“Bosh ekranga qo‘shish”</strong> bandini tanlang.
                </li>
                <li>
                  <strong>“O‘rnatish”</strong> tugmasini bosing — Sado telefoningiz ekranida alohida
                  ilova sifatida paydo bo‘ladi!
                </li>
              </ol>
            ) : (
              <ol className="text-sm text-neutral-200 space-y-2.5 list-decimal list-inside leading-relaxed">
                <li>
                  Safari pastki panelidagi{' '}
                  <span className="inline-flex items-center gap-1 align-middle px-1.5 py-0.5 rounded bg-white/10 text-white text-xs">
                    <Share size={12} /> Ulashish
                  </span>{' '}
                  tugmasini bosing.
                </li>
                <li>
                  Pastga suring va <strong>“Bosh ekranga qo‘shish” (Add to Home Screen)</strong>{' '}
                  bandini bosing.
                </li>
                <li>
                  Yuqori o‘ngdagi <strong>“Qo‘shish”</strong> ni bosing — Sado to‘liq ekranli mobil
                  ilova sifatida ochiladi.
                </li>
              </ol>
            )}

            <button
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-xl bg-[#1DB954] text-black text-sm font-semibold hover:bg-[#1ED760] transition-colors cursor-pointer"
            >
              Tushunarli
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const PhoneInstallBanner: React.FC = () => {
  const { isInstalled } = usePWAInstall();
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem('sado_install_banner_dismissed') === '1';
    } catch {
      return false;
    }
  });

  if (isInstalled || dismissed) return null;

  return (
    <div className="rounded-2xl bg-[#181818] border border-[#1DB954]/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-[#1DB954]/15 text-[#1DB954] flex items-center justify-center shrink-0">
          <Smartphone size={20} />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-bold text-white leading-tight">
            Sado’ni telefon ekraniga ilova qilib o‘rnating
          </p>
          <p className="text-xs text-neutral-400 mt-0.5">
            Brauzersiz, tezkor va oflayn mahalliy fayllar bilan boshqa ilovalar kabi ishlang
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <PWAInstallButton alwaysShow />
        <button
          onClick={() => {
            setDismissed(true);
            try {
              sessionStorage.setItem('sado_install_banner_dismissed', '1');
            } catch {
              // ignore
            }
          }}
          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-neutral-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          aria-label="Yashirish"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      className="fixed top-3 left-1/2 -translate-x-1/2 z-[80] inline-flex items-center gap-2 rounded-xl bg-amber-500/95 text-black px-3.5 py-2 text-xs font-semibold shadow-xl max-w-[92vw]"
      role="status"
    >
      <WifiOff size={15} className="shrink-0" />
      <span className="truncate">Oflayn rejim — mahalliy saqlangan treklar ishlaydi</span>
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, HardDrive, KeyRound, Settings2, Trash2, Tv, X } from 'lucide-react';
import { useUnifiedPlayer } from '../context/UnifiedPlayerContext';
import { GoogleYouTubeSignInButton } from './GoogleYouTubeSignInButton';
import { PWAInstallButton } from './PWAComponents';

const DEFAULT_SPEEDS = [0.75, 1, 1.25, 1.5];

export const SettingsModal: React.FC = () => {
  const {
    isSettingsOpen,
    setIsSettingsOpen,
    settings,
    updateSettings,
    localTracks,
    playlists,
    likedTracks,
    history,
    clearHistory,
  } = useUnifiedPlayer();

  const [apiKeyInput, setApiKeyInput] = useState(settings.youtubeApiKey);
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    if (isSettingsOpen) {
      setApiKeyInput(settings.youtubeApiKey);
    }
  }, [isSettingsOpen, settings.youtubeApiKey]);

  if (!isSettingsOpen) return null;

  const handleSaveKey = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({ youtubeApiKey: apiKeyInput.trim() });
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center p-2 sm:p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Sozlamalar"
    >
      <div className="w-full max-w-lg rounded-2xl bg-[#181818] border border-white/10 shadow-2xl overflow-hidden max-h-[88vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/8 shrink-0">
          <div className="flex items-center gap-2.5">
            <Settings2 size={18} className="text-[#1DB954]" />
            <h2 className="text-base font-bold font-display text-white">Sozlamalar</h2>
          </div>
          <button
            onClick={() => setIsSettingsOpen(false)}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-neutral-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Yopish"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-6 overflow-y-auto">
          {/* Connected YouTube Account */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <Tv size={16} className="text-[#1DB954]" />
              <h3 className="text-sm font-semibold text-white">YouTube akkaunt ulanishi</h3>
            </div>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Google / YouTube akkauntingizni ulang — shaxsiy pleylistlaringiz, yoqtirilgan
              videolaringiz va obuna bo‘lgan kanallaringiz ilova ichida ochiladi.
            </p>
            <div>
              <GoogleYouTubeSignInButton />
            </div>
          </section>

          <hr className="border-white/8" />

          {/* Optional YouTube Data API v3 Key */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <KeyRound size={16} className="text-[#1DB954]" />
              <h3 className="text-sm font-semibold text-white">
                Shaxsiy YouTube Data API v3 kaliti (ixtiyoriy)
              </h3>
            </div>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Sado jonli YouTube qidiruvi va to‘liq musiqa bazasi kalitsiz ham ishlaydi. Agar o‘z
              Google Cloud YouTube Data API v3 kalitingiz bo‘lsa, qo‘shimcha zaxira sifatida
              kiritishingiz mumkin.
            </p>

            <form onSubmit={handleSaveKey} className="space-y-2.5">
              <div className="relative">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  placeholder="AIzaSy... (ixtiyoriy)"
                  className="w-full pl-3.5 pr-11 py-2.5 rounded-xl bg-[#121212] border border-white/12 text-sm text-white font-mono placeholder:font-sans placeholder:text-neutral-500 focus:outline-none focus:border-[#1DB954]"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-neutral-400 hover:text-white cursor-pointer"
                  aria-label={showKey ? 'Kalitni yashirish' : 'Kalitni ko‘rsatish'}
                >
                  {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                {settings.youtubeApiKey ? (
                  <button
                    type="button"
                    onClick={() => {
                      setApiKeyInput('');
                      updateSettings({ youtubeApiKey: '' });
                    }}
                    className="inline-flex items-center gap-1.5 text-xs text-neutral-400 hover:text-red-400 transition-colors cursor-pointer"
                  >
                    <Trash2 size={14} />
                    Kalitni o‘chirish
                  </button>
                ) : (
                  <span className="text-xs text-neutral-500">
                    Jonli qidiruv avtomatik faol
                  </span>
                )}
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#1DB954] text-black text-xs font-semibold hover:bg-[#1ED760] transition-colors cursor-pointer"
                >
                  Saqlash
                </button>
              </div>
            </form>
          </section>

          <hr className="border-white/8" />

          {/* Playback Preferences */}
          <section className="space-y-4">
            <h3 className="text-sm font-semibold text-white">Ijro sozlamalari</h3>

            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm text-neutral-200">YouTube video oynasi</p>
                <p className="text-xs text-neutral-400 mt-0.5">
                  O‘chirilganda treklar faqat audio rejimida tejamkor ijro etiladi
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.preferVideoMode}
                onClick={() => updateSettings({ preferVideoMode: !settings.preferVideoMode })}
                className={`relative w-11 h-6 rounded-full transition-colors shrink-0 cursor-pointer ${
                  settings.preferVideoMode ? 'bg-[#1DB954]' : 'bg-white/15'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-white shadow-sm transform transition-transform ${
                    settings.preferVideoMode ? 'translate-x-5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm text-neutral-200">Standart ijro tezligi</p>
                <p className="text-xs text-neutral-400 mt-0.5">
                  Barcha audio va YouTube treklariga qo‘llaniladi
                </p>
              </div>
              <div className="flex items-center gap-1 bg-[#121212] p-1 rounded-xl border border-white/8">
                {DEFAULT_SPEEDS.map((speed) => (
                  <button
                    key={speed}
                    onClick={() => updateSettings({ defaultPlaybackRate: speed })}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono tabular-nums transition-colors cursor-pointer ${
                      settings.defaultPlaybackRate === speed
                        ? 'bg-[#1DB954] text-black font-semibold'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    {speed}x
                  </button>
                ))}
              </div>
            </div>
          </section>

          <hr className="border-white/8" />

          {/* Local Storage & Phone Install */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <HardDrive size={16} className="text-neutral-300" />
              <h3 className="text-sm font-semibold text-white">Xotira va telefon ilovasi</h3>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
              <div className="p-3 rounded-xl bg-[#121212] border border-white/6">
                <p className="text-lg font-bold font-mono tabular-nums text-white">
                  {localTracks.length}
                </p>
                <p className="text-[11px] text-neutral-400 mt-0.5">Mahalliy fayl</p>
              </div>
              <div className="p-3 rounded-xl bg-[#121212] border border-white/6">
                <p className="text-lg font-bold font-mono tabular-nums text-white">
                  {playlists.length}
                </p>
                <p className="text-[11px] text-neutral-400 mt-0.5">Pleylist</p>
              </div>
              <div className="p-3 rounded-xl bg-[#121212] border border-white/6">
                <p className="text-lg font-bold font-mono tabular-nums text-white">
                  {likedTracks.length}
                </p>
                <p className="text-[11px] text-neutral-400 mt-0.5">Sevimli</p>
              </div>
              <div className="p-3 rounded-xl bg-[#121212] border border-white/6">
                <p className="text-lg font-bold font-mono tabular-nums text-white">
                  {history.length}
                </p>
                <p className="text-[11px] text-neutral-400 mt-0.5">Tarix</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <PWAInstallButton alwaysShow />
              {history.length > 0 && (
                <button
                  onClick={clearHistory}
                  className="text-xs font-medium text-neutral-400 hover:text-red-400 transition-colors cursor-pointer"
                >
                  Tinglash tarixini tozalash
                </button>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

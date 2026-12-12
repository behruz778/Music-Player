import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  ExternalLink,
  Gauge,
  Headphones,
  KeyRound,
  Loader2,
  LogIn,
  LogOut,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
  Youtube,
} from 'lucide-react';
import { useUnifiedPlayer } from '../context/UnifiedPlayerContext';
import { PWAInstallButton } from '../components/PWAComponents';

const RATES = [0.75, 1, 1.25, 1.5, 2];

export const SettingsView: React.FC = () => {
  const {
    settings,
    updateSettings,
    isWakeLockSupported,
    isWakeLockActive,
    localTracks,
    playlists,
    likedTracks,
    history,
    clearHistory,
    ytUser,
    ytChannel,
    isYouTubeConnecting,
    ytAuthError,
    ytAuthErrorCode,
    clearYtAuthError,
    connectYouTubeAccount,
    disconnectYouTubeAccount,
  } = useUnifiedPlayer();

  const [apiKey, setApiKey] = useState(settings.youtubeApiKey);
  const [rate, setRate] = useState(settings.defaultPlaybackRate);
  const [preferVideo, setPreferVideo] = useState(settings.preferVideoMode);
  const [keepScreenAwake, setKeepScreenAwake] = useState(Boolean(settings.keepScreenAwake));

  useEffect(() => {
    setApiKey(settings.youtubeApiKey);
    setRate(settings.defaultPlaybackRate);
    setPreferVideo(settings.preferVideoMode);
    setKeepScreenAwake(Boolean(settings.keepScreenAwake));
  }, [settings]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      youtubeApiKey: apiKey.trim(),
      defaultPlaybackRate: rate,
      preferVideoMode: preferVideo,
      keepScreenAwake,
    });
  };

  const backgroundAudioOnly = !preferVideo;

  const handleToggleBackgroundAudio = () => {
    const nextBgAudio = !backgroundAudioOnly;
    setPreferVideo(!nextBgAudio);
    updateSettings({ preferVideoMode: !nextBgAudio });
  };

  const handleToggleWakeLock = () => {
    const next = !keepScreenAwake;
    setKeepScreenAwake(next);
    updateSettings({ keepScreenAwake: next });
  };

  return (
    <div className="space-y-6 pb-8 max-w-3xl mx-auto">
      <header className="sticky top-0 z-30 -mx-4 sm:-mx-6 px-4 sm:px-6 safe-header pb-3 bg-[#0A0A0C]/92 backdrop-blur-xl border-b border-white/[0.07]">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold font-display text-white tracking-tight">
            Sozlamalar
          </h1>
          <p className="text-xs sm:text-sm text-neutral-400 mt-0.5">
            Akkaunt, fon audio, ilovani o‘rnatish va xotira boshqaruvi
          </p>
        </div>
      </header>

      {/* PWA Install Card */}
      <section className="rounded-3xl bg-[#121215] border border-white/[0.08] p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#FF9F0A]/15 text-[#FF9F0A] flex items-center justify-center shrink-0">
              <Smartphone size={20} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Ilovani qurilmaga o‘rnatish (PWA)</h2>
              <p className="text-xs text-neutral-400 mt-0.5">
                Tezkor ochish, oflayn kesh va ekran bloklanganda fon ijrosi uchun
              </p>
            </div>
          </div>
        </div>

        <PWAInstallButton />

        <div className="rounded-2xl bg-[#0A0A0C] border border-white/[0.06] p-3.5 text-xs text-neutral-400 leading-relaxed">
          <span className="text-neutral-200 font-semibold">iPhone (Safari):</span> Pastki «Ulashish» (Share) tugmasini bosing va <strong className="text-white">«Bosh ekranga qo‘shish»</strong> bandini tanlang.
        </div>
      </section>

      {/* YouTube Account Integration */}
      <section className="rounded-3xl bg-[#121215] border border-white/[0.08] p-5 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#FF2D55]/15 text-[#FF2D55] flex items-center justify-center shrink-0">
            <Youtube size={22} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white">YouTube akkaunt (Google)</h2>
            <p className="text-xs text-neutral-400 mt-0.5">
              Shaxsiy pleylistlaringiz, yoqtirgan videolaringiz va obunalaringizni sinxronlash
            </p>
          </div>
        </div>

        {ytUser ? (
          <div className="rounded-2xl bg-[#0A0A0C] border border-white/[0.08] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {ytChannel?.avatar || ytUser.photoURL ? (
                <img
                  src={ytChannel?.avatar || ytUser.photoURL || ''}
                  alt={ytChannel?.title || ytUser.displayName || 'YouTube'}
                  loading="lazy"
                  decoding="async"
                  className="w-10 h-10 rounded-full object-cover border border-white/15 shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-[#FF2D55]/20 text-[#FF2D55] flex items-center justify-center font-bold shrink-0">
                  Y
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate">
                  {ytChannel?.title || ytUser.displayName || 'YouTube foydalanuvchi'}
                </p>
                <p className="text-xs text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 size={12} /> Ulangan
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={disconnectYouTubeAccount}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/[0.08] hover:bg-red-500/20 text-xs font-semibold text-neutral-200 hover:text-red-300 transition-colors cursor-pointer"
            >
              <LogOut size={14} />
              <span>Uzish</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              clearYtAuthError();
              connectYouTubeAccount();
            }}
            disabled={isYouTubeConnecting}
            className="w-full py-3 rounded-2xl bg-[#FF2D55] hover:bg-[#FF375F] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-lg shadow-[#FF2D55]/25 disabled:opacity-50 transition-all cursor-pointer"
          >
            {isYouTubeConnecting ? (
              <Loader2 size={15} className="animate-spin" />
            ) : (
              <LogIn size={15} />
            )}
            <span>Google / YouTube orqali kirish</span>
          </button>
        )}

        {ytAuthError && (
          <div className="rounded-2xl bg-red-500/10 border border-red-500/25 p-3 text-xs text-red-200 space-y-1">
            <p>{ytAuthError}</p>
            {ytAuthErrorCode && (
              <p className="text-[10px] font-mono text-red-300/70">Kod: {ytAuthErrorCode}</p>
            )}
          </div>
        )}
      </section>

      {/* Playback & API Key Form */}
      <form
        onSubmit={handleSave}
        className="rounded-3xl bg-[#121215] border border-white/[0.08] p-5 space-y-5"
      >
        <div className="space-y-2.5">
          <label className="text-xs font-bold text-white flex items-center gap-2">
            <KeyRound size={14} className="text-[#FF9F0A]" />
            YouTube Data API v3 kaliti (ixtiyoriy)
          </label>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="AIzaSy... (bo‘sh qoldirsangiz ham qidiruv ishlaydi)"
            className="w-full px-4 py-3 rounded-2xl bg-[#0A0A0C] border border-white/[0.1] text-xs font-mono text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#FF9F0A]"
          />
          <a
            href="https://console.cloud.google.com/apis/library/youtube.googleapis.com"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[11px] text-neutral-400 hover:text-[#FF9F0A] transition-colors"
          >
            Google Cloud Console’da kalit olish <ExternalLink size={11} />
          </a>
        </div>

        <div className="space-y-2.5 pt-3 border-t border-white/[0.08]">
          <label className="text-xs font-bold text-white flex items-center gap-2">
            <Gauge size={14} className="text-[#FF9F0A]" />
            Standart ijro tezligi
          </label>
          <div className="flex flex-wrap gap-2">
            {RATES.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRate(r)}
                className={`px-3.5 py-2 rounded-full text-xs font-mono font-semibold border transition-colors cursor-pointer ${
                  rate === r
                    ? 'bg-[#FF9F0A] text-black border-[#FF9F0A]'
                    : 'bg-white/[0.06] text-neutral-300 border-white/[0.08] hover:bg-white/[0.12]'
                }`}
              >
                {r}x
              </button>
            ))}
          </div>
        </div>

        {/* Background Audio / Audio-Only Mode Toggle */}
        <div className="flex items-center justify-between gap-4 pt-3 border-t border-white/[0.08]">
          <div className="flex items-start gap-2.5">
            <Headphones size={16} className="text-emerald-400 mt-0.5 shrink-0" />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-xs font-bold text-white">
                  Fon audio / Faqat audio rejimi
                </p>
                {backgroundAudioOnly && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                    Tavsiya etiladi
                  </span>
                )}
              </div>
              <p className="text-[11px] text-neutral-400 mt-0.5 leading-relaxed">
                Yoqiq bo‘lsa, iOS va Android ekran bloklanganda ham uzluksiz ishlashi uchun to‘g‘ridan-to‘g‘ri audio oqim ustuvor bo‘ladi. O‘chiq bo‘lsa, YouTube video rejimi ochiladi.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleToggleBackgroundAudio}
            className="min-w-[44px] min-h-[44px] flex items-center justify-end cursor-pointer shrink-0"
            aria-label="Fon audio va faqat audio rejimini yoqish"
            aria-pressed={backgroundAudioOnly}
          >
            <div
              className={`w-12 h-7 rounded-full p-1 transition-colors ${
                backgroundAudioOnly ? 'bg-emerald-500' : 'bg-white/15'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white transition-transform ${
                  backgroundAudioOnly ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </div>
          </button>
        </div>

        {/* Keep Screen Awake (navigator.wakeLock) Toggle */}
        <div className="flex items-center justify-between gap-4 pt-3 border-t border-white/[0.08]">
          <div className="flex items-start gap-2.5">
            <Sun size={16} className="text-[#FF9F0A] mt-0.5 shrink-0" />
            <div>
              <div className="flex items-center gap-2">
                <p className="text-xs font-bold text-white">Ekranni uyg‘oq saqlash</p>
                {keepScreenAwake && isWakeLockActive && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#FF9F0A]/15 text-[#FF9F0A] border border-[#FF9F0A]/30">
                    Faol
                  </span>
                )}
              </div>
              <p className="text-[11px] text-neutral-400 mt-0.5">
                {isWakeLockSupported
                  ? 'Faqat musiqa yoki video ijro etilayotganda telefon ekrani o‘chib qolishini oldini oladi'
                  : 'Ushbu brauzer Wake Lock API funksiyasini qo‘llab-quvvatlamaydi'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleToggleWakeLock}
            disabled={!isWakeLockSupported}
            className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
              !isWakeLockSupported
                ? 'bg-white/10 opacity-45 cursor-not-allowed'
                : keepScreenAwake
                ? 'bg-[#FF9F0A] cursor-pointer'
                : 'bg-white/15 cursor-pointer'
            }`}
            aria-label="Ekranni uyg‘oq saqlash"
            aria-pressed={keepScreenAwake}
          >
            <div
              className={`w-5 h-5 rounded-full bg-white transition-transform ${
                keepScreenAwake ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <button
          type="submit"
          className="w-full py-3 rounded-2xl bg-[#FF9F0A] hover:bg-[#FFB340] text-black text-xs font-bold transition-colors cursor-pointer"
        >
          Sozlamalarni saqlash
        </button>
      </form>

      {/* Storage & Privacy Stats */}
      <section className="rounded-3xl bg-[#121215] border border-white/[0.08] p-5 space-y-4">
        <div className="flex items-center gap-2 text-xs font-bold text-white">
          <Database size={15} className="text-[#FF9F0A]" />
          <span>Mahalliy xotira va tarix</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { label: 'Mahalliy audio', value: localTracks.length },
            { label: 'Pleylistlar', value: playlists.length },
            { label: 'Sevimlilar', value: likedTracks.length },
            { label: 'Tarix', value: history.length },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl bg-[#0A0A0C] border border-white/[0.06] p-3 text-center"
            >
              <p className="text-lg font-extrabold font-mono text-white">{stat.value}</p>
              <p className="text-[11px] text-neutral-400 mt-0.5">{stat.label}</p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.06]">
          <div className="flex items-center gap-2 text-xs text-neutral-400">
            <ShieldCheck size={15} className="text-emerald-400 shrink-0" />
            <span>Barcha fayllar va EQ sozlamalari faqat qurilmangizda saqlanadi</span>
          </div>

          <button
            type="button"
            onClick={clearHistory}
            disabled={history.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/[0.06] hover:bg-red-500/20 text-xs font-semibold text-neutral-300 hover:text-red-300 disabled:opacity-35 transition-colors cursor-pointer"
          >
            <Trash2 size={13} />
            <span>Tarixni tozalash</span>
          </button>
        </div>
      </section>
    </div>
  );
};

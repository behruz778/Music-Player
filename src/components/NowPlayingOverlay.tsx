import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Download,
  Heart,
  ListMusic,
  ListPlus,
  Loader2,
  Moon,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Sparkles,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { usePlayerState, usePlayerTime } from '../context/UnifiedPlayerContext';
import { useSwipeDismiss } from '../hooks/useSwipeDismiss';
import { getPresetLabel } from '../services/equalizerEngine';
import { SleepTimerMode } from '../types/media';
import { formatTime, getSourceLabel } from '../utils/format';
import { TrackArtwork } from './TrackArtwork';

const SLEEP_OPTIONS: { id: SleepTimerMode; label: string }[] = [
  { id: 'off', label: 'O‘chirish' },
  { id: '5', label: '5 daqiqa' },
  { id: '15', label: '15 daqiqa' },
  { id: '30', label: '30 daqiqa' },
  { id: '60', label: '60 daqiqa' },
  { id: 'end_of_track', label: 'Trek oxirida' },
];

const WAVEFORM_BARS = [
  32, 54, 42, 76, 60, 88, 52, 68, 94, 72, 46, 82, 66, 90, 56, 74, 86, 48, 62, 92,
  58, 70, 84, 44, 78, 64, 96, 52, 68, 80, 46, 74, 60, 86, 54, 40,
];

const NowPlayingSeekBar: React.FC<{
  fallbackDuration: number;
  onSeek: (time: number) => void;
}> = React.memo(({ fallbackDuration, onSeek }) => {
  const { currentTime, duration } = usePlayerTime();
  const effectiveDuration = duration || fallbackDuration || 0;
  const progressPct =
    effectiveDuration > 0 ? Math.min(100, (currentTime / effectiveDuration) * 100) : 0;

  return (
    <div className="space-y-2">
      <div className="relative h-10 flex items-center">
        <div className="w-full h-9 flex items-center justify-between gap-[3px] pointer-events-none">
          {WAVEFORM_BARS.map((heightPct, i) => {
            const barPct = ((i + 0.5) / WAVEFORM_BARS.length) * 100;
            const isFilled = barPct <= progressPct;
            return (
              <span
                key={i}
                className={`flex-1 rounded-full transition-colors duration-150 ${
                  isFilled ? 'bg-[#FF9F0A]' : 'bg-white/20'
                }`}
                style={{ height: `${heightPct}%` }}
              />
            );
          })}
        </div>
        <input
          type="range"
          min={0}
          max={Math.max(effectiveDuration, 1)}
          step={0.5}
          value={Math.min(currentTime, Math.max(effectiveDuration, 1))}
          onChange={(e) => onSeek(Number(e.target.value))}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          aria-label="Trek vaqtini surish"
        />
      </div>

      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-neutral-400">
        <span>{formatTime(currentTime)}</span>
        <span>{formatTime(effectiveDuration)}</span>
      </div>
    </div>
  );
});
NowPlayingSeekBar.displayName = 'NowPlayingSeekBar';

export const NowPlayingOverlay: React.FC = () => {
  const {
    currentTrack,
    activeEngine,
    queue,
    currentIndex,
    isNowPlayingOpen,
    setIsNowPlayingOpen,
    openVideoPlayer,
    isPlaying,
    isBuffering,
    volume,
    isMuted,
    playbackRate,
    isShuffle,
    repeatMode,
    playbackError,
    eqSettings,
    setIsEqOpen,
    sleepTimerMode,
    sleepTimerRemainingSec,
    setSleepTimer,
    togglePlay,
    nextTrack,
    prevTrack,
    seek,
    setVolume,
    toggleMute,
    setPlaybackRate,
    toggleShuffle,
    cycleRepeatMode,
    isTrackLiked,
    toggleLikeTrack,
    setPlaylistModalTrack,
    downloadTrack,
    downloadingIds,
    jumpToQueueIndex,
  } = usePlayerState();

  const [activeSubPanel, setActiveSubPanel] = useState<'cover' | 'queue' | 'info'>('cover');
  const [showSleepMenu, setShowSleepMenu] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const { dragStyle, bindSwipeHandlers, bindHandleHandlers } = useSwipeDismiss({
    enabled: Boolean(isNowPlayingOpen && currentTrack),
    scrollRef: scrollContainerRef,
    onSwipeDown: () => setIsNowPlayingOpen(false),
    onSwipeBack: () => setIsNowPlayingOpen(false),
  });

  const upcomingQueue = useMemo(() => {
    if (queue.length === 0) return [];
    return queue.map((item, idx) => ({ item, idx }));
  }, [queue]);

  if (!isNowPlayingOpen || !currentTrack) return null;

  const liked = isTrackLiked(currentTrack.id);
  const isDownloading = Boolean(downloadingIds[currentTrack.id]);
  const hasSleepTimer = sleepTimerMode !== 'off';

  const handleOpenEqualizer = () => {
    setIsEqOpen(true);
  };

  const handleSwitchToVideo = () => {
    setIsNowPlayingOpen(false);
    openVideoPlayer(currentTrack, queue);
  };

  const handleCycleRate = () => {
    const rates = [0.75, 1, 1.25, 1.5, 2];
    const nextIdx = (rates.indexOf(playbackRate) + 1) % rates.length;
    setPlaybackRate(rates[nextIdx]);
  };

  return (
    <div
      {...bindSwipeHandlers}
      style={dragStyle}
      className="fixed inset-0 z-50 bg-[#0A0A0C] text-white flex flex-col overflow-hidden animate-spring-in"
    >
      {/* Lightweight Blurred Album-Art Background (max 12px blur for iOS Safari thermal safety) */}
      {currentTrack.artwork && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-cover bg-center scale-110 blur-[12px] opacity-25 transition-opacity duration-500 pointer-events-none"
          style={{ backgroundImage: `url(${currentTrack.artwork})` }}
        />
      )}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-[#0A0A0C]/80 via-[#0A0A0C]/88 to-[#0A0A0C]/98 pointer-events-none"
      />

      {/* Top Glass Header (Universal Safe-Area Below Dynamic Island / Notch) */}
      <header
        {...bindHandleHandlers}
        className="relative z-20 shrink-0 safe-header px-4 sm:px-8 pb-3 flex flex-col gap-2"
      >
        <div className="md:hidden flex justify-center -mt-1 pb-0.5 pointer-events-none">
          <span className="w-10 h-1 rounded-full bg-white/25" />
        </div>

        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setIsNowPlayingOpen(false)}
            className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-full liquid-glass flex items-center justify-center text-white hover:bg-white/15 active:scale-95 transition-all cursor-pointer shrink-0"
            aria-label="Kichraytirish"
            title="Mini pleyerga tushirish"
          >
            <ChevronDown size={22} />
          </button>

          {/* Panel Switcher Pill (Cover / Queue / Info) */}
          <div className="liquid-glass-pill rounded-full p-1 flex items-center gap-0.5 min-w-0">
            {(
              [
                { id: 'cover', label: 'Ijro' },
                { id: 'queue', label: `Navbat (${queue.length})` },
                { id: 'info', label: 'Ma’lumot' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSubPanel(tab.id)}
                className={`min-h-[36px] px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  activeSubPanel === tab.id
                    ? 'bg-[#FF9F0A] text-black shadow-sm'
                    : 'text-neutral-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Sleep Timer & Direct EQ Shortcut */}
          <div className="flex items-center gap-1.5 relative shrink-0">
            <button
              type="button"
              onClick={() => setShowSleepMenu((prev) => !prev)}
              className={`min-w-[44px] min-h-[44px] h-11 px-3 rounded-full liquid-glass flex items-center justify-center gap-1.5 text-xs font-semibold transition-all cursor-pointer ${
                hasSleepTimer ? 'text-[#FF9F0A] border-[#FF9F0A]/40' : 'text-neutral-200 hover:text-white'
              }`}
              title="Uyqu taymeri"
              aria-label="Uyqu taymeri"
            >
              <Moon size={16} />
              {hasSleepTimer && (
                <span className="font-mono text-[11px]">
                  {sleepTimerMode === 'end_of_track' ? 'Oxiri' : formatTime(sleepTimerRemainingSec)}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={handleOpenEqualizer}
              className={`min-w-[44px] min-h-[44px] w-11 h-11 rounded-full liquid-glass flex items-center justify-center transition-all cursor-pointer ${
                eqSettings.enabled && eqSettings.preset !== 'flat'
                  ? 'text-[#FF9F0A] border-[#FF9F0A]/40'
                  : 'text-neutral-200 hover:text-white'
              }`}
              title="Ekvalayzer"
              aria-label="Ekvalayzerni ochish"
            >
              <Sliders size={17} />
            </button>

            {/* Sleep Timer Glass Popover */}
            {showSleepMenu && (
              <div className="absolute right-0 top-13 w-48 rounded-2xl liquid-glass-strong p-2 z-40 animate-spring-in">
                <p className="px-2.5 py-1.5 text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
                  Uyqu taymeri
                </p>
                {SLEEP_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setSleepTimer(opt.id);
                      setShowSleepMenu(false);
                    }}
                    className={`w-full px-3 py-2.5 rounded-xl text-left text-xs font-medium flex items-center justify-between transition-colors cursor-pointer ${
                      sleepTimerMode === opt.id
                        ? 'bg-[#FF9F0A]/20 text-[#FF9F0A] font-semibold'
                        : 'text-neutral-200 hover:bg-white/10'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {sleepTimerMode === opt.id && (
                      <span className="w-2 h-2 rounded-full bg-[#FF9F0A]" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <div
        ref={scrollContainerRef}
        className="relative z-10 flex-1 overflow-y-auto px-5 sm:px-8 safe-bottom-pad flex flex-col justify-between max-w-xl w-full mx-auto"
      >
        {/* Center Stage: Cover Art OR Queue OR Audio Details */}
        <div className="flex-1 flex flex-col justify-center py-4 min-h-0">
          {activeSubPanel === 'cover' && (
            <div className="flex flex-col items-center gap-5">
              <div className="relative w-full max-w-[320px] aspect-square">
                <TrackArtwork
                  src={currentTrack.artwork}
                  alt={currentTrack.title}
                  className={`w-full h-full rounded-[28px] shadow-[0_24px_64px_rgba(0,0,0,0.75)] border border-white/15 transition-transform duration-500 ${
                    isPlaying ? 'scale-100' : 'scale-[0.94]'
                  }`}
                  iconSize={64}
                />
                {currentTrack.youtubeId && (
                  <button
                    type="button"
                    onClick={handleSwitchToVideo}
                    className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full liquid-glass-strong text-xs font-semibold text-white hover:bg-[#FF2D55] transition-colors cursor-pointer"
                  >
                    <Video size={14} className="text-[#FF2D55]" />
                    <span>Video ko‘rish</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {activeSubPanel === 'queue' && (
            <div className="rounded-3xl liquid-glass p-3 max-h-[340px] overflow-y-auto space-y-1">
              {upcomingQueue.length === 0 ? (
                <p className="text-center text-xs text-neutral-400 py-10">Navbat bo‘sh</p>
              ) : (
                upcomingQueue.map(({ item, idx }) => {
                  const isActive = idx === currentIndex;
                  return (
                    <button
                      key={`${item.id}-${idx}`}
                      type="button"
                      onClick={() => jumpToQueueIndex(idx)}
                      className={`w-full flex items-center gap-3 p-2 rounded-2xl text-left transition-colors cursor-pointer ${
                        isActive ? 'bg-[#FF9F0A]/15 border border-[#FF9F0A]/30' : 'hover:bg-white/[0.06]'
                      }`}
                    >
                      <TrackArtwork
                        src={item.artwork}
                        alt={item.title}
                        className="w-10 h-10 rounded-xl shrink-0"
                        iconSize={14}
                      />
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-xs font-semibold truncate ${
                            isActive ? 'text-[#FF9F0A]' : 'text-white'
                          }`}
                        >
                          {item.title}
                        </p>
                        <p className="text-[11px] text-neutral-400 truncate">{item.artist}</p>
                      </div>
                      <span className="text-[11px] font-mono text-neutral-400 shrink-0">
                        {formatTime(item.duration)}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          )}

          {activeSubPanel === 'info' && (
            <div className="rounded-3xl liquid-glass p-5 space-y-4">
              <div className="flex items-center gap-2 text-[#FF9F0A] text-xs font-semibold">
                <Sparkles size={15} />
                <span>Trek va audio tafsilotlari</span>
              </div>
              <dl className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-2xl bg-white/[0.04] p-3 border border-white/[0.06]">
                  <dt className="text-neutral-400">Manba</dt>
                  <dd className="font-semibold text-white mt-0.5">{getSourceLabel(currentTrack.source)}</dd>
                </div>
                <div className="rounded-2xl bg-white/[0.04] p-3 border border-white/[0.06]">
                  <dt className="text-neutral-400">Ijro dvigateli</dt>
                  <dd className="font-semibold text-white mt-0.5">
                    {activeEngine === 'html5' ? 'HTML5 Audio + EQ' : 'YouTube HD'}
                  </dd>
                </div>
                <div className="rounded-2xl bg-white/[0.04] p-3 border border-white/[0.06]">
                  <dt className="text-neutral-400">Albom / Bo‘lim</dt>
                  <dd className="font-semibold text-white mt-0.5 truncate">
                    {currentTrack.album || 'Sado Musiqa'}
                  </dd>
                </div>
                <div className="rounded-2xl bg-white/[0.04] p-3 border border-white/[0.06]">
                  <dt className="text-neutral-400">Ekvalayzer</dt>
                  <dd className="font-semibold text-[#FF9F0A] mt-0.5">
                    {eqSettings.enabled ? getPresetLabel(eqSettings.preset) : 'O‘chirilgan'}
                  </dd>
                </div>
              </dl>
              <button
                type="button"
                onClick={handleOpenEqualizer}
                className="w-full py-2.5 rounded-2xl bg-[#FF9F0A]/15 hover:bg-[#FF9F0A]/25 border border-[#FF9F0A]/30 text-xs font-semibold text-[#FF9F0A] transition-colors cursor-pointer"
              >
                5-polosali Ekvalayzerni sozlash
              </button>
            </div>
          )}
        </div>

        {/* Bottom Controls Block */}
        <div className="space-y-5 pt-2">
          {/* Title + Favorite + Quick Actions */}
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="text-xl sm:text-2xl font-bold font-display text-white truncate">
                {currentTrack.title}
              </h2>
              <p className="text-sm text-neutral-400 truncate mt-0.5">{currentTrack.artist}</p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => toggleLikeTrack(currentTrack)}
                className={`w-10 h-10 rounded-full liquid-glass flex items-center justify-center transition-colors cursor-pointer ${
                  liked ? 'text-[#FF9F0A]' : 'text-neutral-300 hover:text-white'
                }`}
                aria-label="Sevimli"
              >
                <Heart size={18} fill={liked ? 'currentColor' : 'none'} />
              </button>
              <button
                type="button"
                onClick={() => setPlaylistModalTrack(currentTrack)}
                className="w-10 h-10 rounded-full liquid-glass flex items-center justify-center text-neutral-300 hover:text-white transition-colors cursor-pointer"
                aria-label="Pleylistga qo‘shish"
              >
                <ListPlus size={18} />
              </button>
            </div>
          </div>

          {playbackError && (
            <div className="rounded-2xl bg-red-500/15 border border-red-500/30 px-3.5 py-2 text-xs text-red-200">
              {playbackError}
            </div>
          )}

          {/* Seekable Waveform Progress Bar (isolated time subscriber) */}
          <NowPlayingSeekBar fallbackDuration={currentTrack.duration} onSeek={seek} />

          {/* Primary Transport Controls */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={toggleShuffle}
              className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                isShuffle ? 'text-[#FF9F0A] bg-[#FF9F0A]/15' : 'text-neutral-400 hover:text-white'
              }`}
              aria-label="Aralashtirish"
            >
              <Shuffle size={19} />
            </button>

            <button
              type="button"
              onClick={prevTrack}
              className="w-12 h-12 rounded-full flex items-center justify-center text-white hover:bg-white/10 active:scale-90 transition-all cursor-pointer"
              aria-label="Oldingi trek"
            >
              <SkipBack size={26} fill="currentColor" />
            </button>

            <button
              type="button"
              onClick={togglePlay}
              className="w-16 h-16 rounded-full bg-[#FF9F0A] hover:bg-[#FFB340] text-black flex items-center justify-center shadow-[0_10px_30px_rgba(255,159,10,0.45)] active:scale-95 transition-all cursor-pointer"
              aria-label={isPlaying ? 'Pauza' : 'Ijro etish'}
            >
              {isBuffering ? (
                <Loader2 size={26} className="animate-spin" />
              ) : isPlaying ? (
                <Pause size={28} fill="currentColor" />
              ) : (
                <Play size={28} fill="currentColor" className="ml-1" />
              )}
            </button>

            <button
              type="button"
              onClick={nextTrack}
              className="w-12 h-12 rounded-full flex items-center justify-center text-white hover:bg-white/10 active:scale-90 transition-all cursor-pointer"
              aria-label="Keyingi trek"
            >
              <SkipForward size={26} fill="currentColor" />
            </button>

            <button
              type="button"
              onClick={cycleRepeatMode}
              className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                repeatMode !== 'off'
                  ? 'text-[#FF9F0A] bg-[#FF9F0A]/15'
                  : 'text-neutral-400 hover:text-white'
              }`}
              aria-label="Takrorlash"
            >
              {repeatMode === 'one' ? <Repeat1 size={19} /> : <Repeat size={19} />}
            </button>
          </div>

          {/* Bottom Utility Bar: Volume, Speed, Download, Queue */}
          <div className="rounded-2xl liquid-glass px-3.5 py-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <button
                type="button"
                onClick={toggleMute}
                className="text-neutral-300 hover:text-white cursor-pointer shrink-0"
                aria-label="Ovoz"
              >
                {isMuted || volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={isMuted ? 0 : volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="sado-range flex-1"
                aria-label="Ovoz balandligi"
              />
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleCycleRate}
                className="px-2.5 py-1 rounded-full bg-white/[0.08] hover:bg-white/[0.15] text-[11px] font-mono font-semibold text-white cursor-pointer"
                title="Ijro tezligi"
              >
                {playbackRate}x
              </button>

              <button
                type="button"
                onClick={() => downloadTrack(currentTrack)}
                disabled={isDownloading}
                className="w-8 h-8 rounded-full bg-white/[0.08] hover:bg-white/[0.15] flex items-center justify-center text-neutral-200 cursor-pointer disabled:opacity-50"
                title="Yuklab olish (MP3)"
                aria-label="Yuklab olish"
              >
                {isDownloading ? (
                  <Loader2 size={14} className="animate-spin text-[#FF9F0A]" />
                ) : (
                  <Download size={14} />
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveSubPanel((p) => (p === 'queue' ? 'cover' : 'queue'))}
                className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                  activeSubPanel === 'queue'
                    ? 'bg-[#FF9F0A] text-black'
                    : 'bg-white/[0.08] text-neutral-200 hover:bg-white/[0.15]'
                }`}
                title="Navbat"
                aria-label="Navbat"
              >
                <ListMusic size={14} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

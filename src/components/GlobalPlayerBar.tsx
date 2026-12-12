import React from 'react';
import {
  Heart,
  ListMusic,
  Loader2,
  Maximize2,
  Moon,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { usePlayerState, usePlayerTime } from '../context/UnifiedPlayerContext';
import { formatTime } from '../utils/format';
import { TrackArtwork } from './TrackArtwork';

const MobileMiniProgressBar: React.FC<{ fallbackDuration: number }> = React.memo(
  ({ fallbackDuration }) => {
    const { currentTime, duration } = usePlayerTime();
    const effectiveDuration = duration || fallbackDuration || 0;
    const progressPct =
      effectiveDuration > 0 ? Math.min(100, (currentTime / effectiveDuration) * 100) : 0;

    return (
      <div className="absolute inset-x-5 bottom-0 h-[2.5px] bg-white/10 rounded-full overflow-hidden pointer-events-none">
        <div
          className="h-full bg-gradient-to-r from-[#FF9F0A] to-[#FFB340] transition-[width] duration-200"
          style={{ width: `${progressPct}%` }}
        />
      </div>
    );
  }
);
MobileMiniProgressBar.displayName = 'MobileMiniProgressBar';

const DesktopProgressScrubber: React.FC<{
  fallbackDuration: number;
  onSeek: (time: number) => void;
}> = React.memo(({ fallbackDuration, onSeek }) => {
  const { currentTime, duration, buffered } = usePlayerTime();
  const effectiveDuration = duration || fallbackDuration || 0;
  const progressPct =
    effectiveDuration > 0 ? Math.min(100, (currentTime / effectiveDuration) * 100) : 0;
  const bufferedPct =
    effectiveDuration > 0 ? Math.min(100, (buffered / effectiveDuration) * 100) : 0;

  return (
    <div className="w-full flex items-center gap-2.5">
      <span className="text-[11px] font-mono tabular-nums text-neutral-400 w-9 text-right">
        {formatTime(currentTime)}
      </span>
      <div className="relative flex-1 h-4 flex items-center group">
        <div className="w-full h-1 rounded-full bg-white/15 overflow-hidden relative">
          {bufferedPct > progressPct && (
            <div
              className="absolute inset-y-0 left-0 bg-white/25 rounded-full"
              style={{ width: `${bufferedPct}%` }}
            />
          )}
          <div
            className="relative h-full bg-[#FF9F0A] rounded-full"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <input
          type="range"
          min={0}
          max={Math.max(effectiveDuration, 1)}
          step={0.5}
          value={Math.min(currentTime, Math.max(effectiveDuration, 1))}
          onChange={(e) => onSeek(Number(e.target.value))}
          className="sado-range absolute inset-0 w-full opacity-0 group-hover:opacity-100 focus:opacity-100"
          aria-label="Trek vaqtini surish"
        />
      </div>
      <span className="text-[11px] font-mono tabular-nums text-neutral-400 w-9">
        {formatTime(effectiveDuration)}
      </span>
    </div>
  );
});
DesktopProgressScrubber.displayName = 'DesktopProgressScrubber';

export const GlobalPlayerBar: React.FC = () => {
  const {
    currentTrack,
    videoPlayerMode,
    isPlaying,
    isBuffering,
    volume,
    isMuted,
    isShuffle,
    repeatMode,
    sleepTimerMode,
    sleepTimerRemainingSec,
    eqSettings,
    isEqOpen,
    setIsEqOpen,
    togglePlay,
    nextTrack,
    prevTrack,
    seek,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeatMode,
    isTrackLiked,
    toggleLikeTrack,
    setIsNowPlayingOpen,
    isQueueOpen,
    setIsQueueOpen,
  } = usePlayerState();

  // Mutually exclusive: hide Music Mini-Player whenever YouTube Video or PiP is active!
  if (!currentTrack || videoPlayerMode !== 'none') return null;

  const liked = isTrackLiked(currentTrack.id);
  const isLongTitle = currentTrack.title.length > 26;
  const hasSleepTimer = sleepTimerMode !== 'off';

  return (
    <>
      {/* ================================================================
          MOBILE & TABLET: Floating Pill-Shaped Liquid Glass Mini-Player
          Positioned directly above the floating Liquid Glass bottom dock
         ================================================================ */}
      <div className="lg:hidden fixed left-3 right-3 sm:left-6 sm:right-6 mini-player-offset z-40 animate-spring-in">
        <div
          role="button"
          tabIndex={0}
          onClick={() => setIsNowPlayingOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setIsNowPlayingOpen(true);
            }
          }}
          className="relative overflow-hidden rounded-full liquid-glass-pill px-2.5 py-2 flex items-center gap-3 cursor-pointer active:scale-[0.985] transition-transform"
        >
          {/* Rounded Square Album Cover Left */}
          <div className="relative shrink-0">
            <TrackArtwork
              src={currentTrack.artwork}
              alt={currentTrack.title}
              className="w-10 h-10 rounded-xl shadow-md shadow-black/50"
              iconSize={16}
            />
            {isPlaying && (
              <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#FF9F0A] border-2 border-[#1C1C20]" />
            )}
          </div>

          {/* Track Title with Smooth Horizontal Fade / Marquee Overflow Middle */}
          <div className="min-w-0 flex-1 overflow-hidden">
            <div className="title-fade-mask overflow-hidden whitespace-nowrap">
              <span
                className={`text-[13px] font-semibold text-white tracking-tight ${
                  isLongTitle && isPlaying ? 'animate-sado-marquee' : ''
                }`}
              >
                {currentTrack.title}
              </span>
            </div>
            <p className="text-[11px] text-neutral-400 truncate">{currentTrack.artist}</p>
          </div>

          {/* Prev, Play/Pause, Next Buttons Right */}
          <div
            className="flex items-center gap-0.5 shrink-0 pr-0.5"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={prevTrack}
              className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-300 hover:text-white active:scale-90 transition-all cursor-pointer"
              aria-label="Oldingi trek"
            >
              <SkipBack size={16} fill="currentColor" />
            </button>

            <button
              type="button"
              onClick={togglePlay}
              className="w-9 h-9 rounded-full bg-[#FF9F0A] text-black flex items-center justify-center shadow-md shadow-[#FF9F0A]/35 active:scale-90 transition-transform cursor-pointer"
              aria-label={isPlaying ? 'Pauza' : 'Ijro etish'}
            >
              {isBuffering ? (
                <Loader2 size={16} className="animate-spin" />
              ) : isPlaying ? (
                <Pause size={16} fill="currentColor" />
              ) : (
                <Play size={16} fill="currentColor" className="ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={nextTrack}
              className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-300 hover:text-white active:scale-90 transition-all cursor-pointer"
              aria-label="Keyingi trek"
            >
              <SkipForward size={16} fill="currentColor" />
            </button>
          </div>

          {/* Thin Progress Bar Along Bottom Edge (isolated time subscriber) */}
          <MobileMiniProgressBar fallbackDuration={currentTrack.duration} />
        </div>
      </div>

      {/* ================================================================
          DESKTOP (>= 1024px): Floating Liquid Glass Bottom Player Bar
          Anchored cleanly beside the translucent glass left sidebar
         ================================================================ */}
      <div className="hidden lg:block fixed left-[272px] right-4 bottom-4 z-40 animate-spring-in">
        <div className="relative overflow-hidden rounded-2xl liquid-glass-pill px-4 h-[76px] grid grid-cols-[minmax(220px,1fr)_minmax(340px,1.4fr)_minmax(220px,1fr)] items-center gap-4">
          {/* Left: Track Artwork & Title */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => setIsNowPlayingOpen(true)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setIsNowPlayingOpen(true);
              }
            }}
            className="flex items-center gap-3 min-w-0 cursor-pointer group"
          >
            <TrackArtwork
              src={currentTrack.artwork}
              alt={currentTrack.title}
              className="w-12 h-12 rounded-xl shrink-0 shadow-lg shadow-black/50 group-hover:scale-[1.03] transition-transform"
              iconSize={18}
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white truncate group-hover:text-[#FF9F0A] transition-colors">
                {currentTrack.title}
              </p>
              <p className="text-xs text-neutral-400 truncate">{currentTrack.artist}</p>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleLikeTrack(currentTrack);
              }}
              className={`p-2 rounded-full transition-colors cursor-pointer shrink-0 ${
                liked ? 'text-[#FF9F0A]' : 'text-neutral-400 hover:text-white'
              }`}
              title={liked ? 'Sevimlilardan olib tashlash' : 'Sevimlilarga qo‘shish'}
              aria-label="Sevimli"
            >
              <Heart size={16} fill={liked ? 'currentColor' : 'none'} />
            </button>
          </div>

          {/* Center: Transport Controls + Glowing Progress Scrubber */}
          <div className="flex flex-col items-center gap-1.5 min-w-0">
            <div className="flex items-center gap-3.5">
              <button
                type="button"
                onClick={toggleShuffle}
                className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                  isShuffle ? 'text-[#FF9F0A]' : 'text-neutral-400 hover:text-white'
                }`}
                title="Aralashtirish"
              >
                <Shuffle size={15} />
              </button>

              <button
                type="button"
                onClick={prevTrack}
                className="p-1.5 text-neutral-200 hover:text-white active:scale-90 transition-all cursor-pointer"
                title="Oldingi trek"
              >
                <SkipBack size={18} fill="currentColor" />
              </button>

              <button
                type="button"
                onClick={togglePlay}
                className="w-9 h-9 rounded-full bg-[#FF9F0A] hover:bg-[#FFB340] text-black flex items-center justify-center shadow-md shadow-[#FF9F0A]/30 active:scale-95 transition-all cursor-pointer"
                title={isPlaying ? 'Pauza' : 'Ijro etish'}
              >
                {isBuffering ? (
                  <Loader2 size={17} className="animate-spin" />
                ) : isPlaying ? (
                  <Pause size={17} fill="currentColor" />
                ) : (
                  <Play size={17} fill="currentColor" className="ml-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={nextTrack}
                className="p-1.5 text-neutral-200 hover:text-white active:scale-90 transition-all cursor-pointer"
                title="Keyingi trek"
              >
                <SkipForward size={18} fill="currentColor" />
              </button>

              <button
                type="button"
                onClick={cycleRepeatMode}
                className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                  repeatMode !== 'off' ? 'text-[#FF9F0A]' : 'text-neutral-400 hover:text-white'
                }`}
                title="Takrorlash"
              >
                {repeatMode === 'one' ? <Repeat1 size={15} /> : <Repeat size={15} />}
              </button>
            </div>

            <DesktopProgressScrubber fallbackDuration={currentTrack.duration} onSeek={seek} />
          </div>

          {/* Right: Sleep Timer Indicator, EQ Shortcut, Queue, Volume, Expand */}
          <div className="flex items-center justify-end gap-2">
            {hasSleepTimer && (
              <button
                type="button"
                onClick={() => setIsNowPlayingOpen(true)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-[#FF9F0A]/20 text-[#FF9F0A] text-[11px] font-mono font-semibold cursor-pointer"
                title="Uyqu taymeri faol"
              >
                <Moon size={12} />
                {sleepTimerMode === 'end_of_track' ? 'Oxiri' : formatTime(sleepTimerRemainingSec)}
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsEqOpen(!isEqOpen)}
              className={`p-2 rounded-full transition-colors cursor-pointer ${
                isEqOpen || (eqSettings.enabled && (eqSettings.preset !== 'flat' || (eqSettings.reverb ?? 0) > 0))
                  ? 'text-[#FF9F0A] bg-[#FF9F0A]/15'
                  : 'text-neutral-400 hover:text-white hover:bg-white/10'
              }`}
              title="Ekvalayzer"
              aria-label="Ekvalayzer"
            >
              <Sliders size={16} />
            </button>

            <button
              type="button"
              onClick={() => setIsQueueOpen(!isQueueOpen)}
              className={`p-2 rounded-full transition-colors cursor-pointer ${
                isQueueOpen
                  ? 'text-[#FF9F0A] bg-[#FF9F0A]/15'
                  : 'text-neutral-400 hover:text-white hover:bg-white/10'
              }`}
              title="Ijro navbati"
              aria-label="Ijro navbati"
            >
              <ListMusic size={16} />
            </button>

            <div className="flex items-center gap-1.5 w-24">
              <button
                type="button"
                onClick={toggleMute}
                className="p-1.5 text-neutral-400 hover:text-white transition-colors cursor-pointer"
                aria-label={isMuted ? 'Ovozni yoqish' : 'Ovozni o‘chirish'}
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
                className="sado-range w-full"
                aria-label="Ovoz balandligi"
              />
            </div>

            <button
              type="button"
              onClick={() => setIsNowPlayingOpen(true)}
              className="p-2 rounded-full text-neutral-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              title="To‘liq oyna"
              aria-label="To‘liq oyna"
            >
              <Maximize2 size={15} />
            </button>
          </div>
        </div>
      </div>
    </>
  );
};

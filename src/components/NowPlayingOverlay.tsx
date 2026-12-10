import React, { useState } from 'react';
import {
  ChevronDown,
  Download,
  Heart,
  ListMusic,
  ListPlus,
  Loader2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useUnifiedPlayer } from '../context/UnifiedPlayerContext';
import { formatTime, getCatalogLabel } from '../utils/format';
import { TrackArtwork } from './TrackArtwork';

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2];

export const NowPlayingOverlay: React.FC = () => {
  const {
    isNowPlayingOpen,
    setIsNowPlayingOpen,
    currentTrack,
    activeEngine,
    queue,
    currentIndex,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    volume,
    isMuted,
    playbackRate,
    isShuffle,
    repeatMode,
    playbackError,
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
    showYouTubeVideo,
    setShowYouTubeVideo,
    jumpToQueueIndex,
    removeFromQueue,
    registerFullVideoSlot,
  } = useUnifiedPlayer();

  const [activePanel, setActivePanel] = useState<'player' | 'queue'>('player');

  if (!isNowPlayingOpen || !currentTrack) return null;

  const safeDuration = duration > 0 ? duration : currentTrack.duration || 0;
  const progressPercent =
    safeDuration > 0 ? Math.min(100, (currentTime / safeDuration) * 100) : 0;
  const liked = isTrackLiked(currentTrack.id);
  const isDownloading = Boolean(downloadingIds[currentTrack.id]);
  const supportsVideo = Boolean(currentTrack.youtubeId);
  const isVideoDocked = activeEngine === 'youtube' && supportsVideo && showYouTubeVideo;

  return (
    <div
      className="fixed inset-0 z-[60] h-dvh bg-[#0B0B0B] text-white flex flex-col overflow-hidden pb-safe"
      role="dialog"
      aria-modal="true"
      aria-label="Hozir ijro etilmoqda"
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-30"
        style={{
          background:
            'radial-gradient(circle at 50% 15%, rgba(29,185,84,0.28), transparent 60%)',
        }}
      />

      {/* Top Header */}
      <header className="relative z-10 flex items-center justify-between px-3 sm:px-6 h-13 sm:h-15 shrink-0">
        <button
          type="button"
          onClick={() => setIsNowPlayingOpen(false)}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-neutral-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          title="Kichik pleyerga tushirish"
          aria-label="Kichik pleyerga tushirish"
        >
          <ChevronDown size={24} />
        </button>

        <div className="text-center min-w-0 px-2">
          <p className="text-[11px] font-medium text-neutral-400">Hozir ijro etilmoqda</p>
          <p className="text-xs font-semibold text-white truncate">
            {getCatalogLabel(currentTrack)} · {currentTrack.album || 'Sado'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActivePanel(activePanel === 'player' ? 'queue' : 'player')}
          className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
            activePanel === 'queue'
              ? 'text-[#1DB954] bg-[#1DB954]/15'
              : 'text-neutral-300 hover:text-white hover:bg-white/10'
          }`}
          title="Ijro navbati"
          aria-label="Ijro navbati"
        >
          <ListMusic size={20} />
        </button>
      </header>

      {/* Main Content */}
      <div className="relative z-10 flex-1 overflow-y-auto px-4 sm:px-8 pb-6">
        <div className="max-w-xl mx-auto min-h-full flex flex-col justify-between gap-4 sm:gap-5">
          {activePanel === 'player' ? (
            <>
              {/* Proportional Visual Frame (Docked YouTube Video Slot OR Responsive Square Artwork) */}
              <div className="flex items-center justify-center pt-1">
                {isVideoDocked ? (
                  <div
                    ref={registerFullVideoSlot}
                    className="w-full max-w-[min(92vw,580px)] aspect-video rounded-2xl bg-black border border-white/10"
                  />
                ) : (
                  <TrackArtwork
                    src={currentTrack.artwork}
                    alt={currentTrack.title}
                    source={currentTrack.source}
                    className="w-[min(70vw,36dvh,320px)] aspect-square rounded-2xl shadow-2xl shadow-black/80 border border-white/8"
                    iconSize={64}
                  />
                )}
              </div>

              {/* Track Title & Controls */}
              <div className="space-y-3.5 sm:space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h2
                      className="font-bold font-display text-white truncate leading-tight"
                      style={{ fontSize: 'clamp(1.15rem, 2.5vw + 0.45rem, 1.75rem)' }}
                    >
                      {currentTrack.title}
                    </h2>
                    <p className="text-xs sm:text-sm text-neutral-400 truncate mt-1">
                      {currentTrack.artist} · {getCatalogLabel(currentTrack)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleLikeTrack(currentTrack)}
                    className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-colors cursor-pointer shrink-0 ${
                      liked
                        ? 'text-[#1DB954] bg-[#1DB954]/10'
                        : 'text-neutral-300 hover:text-white hover:bg-white/10'
                    }`}
                    aria-label={liked ? 'Sevimlilardan olish' : 'Sevimlilarga qo‘shish'}
                  >
                    <Heart size={22} fill={liked ? 'currentColor' : 'none'} />
                  </button>
                </div>

                {playbackError && (
                  <div className="rounded-xl bg-red-500/12 border border-red-500/25 px-3.5 py-2.5 text-xs text-red-200">
                    {playbackError}
                  </div>
                )}

                {/* Seek Bar */}
                <div className="space-y-1.5">
                  <input
                    type="range"
                    min={0}
                    max={safeDuration || 100}
                    step={0.5}
                    value={Math.min(currentTime, safeDuration || 100)}
                    disabled={safeDuration === 0}
                    onChange={(e) => seek(Number(e.target.value))}
                    aria-label="Ijro vaqti"
                    className="sado-range w-full h-1.5 rounded-full disabled:opacity-40"
                    style={{
                      background: `linear-gradient(to right, #1DB954 0%, #1DB954 ${progressPercent}%, rgba(255,255,255,0.18) ${progressPercent}%, rgba(255,255,255,0.18) 100%)`,
                    }}
                  />
                  <div className="flex items-center justify-between text-xs font-mono tabular-nums text-neutral-400">
                    <span>{formatTime(currentTime)}</span>
                    <span>{safeDuration > 0 ? formatTime(safeDuration) : 'Jonli efir'}</span>
                  </div>
                </div>

                {/* Main Transport Controls */}
                <div className="flex items-center justify-between py-0.5">
                  <button
                    type="button"
                    onClick={toggleShuffle}
                    className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                      isShuffle ? 'text-[#1DB954]' : 'text-neutral-400 hover:text-white'
                    }`}
                    aria-label="Aralashtirish"
                  >
                    <Shuffle size={20} />
                  </button>

                  <button
                    type="button"
                    onClick={prevTrack}
                    className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl text-white hover:bg-white/10 transition-colors cursor-pointer"
                    aria-label="Oldingi trek"
                  >
                    <SkipBack size={25} fill="currentColor" />
                  </button>

                  <button
                    type="button"
                    onClick={togglePlay}
                    className="w-15 h-15 sm:w-16 sm:h-16 rounded-full bg-[#1DB954] text-black hover:bg-[#1ED760] active:scale-95 transition-transform flex items-center justify-center shadow-lg shadow-[#1DB954]/25 cursor-pointer"
                    aria-label={isPlaying ? 'To‘xtatish' : 'Ijro etish'}
                  >
                    {isBuffering ? (
                      <Loader2 size={26} className="animate-spin text-black" />
                    ) : isPlaying ? (
                      <Pause size={26} fill="currentColor" />
                    ) : (
                      <Play size={26} fill="currentColor" className="ml-1" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={nextTrack}
                    className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl text-white hover:bg-white/10 transition-colors cursor-pointer"
                    aria-label="Keyingi trek"
                  >
                    <SkipForward size={25} fill="currentColor" />
                  </button>

                  <button
                    type="button"
                    onClick={cycleRepeatMode}
                    className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                      repeatMode !== 'off' ? 'text-[#1DB954]' : 'text-neutral-400 hover:text-white'
                    }`}
                    aria-label="Takrorlash rejimi"
                  >
                    {repeatMode === 'one' ? <Repeat1 size={20} /> : <Repeat size={20} />}
                  </button>
                </div>

                {/* Secondary Action Strip */}
                <div className="pt-3 border-t border-white/8 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {supportsVideo && (
                        <button
                          type="button"
                          onClick={() => setShowYouTubeVideo(!showYouTubeVideo)}
                          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap min-h-[40px] ${
                            showYouTubeVideo
                              ? 'bg-[#1DB954] text-black'
                              : 'bg-white/10 text-neutral-100 hover:bg-white/15'
                          }`}
                        >
                          {showYouTubeVideo ? <Video size={15} /> : <VideoOff size={15} />}
                          {showYouTubeVideo ? 'Video yoqilgan' : 'Videoni ochish'}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setPlaylistModalTrack(currentTrack)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/8 text-neutral-200 hover:bg-white/15 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap min-h-[40px]"
                      >
                        <ListPlus size={15} />
                        Pleylistga
                      </button>

                      <button
                        type="button"
                        onClick={() => downloadTrack(currentTrack)}
                        disabled={isDownloading}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/8 text-neutral-200 hover:bg-white/15 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap min-h-[40px] disabled:opacity-50"
                      >
                        {isDownloading ? (
                          <Loader2 size={15} className="animate-spin text-[#1DB954]" />
                        ) : (
                          <Download size={15} />
                        )}
                        MP3 yuklash
                      </button>
                    </div>

                    <div className="flex items-center gap-0.5 bg-white/6 p-1 rounded-xl overflow-x-auto max-w-full">
                      {SPEED_OPTIONS.map((rate) => (
                        <button
                          type="button"
                          key={rate}
                          onClick={() => setPlaybackRate(rate)}
                          className={`px-2 py-1 rounded-lg text-[11px] font-mono tabular-nums transition-colors cursor-pointer shrink-0 ${
                            playbackRate === rate
                              ? 'bg-white text-black font-semibold'
                              : 'text-neutral-400 hover:text-white'
                          }`}
                        >
                          {rate}x
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Volume Row */}
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={toggleMute}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-neutral-400 hover:text-white transition-colors cursor-pointer"
                      aria-label="Ovoz"
                    >
                      {isMuted || volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={isMuted ? 0 : volume}
                      onChange={(e) => setVolume(Number(e.target.value))}
                      aria-label="Ovoz balandligi"
                      className="sado-range flex-1 h-1 rounded-full"
                      style={{
                        background: `linear-gradient(to right, #ffffff 0%, #ffffff ${
                          (isMuted ? 0 : volume) * 100
                        }%, rgba(255,255,255,0.2) ${
                          (isMuted ? 0 : volume) * 100
                        }%, rgba(255,255,255,0.2) 100%)`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-4 pt-2">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold font-display">Ijro navbati ({queue.length})</h3>
                <button
                  type="button"
                  onClick={() => setActivePanel('player')}
                  className="text-xs font-semibold text-[#1DB954] hover:underline cursor-pointer"
                >
                  Pleyerga qaytish
                </button>
              </div>

              <div className="space-y-1.5">
                {queue.map((track, idx) => {
                  const active = idx === currentIndex;
                  return (
                    <div
                      key={`${track.id}-${idx}`}
                      className={`flex items-center gap-3 p-2.5 rounded-xl transition-colors ${
                        active
                          ? 'bg-[#1DB954]/15 border border-[#1DB954]/30'
                          : 'bg-[#181818] hover:bg-[#222222]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => jumpToQueueIndex(idx)}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <TrackArtwork
                          src={track.artwork}
                          alt={track.title}
                          source={track.source}
                          className="w-11 h-11 rounded-lg"
                          iconSize={18}
                        />
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-sm font-semibold truncate ${
                              active ? 'text-[#1DB954]' : 'text-white'
                            }`}
                          >
                            {track.title}
                          </p>
                          <p className="text-xs text-neutral-400 truncate mt-0.5">
                            {track.artist} · {getCatalogLabel(track)}
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFromQueue(idx)}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-neutral-400 hover:text-red-400 hover:bg-white/5 transition-colors cursor-pointer"
                        aria-label="Navbatdan olib tashlash"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

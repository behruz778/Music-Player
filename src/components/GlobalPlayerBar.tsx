import React, { useEffect, useState } from 'react';
import {
  ChevronUp,
  Download,
  Heart,
  ListMusic,
  ListPlus,
  Loader2,
  Maximize2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Video,
  VideoOff,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useUnifiedPlayer } from '../context/UnifiedPlayerContext';
import { formatTime, getCatalogLabel } from '../utils/format';
import { TrackArtwork } from './TrackArtwork';

const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5, 2];

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = () => setIsDesktop(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return isDesktop;
}

export const GlobalPlayerBar: React.FC = () => {
  const {
    currentTrack,
    activeEngine,
    queue,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    volume,
    isMuted,
    playbackRate,
    isShuffle,
    repeatMode,
    togglePlay,
    stopPlayback,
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
    isQueueOpen,
    setIsQueueOpen,
    isNowPlayingOpen,
    setIsNowPlayingOpen,
    showYouTubeVideo,
    setShowYouTubeVideo,
    registerMiniVideoSlot,
  } = useUnifiedPlayer();

  const isDesktop = useIsDesktop();
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);

  const safeDuration = duration > 0 ? duration : currentTrack?.duration || 0;
  const progressPercent =
    safeDuration > 0 ? Math.min(100, (currentTime / safeDuration) * 100) : 0;
  const liked = currentTrack ? isTrackLiked(currentTrack.id) : false;
  const isDownloading = currentTrack ? Boolean(downloadingIds[currentTrack.id]) : false;
  const supportsVideo = Boolean(currentTrack?.youtubeId);
  const showDockedMiniVideo =
    activeEngine === 'youtube' && supportsVideo && showYouTubeVideo && !isNowPlayingOpen;

  const VolumeIcon = isMuted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;

  return (
    <>
      {/* Mobile & Tablet YouTube-Style Compact Bottom Mini-Player (zero screen obstruction!) */}
      {!isDesktop && currentTrack && (
        <div
          className="fixed left-0 right-0 z-30 px-2 pb-1.5"
          style={{
            bottom: 'calc(var(--bottom-nav-h) + env(safe-area-inset-bottom, 0px))',
          }}
        >
          <div
            className="relative rounded-xl bg-[#181818]/96 backdrop-blur-2xl border border-white/10 shadow-2xl shadow-black/80 overflow-hidden"
            style={{ height: 'var(--mini-player-h)' }}
          >
            {/* Slim YouTube-style top progress line */}
            <div className="h-[2px] w-full bg-white/10">
              <div
                className="h-full bg-[#1DB954] transition-[width] duration-200"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            <div className="flex items-center justify-between gap-2 px-2 h-[calc(100%-2px)]">
              {/* Left: Either compact docked 16:9 live YouTube mini-video OR square artwork */}
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                {showDockedMiniVideo ? (
                  <div
                    ref={registerMiniVideoSlot}
                    className="h-[46px] w-[82px] shrink-0 rounded-lg bg-black overflow-hidden border border-white/10"
                    aria-label="Kichik video pleyer"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsNowPlayingOpen(true)}
                    className="shrink-0 cursor-pointer"
                    aria-label="To‘liq pleyerni ochish"
                  >
                    <TrackArtwork
                      src={currentTrack.artwork}
                      alt={currentTrack.title}
                      source={currentTrack.source}
                      className="w-11 h-11 rounded-lg"
                      iconSize={18}
                    />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setIsNowPlayingOpen(true)}
                  className="min-w-0 flex-1 text-left cursor-pointer py-1"
                  aria-label="Hozir ijro etilayotgan oynani ochish"
                >
                  <p className="text-[13px] font-semibold text-white truncate leading-tight">
                    {currentTrack.title}
                  </p>
                  <p className="text-[11px] text-neutral-400 truncate mt-0.5 leading-tight">
                    {currentTrack.artist} · {getCatalogLabel(currentTrack)}
                  </p>
                </button>
              </div>

              {/* Right: YouTube-style compact controls (Play/Pause + Next on sm + Close) */}
              <div className="flex items-center shrink-0">
                <button
                  type="button"
                  onClick={togglePlay}
                  className="min-h-[42px] min-w-[40px] flex items-center justify-center rounded-full text-white hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
                  aria-label={isPlaying ? 'To‘xtatish' : 'Ijro etish'}
                >
                  {isBuffering ? (
                    <Loader2 size={19} className="animate-spin text-[#1DB954]" />
                  ) : isPlaying ? (
                    <Pause size={19} fill="currentColor" />
                  ) : (
                    <Play size={19} fill="currentColor" className="ml-0.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={nextTrack}
                  className="hidden sm:flex min-h-[42px] min-w-[38px] items-center justify-center rounded-full text-neutral-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  aria-label="Keyingi trek"
                >
                  <SkipForward size={17} fill="currentColor" />
                </button>

                <button
                  type="button"
                  onClick={stopPlayback}
                  className="min-h-[42px] min-w-[38px] flex items-center justify-center rounded-full text-neutral-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  title="Pleyerni yopish"
                  aria-label="Pleyerni yopish"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Desktop Persistent Global Player Bar */}
      {isDesktop && (
        <footer
          className="fixed bottom-0 left-0 right-0 z-40 bg-[#121212]/96 backdrop-blur-2xl border-t border-white/8 px-5 flex items-center justify-between gap-5"
          style={{ height: 'var(--desktop-player-h)' }}
        >
          {/* Left: Docked Mini Video / Artwork + Track Info + Quick Actions */}
          <div className="flex items-center gap-3 w-[32%] min-w-[260px]">
            {currentTrack ? (
              <>
                {showDockedMiniVideo ? (
                  <div
                    ref={registerMiniVideoSlot}
                    className="h-[54px] w-[96px] shrink-0 rounded-lg bg-black overflow-hidden border border-white/12"
                    aria-label="Kichik video pleyer"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsNowPlayingOpen(true)}
                    className="group relative rounded-lg overflow-hidden shrink-0 cursor-pointer"
                    title="To‘liq oynani ochish"
                  >
                    <TrackArtwork
                      src={currentTrack.artwork}
                      alt={currentTrack.title}
                      source={currentTrack.source}
                      className="w-13 h-13 rounded-lg"
                      iconSize={22}
                    />
                    <span className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                      <ChevronUp size={18} />
                    </span>
                  </button>
                )}

                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => setIsNowPlayingOpen(true)}
                    className="block text-left text-sm font-semibold text-white hover:underline truncate max-w-full cursor-pointer"
                  >
                    {currentTrack.title}
                  </button>
                  <div className="flex items-center gap-1.5 text-xs text-neutral-400 truncate mt-0.5">
                    <span className="truncate">{currentTrack.artist}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-neutral-300 shrink-0">
                      {getCatalogLabel(currentTrack)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleLikeTrack(currentTrack)}
                    className={`p-2 rounded-lg transition-colors cursor-pointer ${
                      liked
                        ? 'text-[#1DB954] hover:bg-white/5'
                        : 'text-neutral-400 hover:text-white hover:bg-white/5'
                    }`}
                    title={liked ? 'Sevimlilardan olish' : 'Sevimlilarga qo‘shish'}
                    aria-label={liked ? 'Sevimlilardan olish' : 'Sevimlilarga qo‘shish'}
                  >
                    <Heart size={16} fill={liked ? 'currentColor' : 'none'} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlaylistModalTrack(currentTrack)}
                    className="p-2 rounded-lg text-neutral-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
                    title="Pleylistga qo‘shish"
                    aria-label="Pleylistga qo‘shish"
                  >
                    <ListPlus size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadTrack(currentTrack)}
                    disabled={isDownloading}
                    className="p-2 rounded-lg text-neutral-400 hover:text-[#1DB954] hover:bg-white/5 transition-colors cursor-pointer disabled:opacity-50"
                    title="To‘liq MP3 formatda yuklab olish"
                    aria-label="To‘liq MP3 formatda yuklab olish"
                  >
                    {isDownloading ? (
                      <Loader2 size={16} className="animate-spin text-[#1DB954]" />
                    ) : (
                      <Download size={16} />
                    )}
                  </button>
                </div>
              </>
            ) : (
              <div className="flex items-center gap-3 text-neutral-500">
                <div className="w-12 h-12 rounded-lg bg-[#1A1A1A] border border-white/6 flex items-center justify-center">
                  <ListMusic size={20} className="text-neutral-500" />
                </div>
                <div>
                  <p className="text-sm font-medium text-neutral-300">Trek tanlanmagan</p>
                  <p className="text-xs text-neutral-500">YouTube · Spotify baza · Audius · MP3</p>
                </div>
              </div>
            )}
          </div>

          {/* Center: Transport Controls + Precision Seek Bar */}
          <div className="flex flex-col items-center justify-center w-[38%] max-w-[540px]">
            <div className="flex items-center gap-3.5 mb-1.5">
              <button
                type="button"
                onClick={toggleShuffle}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  isShuffle ? 'text-[#1DB954]' : 'text-neutral-400 hover:text-white'
                }`}
                title={isShuffle ? 'Aralashtirish yoqilgan' : 'Aralashtirish'}
                aria-label="Aralashtirish"
              >
                <Shuffle size={16} />
              </button>

              <button
                type="button"
                onClick={prevTrack}
                disabled={!currentTrack}
                className="p-1.5 rounded-lg text-neutral-300 hover:text-white transition-colors disabled:opacity-35 cursor-pointer"
                title="Oldingi trek"
                aria-label="Oldingi trek"
              >
                <SkipBack size={19} fill="currentColor" />
              </button>

              <button
                type="button"
                onClick={togglePlay}
                disabled={!currentTrack}
                className="w-9 h-9 rounded-full bg-white text-black hover:scale-105 active:scale-95 transition-transform flex items-center justify-center disabled:opacity-40 cursor-pointer"
                title={isPlaying ? 'To‘xtatish' : 'Ijro etish'}
                aria-label={isPlaying ? 'To‘xtatish' : 'Ijro etish'}
              >
                {isBuffering ? (
                  <Loader2 size={18} className="animate-spin text-black" />
                ) : isPlaying ? (
                  <Pause size={18} fill="currentColor" />
                ) : (
                  <Play size={18} fill="currentColor" className="ml-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={nextTrack}
                disabled={!currentTrack}
                className="p-1.5 rounded-lg text-neutral-300 hover:text-white transition-colors disabled:opacity-35 cursor-pointer"
                title="Keyingi trek"
                aria-label="Keyingi trek"
              >
                <SkipForward size={19} fill="currentColor" />
              </button>

              <button
                type="button"
                onClick={cycleRepeatMode}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  repeatMode !== 'off' ? 'text-[#1DB954]' : 'text-neutral-400 hover:text-white'
                }`}
                title={
                  repeatMode === 'one'
                    ? 'Bitta trekni takrorlash'
                    : repeatMode === 'all'
                    ? 'Barchasini takrorlash'
                    : 'Takrorlash o‘chirilgan'
                }
                aria-label="Takrorlash rejimi"
              >
                {repeatMode === 'one' ? <Repeat1 size={16} /> : <Repeat size={16} />}
              </button>
            </div>

            <div className="w-full flex items-center gap-2.5">
              <span className="text-[11px] font-mono tabular-nums text-neutral-400 w-10 text-right">
                {formatTime(currentTime)}
              </span>
              <div className="relative flex-1 flex items-center">
                <input
                  type="range"
                  min={0}
                  max={safeDuration || 100}
                  step={0.5}
                  value={Math.min(currentTime, safeDuration || 100)}
                  disabled={!currentTrack || safeDuration === 0}
                  onChange={(e) => seek(Number(e.target.value))}
                  aria-label="Ijro vaqti"
                  className="sado-range w-full h-1 rounded-full disabled:opacity-40"
                  style={{
                    background: `linear-gradient(to right, #1DB954 0%, #1DB954 ${progressPercent}%, rgba(255,255,255,0.18) ${progressPercent}%, rgba(255,255,255,0.18) 100%)`,
                  }}
                />
              </div>
              <span className="text-[11px] font-mono tabular-nums text-neutral-400 w-10">
                {safeDuration > 0 ? formatTime(safeDuration) : 'Jonli'}
              </span>
            </div>
          </div>

          {/* Right: Speed, Video Mode, Queue, Volume, Fullscreen */}
          <div className="flex items-center justify-end gap-1.5 w-[30%] min-w-[230px]">
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowSpeedMenu((prev) => !prev)}
                className={`px-2 py-1 rounded-md text-xs font-mono tabular-nums transition-colors cursor-pointer ${
                  playbackRate !== 1
                    ? 'text-[#1DB954] bg-[#1DB954]/10'
                    : 'text-neutral-400 hover:text-white hover:bg-white/5'
                }`}
                title="Ijro tezligi"
              >
                {playbackRate}x
              </button>
              {showSpeedMenu && (
                <div className="absolute bottom-10 right-0 w-24 rounded-xl bg-[#202020] border border-white/10 shadow-xl py-1 z-50">
                  {PLAYBACK_RATES.map((rate) => (
                    <button
                      type="button"
                      key={rate}
                      onClick={() => {
                        setPlaybackRate(rate);
                        setShowSpeedMenu(false);
                      }}
                      className={`w-full px-3 py-1.5 text-left text-xs font-mono tabular-nums flex items-center justify-between hover:bg-white/10 transition-colors cursor-pointer ${
                        playbackRate === rate ? 'text-[#1DB954] font-semibold' : 'text-neutral-200'
                      }`}
                    >
                      <span>{rate}x</span>
                      {playbackRate === rate && <span>✓</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {supportsVideo && (
              <button
                type="button"
                onClick={() => setShowYouTubeVideo(!showYouTubeVideo)}
                className={`p-2 rounded-lg transition-colors cursor-pointer ${
                  showYouTubeVideo
                    ? 'text-[#1DB954] bg-[#1DB954]/10'
                    : 'text-neutral-400 hover:text-white hover:bg-white/5'
                }`}
                title={showYouTubeVideo ? 'Faqat audio rejimi' : 'Mini videoni ko‘rsatish'}
                aria-label="YouTube video ko‘rinishi"
              >
                {showYouTubeVideo ? <Video size={17} /> : <VideoOff size={17} />}
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsQueueOpen(!isQueueOpen)}
              className={`relative p-2 rounded-lg transition-colors cursor-pointer ${
                isQueueOpen
                  ? 'text-[#1DB954] bg-[#1DB954]/10'
                  : 'text-neutral-400 hover:text-white hover:bg-white/5'
              }`}
              title="Ijro navbati"
              aria-label="Ijro navbati"
            >
              <ListMusic size={17} />
              {queue.length > 0 && <span className="sr-only">{queue.length} ta trek navbatda</span>}
            </button>

            <div className="flex items-center gap-2 w-24 xl:w-28">
              <button
                type="button"
                onClick={toggleMute}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-white transition-colors cursor-pointer"
                title={isMuted ? 'Ovozni yoqish' : 'Ovozni o‘chirish'}
                aria-label="Ovoz boshqaruvi"
              >
                <VolumeIcon size={17} />
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={isMuted ? 0 : volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                aria-label="Ovoz balandligi"
                className="sado-range w-full h-1 rounded-full"
                style={{
                  background: `linear-gradient(to right, #ffffff 0%, #ffffff ${
                    (isMuted ? 0 : volume) * 100
                  }%, rgba(255,255,255,0.2) ${
                    (isMuted ? 0 : volume) * 100
                  }%, rgba(255,255,255,0.2) 100%)`,
                }}
              />
            </div>

            <button
              type="button"
              onClick={() => currentTrack && setIsNowPlayingOpen(true)}
              disabled={!currentTrack}
              className="p-2 rounded-lg text-neutral-400 hover:text-white hover:bg-white/5 transition-colors disabled:opacity-35 cursor-pointer"
              title="To‘liq pleyer oynasi"
              aria-label="To‘liq pleyer oynasi"
            >
              <Maximize2 size={16} />
            </button>
          </div>
        </footer>
      )}
    </>
  );
};

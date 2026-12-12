import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  Gauge,
  Headphones,
  Heart,
  ListPlus,
  Loader2,
  Maximize,
  Minimize2,
  Pause,
  PictureInPicture2,
  Play,
  SkipBack,
  SkipForward,
  Tv,
  X,
} from 'lucide-react';
import { usePlayerState, usePlayerTime } from '../context/UnifiedPlayerContext';
import { useSwipeDismiss } from '../hooks/useSwipeDismiss';
import { formatTime } from '../utils/format';
import { TrackArtwork } from './TrackArtwork';

const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5, 2];

const VideoSeekBar: React.FC<{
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
    <div className="flex items-center gap-2.5">
      <span className="text-[11px] font-mono tabular-nums text-neutral-400 w-10 text-right">
        {formatTime(currentTime)}
      </span>
      <div className="relative flex-1 h-5 flex items-center">
        <div className="relative w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
          {bufferedPct > progressPct && (
            <div
              className="absolute inset-y-0 left-0 bg-white/25 rounded-full"
              style={{ width: `${bufferedPct}%` }}
            />
          )}
          <div
            className="relative h-full bg-[#FF0033] rounded-full"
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
          className="sado-range absolute inset-0 w-full opacity-0 hover:opacity-100 focus:opacity-100"
          aria-label="Video vaqtini surish"
        />
      </div>
      <span className="text-[11px] font-mono tabular-nums text-neutral-400 w-10">
        {formatTime(effectiveDuration)}
      </span>
    </div>
  );
});
VideoSeekBar.displayName = 'VideoSeekBar';

export const VideoPlayerView: React.FC = () => {
  const {
    currentTrack,
    videoPlayerMode,
    minimizeVideoToPiP,
    closeVideoPlayer,
    openVideoPlayer,
    playTrack,
    relatedVideos,
    queue,
    isPlaying,
    isBuffering,
    playbackRate,
    togglePlay,
    nextTrack,
    prevTrack,
    seek,
    setPlaybackRate,
    isTrackLiked,
    toggleLikeTrack,
    isInWatchLater,
    toggleWatchLater,
    setPlaylistModalTrack,
    downloadTrack,
    downloadingIds,
    registerFullVideoSlot,
    watchProgress,
  } = usePlayerState();

  const [isTheater, setIsTheater] = useState(false);
  const [showDesc, setShowDesc] = useState(false);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const { dragStyle, bindSwipeHandlers, bindHandleHandlers } = useSwipeDismiss({
    enabled: Boolean(videoPlayerMode === 'full' && currentTrack),
    scrollRef,
    onSwipeDown: minimizeVideoToPiP,
    onSwipeBack: minimizeVideoToPiP,
  });

  const upNextList = useMemo(() => {
    const base = relatedVideos.length > 0 ? relatedVideos : queue;
    return base.filter((t) => t.id !== currentTrack?.id).slice(0, 18);
  }, [currentTrack?.id, queue, relatedVideos]);

  if (videoPlayerMode !== 'full' || !currentTrack) return null;

  const liked = isTrackLiked(currentTrack.id);
  const savedWatchLater = isInWatchLater(currentTrack.id);
  const isDownloading = Boolean(downloadingIds[currentTrack.id]);

  const handleFullscreen = () => {
    try {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.();
      } else {
        document.exitFullscreen?.();
      }
    } catch {
      // ignore if unsupported in iframe
    }
  };

  return (
    <div
      {...bindSwipeHandlers}
      style={dragStyle}
      className="fixed inset-0 z-50 bg-[#0A0A0C] text-white flex flex-col overflow-hidden animate-spring-in"
    >
      {/* Top Bar (Universal Safe-Area Below Dynamic Island / Notch) */}
      <header
        {...bindHandleHandlers}
        className="shrink-0 safe-header px-4 sm:px-6 pb-3 border-b border-white/[0.08] bg-[#0A0A0C]/95 flex flex-col gap-1.5"
      >
        <div className="md:hidden flex justify-center -mt-1 pb-0.5 pointer-events-none">
          <span className="w-10 h-1 rounded-full bg-white/25" />
        </div>

        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={minimizeVideoToPiP}
              className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-full liquid-glass flex items-center justify-center text-white hover:bg-white/15 active:scale-95 transition-all cursor-pointer shrink-0"
              title="Mini oynaga (PiP) kichraytirish"
              aria-label="Video pleyerni kichraytirish"
            >
              <ChevronDown size={22} />
            </button>

            <button
              type="button"
              onClick={minimizeVideoToPiP}
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-full liquid-glass text-xs font-semibold text-white hover:bg-white/15 active:scale-95 transition-all cursor-pointer shrink-0"
              title="Mini oynaga (PiP) kichraytirish"
            >
              <PictureInPicture2 size={15} className="text-[#FF2D55]" />
              <span>PiP</span>
            </button>

            <button
              type="button"
              onClick={() => playTrack(currentTrack)}
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-full bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.08] text-xs font-medium text-neutral-200 transition-colors cursor-pointer shrink-0"
              title="Faqat audio (Musiqa) rejimiga o‘tish"
            >
              <Headphones size={14} className="text-[#FF9F0A]" />
              <span>Audio rejim</span>
            </button>

            <p className="text-xs sm:text-sm font-semibold text-neutral-200 truncate ml-0.5">
              {currentTrack.title}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsTheater((prev) => !prev)}
              className={`hidden lg:inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                isTheater
                  ? 'bg-[#FF2D55]/20 border-[#FF2D55]/40 text-[#FF2D55]'
                  : 'bg-white/[0.06] border-white/[0.08] text-neutral-300 hover:text-white'
              }`}
              title="Teatr rejimi"
            >
              <Tv size={14} />
              <span>Teatr</span>
            </button>

            <button
              type="button"
              onClick={handleFullscreen}
              className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-full bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-center text-neutral-300 hover:text-white transition-colors cursor-pointer"
              title="To‘liq ekran"
              aria-label="To‘liq ekran"
            >
              <Maximize size={17} />
            </button>

            <button
              type="button"
              onClick={closeVideoPlayer}
              className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-full bg-white/[0.08] hover:bg-[#FF2D55]/25 flex items-center justify-center text-neutral-200 hover:text-[#FF2D55] transition-colors cursor-pointer"
              title="Video pleyerni yopish"
              aria-label="Video pleyerni yopish"
            >
              <X size={20} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Scrollable Content */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 safe-bottom-pad"
      >
        <div
          className={`mx-auto w-full ${
            isTheater
              ? 'max-w-[1360px] space-y-6'
              : 'max-w-[1360px] grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-6'
          }`}
        >
          {/* Left / Main Video Column */}
          <div className="min-w-0 space-y-4">
            {/* Persistent 16:9 YouTube Video Slot */}
            <div
              className={`relative w-full aspect-video rounded-2xl overflow-hidden bg-black border border-white/[0.1] shadow-2xl shadow-black/70 ${
                isTheater ? 'max-h-[72vh] mx-auto' : ''
              }`}
            >
              <div ref={registerFullVideoSlot} className="w-full h-full" />
              {isBuffering && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/40 pointer-events-none">
                  <Loader2 size={32} className="text-[#FF2D55] animate-spin" />
                </div>
              )}
            </div>

            {/* Custom Responsive Video Control Deck */}
            <div className="rounded-2xl bg-[#121215] border border-white/[0.08] p-3.5 space-y-3">
              {/* Seek bar (isolated time subscriber) */}
              <VideoSeekBar fallbackDuration={currentTrack.duration} onSeek={seek} />

              {/* Transport + Speed + PiP */}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={prevTrack}
                    className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-center text-white transition-colors cursor-pointer"
                    aria-label="Oldingi video"
                  >
                    <SkipBack size={16} fill="currentColor" />
                  </button>
                  <button
                    type="button"
                    onClick={togglePlay}
                    className="w-10 h-10 rounded-full bg-[#FF0033] hover:bg-[#FF2D55] text-white flex items-center justify-center shadow-lg shadow-[#FF0033]/30 active:scale-95 transition-all cursor-pointer"
                    aria-label={isPlaying ? 'Pauza' : 'Ijro etish'}
                  >
                    {isPlaying ? (
                      <Pause size={17} fill="currentColor" />
                    ) : (
                      <Play size={17} fill="currentColor" className="ml-0.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={nextTrack}
                    className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-center text-white transition-colors cursor-pointer"
                    aria-label="Keyingi video"
                  >
                    <SkipForward size={16} fill="currentColor" />
                  </button>
                </div>

                <div className="flex items-center gap-2 relative">
                  {/* Speed Control */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowSpeedMenu((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.08] text-xs font-mono font-semibold text-white cursor-pointer"
                    >
                      <Gauge size={13} className="text-[#FF2D55]" />
                      {playbackRate}x
                    </button>

                    {showSpeedMenu && (
                      <div className="absolute right-0 bottom-11 w-32 rounded-2xl liquid-glass-strong p-1.5 z-30 animate-spring-in">
                        {PLAYBACK_RATES.map((rate) => (
                          <button
                            key={rate}
                            type="button"
                            onClick={() => {
                              setPlaybackRate(rate);
                              setShowSpeedMenu(false);
                            }}
                            className={`w-full px-3 py-1.5 rounded-xl text-left text-xs font-mono flex items-center justify-between cursor-pointer ${
                              playbackRate === rate
                                ? 'bg-[#FF2D55]/25 text-[#FF2D55] font-bold'
                                : 'text-neutral-200 hover:bg-white/10'
                            }`}
                          >
                            <span>{rate}x</span>
                            {rate === 1 && <span className="text-[10px] font-sans">Oddiy</span>}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={minimizeVideoToPiP}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.08] text-xs font-medium text-neutral-200 cursor-pointer"
                  >
                    <Minimize2 size={13} />
                    <span className="hidden sm:inline">PiP rejim</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Video Title, Channel & Action Row */}
            <div className="space-y-3">
              <h1 className="text-lg sm:text-xl font-bold font-display text-white leading-snug">
                {currentTrack.title}
              </h1>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#FF2D55] to-[#FF9F0A] flex items-center justify-center text-sm font-bold text-white shrink-0">
                    {(currentTrack.artist || 'Y').charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{currentTrack.artist}</p>
                    <p className="text-xs text-neutral-400">
                      {currentTrack.viewsText || 'YouTube Video'}
                      {currentTrack.duration > 0 ? ` · ${formatTime(currentTrack.duration)}` : ''}
                    </p>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                  <button
                    type="button"
                    onClick={() => toggleLikeTrack(currentTrack)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors cursor-pointer shrink-0 ${
                      liked
                        ? 'bg-[#FF2D55]/20 border-[#FF2D55]/45 text-[#FF2D55]'
                        : 'bg-white/[0.07] border-white/[0.08] text-neutral-200 hover:bg-white/[0.12]'
                    }`}
                  >
                    <Heart size={14} fill={liked ? 'currentColor' : 'none'} />
                    <span>{liked ? 'Yoqtirildi' : 'Yoqtirish'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleWatchLater(currentTrack)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors cursor-pointer shrink-0 ${
                      savedWatchLater
                        ? 'bg-[#FF9F0A]/20 border-[#FF9F0A]/45 text-[#FF9F0A]'
                        : 'bg-white/[0.07] border-white/[0.08] text-neutral-200 hover:bg-white/[0.12]'
                    }`}
                  >
                    <Clock size={14} />
                    <span>{savedWatchLater ? 'Saqlangan' : 'Keyinroq'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPlaylistModalTrack(currentTrack)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.08] text-neutral-200 transition-colors cursor-pointer shrink-0"
                  >
                    <ListPlus size={14} />
                    <span>Pleylistga</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => downloadTrack(currentTrack)}
                    disabled={isDownloading}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.08] text-neutral-200 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    {isDownloading ? (
                      <Loader2 size={14} className="animate-spin text-[#FF9F0A]" />
                    ) : (
                      <Download size={14} />
                    )}
                    <span>MP3</span>
                  </button>
                </div>
              </div>

              {/* Description Accordion */}
              <div className="rounded-2xl bg-[#121215] border border-white/[0.08] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowDesc((prev) => !prev)}
                  className="w-full px-4 py-3 flex items-center justify-between text-left cursor-pointer hover:bg-white/[0.03] transition-colors"
                >
                  <div className="text-xs text-neutral-300 font-medium truncate">
                    Tavsif · {currentTrack.album || 'YouTube'} {currentTrack.genre ? `· ${currentTrack.genre}` : ''}
                  </div>
                  {showDesc ? (
                    <ChevronUp size={16} className="text-neutral-400 shrink-0" />
                  ) : (
                    <ChevronDown size={16} className="text-neutral-400 shrink-0" />
                  )}
                </button>
                {showDesc && (
                  <div className="px-4 pb-3.5 pt-1 text-xs text-neutral-400 space-y-2 border-t border-white/[0.06]">
                    <p>
                      <strong className="text-neutral-200">Ijrochi / Kanal:</strong> {currentTrack.artist}
                    </p>
                    <p>
                      <strong className="text-neutral-200">YouTube ID:</strong>{' '}
                      <span className="font-mono text-neutral-300">{currentTrack.youtubeId}</span>
                    </p>
                    <p className="leading-relaxed">
                      PiP tugmasini bosib videoni suzuvchi mini-oynaga tushirishingiz yoki «Audio rejim» orqali ekran bloklanganda ham tinglashni davom ettirishingiz mumkin.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right / Related Videos Queue */}
          <aside className="min-w-0 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold font-display text-white">
                Keyingi videolar ({upNextList.length})
              </h2>
            </div>

            {upNextList.length === 0 ? (
              <div className="rounded-2xl bg-[#121215] border border-white/[0.08] p-6 text-center text-xs text-neutral-400">
                Boshqa o‘xshash videolar hozircha mavjud emas.
              </div>
            ) : (
              <div className="space-y-2">
                {upNextList.map((video) => {
                  const watched = watchProgress[video.id] || 0;
                  return (
                    <button
                      key={video.id}
                      type="button"
                      onClick={() => openVideoPlayer(video, [currentTrack, ...upNextList])}
                      className="w-full flex items-start gap-3 p-2 rounded-xl bg-[#121215]/80 hover:bg-[#1A1A1F] border border-white/[0.05] text-left transition-colors cursor-pointer group"
                    >
                      <div className="relative w-32 aspect-video rounded-lg overflow-hidden bg-[#1A1A1F] shrink-0">
                        <TrackArtwork
                          src={video.artwork}
                          alt={video.title}
                          className="w-full h-full rounded-none"
                          iconSize={16}
                        />
                        {video.duration > 0 && (
                          <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-mono text-white">
                            {formatTime(video.duration)}
                          </span>
                        )}
                        {watched > 0.03 && (
                          <div className="absolute inset-x-0 bottom-0 h-[2.5px] bg-white/25">
                            <div
                              className="h-full bg-[#FF0033]"
                              style={{ width: `${Math.round(watched * 100)}%` }}
                            />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1 py-0.5">
                        <p className="text-xs font-semibold text-white line-clamp-2 group-hover:text-[#FF2D55] transition-colors">
                          {video.title}
                        </p>
                        <p className="text-[11px] text-neutral-400 truncate mt-1">{video.artist}</p>
                        {video.viewsText && (
                          <p className="text-[10px] text-neutral-500 mt-0.5">{video.viewsText}</p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
};

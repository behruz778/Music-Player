import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Download,
  Heart,
  Info,
  ListEnd,
  ListPlus,
  ListStart,
  Loader2,
  MoreHorizontal,
  Pause,
  Play,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { UnifiedTrack } from '../types/media';
import { usePlayerState } from '../context/UnifiedPlayerContext';
import { formatTime, getSourceLabel } from '../utils/format';
import { TrackArtwork } from './TrackArtwork';

interface TrackRowProps {
  track: UnifiedTrack;
  index?: number;
  contextList?: UnifiedTrack[];
  onRemove?: () => void;
  removeLabel?: string;
  showDate?: boolean;
}

interface TrackRowContentProps {
  track: UnifiedTrack;
  index?: number;
  isActive: boolean;
  isPlaying: boolean;
  liked: boolean;
  isDownloading: boolean;
  showDate: boolean;
  removeLabel: string;
  hasRemove: boolean;
  onRowClick: () => void;
  onOpenVideo: () => void;
  onPlayNext: () => void;
  onAddToQueue: () => void;
  onAddToPlaylist: () => void;
  onDownload: () => void;
  onToggleLike: () => void;
  onTriggerRemove: () => void;
}

const TrackRowContent: React.FC<TrackRowContentProps> = React.memo(
  ({
    track,
    index,
    isActive,
    isPlaying,
    liked,
    isDownloading,
    showDate,
    removeLabel,
    hasRemove,
    onRowClick,
    onOpenVideo,
    onPlayNext,
    onAddToQueue,
    onAddToPlaylist,
    onDownload,
    onToggleLike,
    onTriggerRemove,
  }) => {
    const [menuOpen, setMenuOpen] = useState(false);
    const [infoOpen, setInfoOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
      if (!menuOpen) return;
      const handleClickOutside = (e: MouseEvent) => {
        if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
          setMenuOpen(false);
        }
      };
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [menuOpen]);

    const dateLabel =
      showDate && track.addedAt
        ? new Date(track.addedAt).toLocaleDateString('uz-UZ', { day: '2-digit', month: 'short' })
        : null;

    return (
      <>
        <div
          onClick={onRowClick}
          className={`${menuOpen ? '' : 'sado-list-item '}group flex items-center gap-3 px-2.5 sm:px-3 py-2.5 rounded-xl transition-colors cursor-pointer select-none ${
            isActive
              ? 'bg-[#FF9F0A]/[0.11] border border-[#FF9F0A]/25'
              : 'hover:bg-white/[0.05] border border-transparent'
          }`}
        >
          {/* Optional track index (desktop) */}
          {typeof index === 'number' && (
            <div className="hidden sm:flex w-6 items-center justify-center text-xs font-mono tabular-nums text-neutral-500 shrink-0">
              {isActive && isPlaying ? (
                <div className="flex items-end gap-[2px] h-3.5" aria-label="Ijro etilmoqda">
                  <span className="w-[2.5px] rounded-full bg-[#FF9F0A] eq-bar-1" />
                  <span className="w-[2.5px] rounded-full bg-[#FF9F0A] eq-bar-2" />
                  <span className="w-[2.5px] rounded-full bg-[#FF9F0A] eq-bar-3" />
                </div>
              ) : (
                <>
                  <span className="group-hover:hidden">{index + 1}</span>
                  <Play size={12} fill="currentColor" className="hidden group-hover:block text-white" />
                </>
              )}
            </div>
          )}

          {/* Artwork with animated mini equalizer bars overlay when active */}
          <div className="relative shrink-0">
            <TrackArtwork
              src={track.artwork}
              alt={track.title}
              className="w-11 h-11 rounded-xl"
              iconSize={16}
            />
            {isActive ? (
              <div className="absolute inset-0 rounded-xl bg-black/55 flex items-center justify-center">
                {isPlaying ? (
                  <div className="flex items-end gap-[2.5px] h-4">
                    <span className="w-[3px] rounded-full bg-[#FF9F0A] eq-bar-1" />
                    <span className="w-[3px] rounded-full bg-[#FF9F0A] eq-bar-2" />
                    <span className="w-[3px] rounded-full bg-[#FF9F0A] eq-bar-3" />
                  </div>
                ) : (
                  <Pause size={16} fill="currentColor" className="text-[#FF9F0A]" />
                )}
              </div>
            ) : (
              <div className="absolute inset-0 rounded-xl bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                <Play size={16} fill="currentColor" className="text-white ml-0.5" />
              </div>
            )}
          </div>

          {/* Title & Metadata */}
          <div className="min-w-0 flex-1">
            <p
              className={`text-[13.5px] font-semibold truncate ${
                isActive ? 'text-[#FF9F0A]' : 'text-white'
              }`}
            >
              {track.title}
            </p>
            <div className="flex items-center gap-1.5 text-[11.5px] text-neutral-400 truncate mt-0.5">
              <span className="truncate">{track.artist}</span>
              {dateLabel && (
                <>
                  <span className="text-neutral-600">·</span>
                  <span className="shrink-0">{dateLabel}</span>
                </>
              )}
              {track.source === 'local' && (
                <span className="shrink-0 text-[10px] font-medium text-[#FF9F0A]/90">
                  · Mahalliy
                </span>
              )}
            </div>
          </div>

          {/* Duration & Quick Actions */}
          <div
            className="flex items-center gap-1 sm:gap-1.5 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={onToggleLike}
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                liked
                  ? 'text-[#FF9F0A]'
                  : 'text-neutral-500 hover:text-white opacity-80 sm:opacity-0 sm:group-hover:opacity-100'
              }`}
              title={liked ? 'Sevimlilardan olib tashlash' : 'Sevimlilarga qo‘shish'}
              aria-label="Sevimli"
            >
              <Heart size={15} fill={liked ? 'currentColor' : 'none'} />
            </button>

            <span className="text-[11.5px] font-mono tabular-nums text-neutral-400 w-10 text-right hidden xs:inline sm:inline">
              {formatTime(track.duration)}
            </span>

            {/* Context Menu (...) */}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Trek menyusi"
                title="Ko‘proq amallar"
              >
                <MoreHorizontal size={17} />
              </button>

              {menuOpen && (
                <div className="absolute right-0 top-9 w-52 rounded-2xl liquid-glass-strong p-1.5 z-40 animate-spring-in">
                  {track.youtubeId && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenVideo();
                        setMenuOpen(false);
                      }}
                      className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium text-neutral-100 hover:bg-white/10 flex items-center gap-2.5 cursor-pointer"
                    >
                      <Video size={14} className="text-[#FF2D55]" />
                      Video ko‘rinishida ochish
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      onPlayNext();
                      setMenuOpen(false);
                    }}
                    className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium text-neutral-100 hover:bg-white/10 flex items-center gap-2.5 cursor-pointer"
                  >
                    <ListStart size={14} className="text-[#FF9F0A]" />
                    Keyingisi qilib ijro etish
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onAddToQueue();
                      setMenuOpen(false);
                    }}
                    className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium text-neutral-100 hover:bg-white/10 flex items-center gap-2.5 cursor-pointer"
                  >
                    <ListEnd size={14} className="text-neutral-300" />
                    Navbatga qo‘shish
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onAddToPlaylist();
                      setMenuOpen(false);
                    }}
                    className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium text-neutral-100 hover:bg-white/10 flex items-center gap-2.5 cursor-pointer"
                  >
                    <ListPlus size={14} className="text-neutral-300" />
                    Pleylistga qo‘shish
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onDownload();
                      setMenuOpen(false);
                    }}
                    disabled={isDownloading}
                    className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium text-neutral-100 hover:bg-white/10 flex items-center gap-2.5 cursor-pointer disabled:opacity-50"
                  >
                    {isDownloading ? (
                      <Loader2 size={14} className="animate-spin text-[#FF9F0A]" />
                    ) : (
                      <Download size={14} className="text-neutral-300" />
                    )}
                    MP3 yuklab olish
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setInfoOpen(true);
                    }}
                    className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium text-neutral-100 hover:bg-white/10 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Info size={14} className="text-neutral-300" />
                    Trek ma’lumoti
                  </button>

                  {hasRemove && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onTriggerRemove();
                      }}
                      className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium text-red-400 hover:bg-red-500/15 flex items-center gap-2.5 cursor-pointer mt-0.5 border-t border-white/[0.08]"
                    >
                      <Trash2 size={14} />
                      {removeLabel}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Track Info Liquid Glass Modal */}
        {infoOpen && (
          <div
            className="fixed inset-0 z-[75] bg-black/70 flex items-center justify-center p-4"
            onClick={() => setInfoOpen(false)}
          >
            <div
              className="w-full max-w-sm rounded-3xl liquid-glass-strong p-5 space-y-4 animate-spring-in"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <TrackArtwork
                    src={track.artwork}
                    alt={track.title}
                    className="w-14 h-14 rounded-2xl shrink-0"
                    iconSize={22}
                  />
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-white truncate">{track.title}</h3>
                    <p className="text-xs text-neutral-400 truncate mt-0.5">{track.artist}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setInfoOpen(false)}
                  className="p-1.5 rounded-full text-neutral-400 hover:text-white hover:bg-white/10 cursor-pointer"
                  aria-label="Yopish"
                >
                  <X size={16} />
                </button>
              </div>

              <dl className="space-y-2 text-xs">
                <div className="flex items-center justify-between py-1.5 border-b border-white/[0.06]">
                  <dt className="text-neutral-400">Albom</dt>
                  <dd className="text-white font-medium truncate max-w-[190px]">
                    {track.album || 'Noma’lum'}
                  </dd>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-white/[0.06]">
                  <dt className="text-neutral-400">Davomiyligi</dt>
                  <dd className="text-white font-mono">{formatTime(track.duration)}</dd>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-white/[0.06]">
                  <dt className="text-neutral-400">Manba</dt>
                  <dd className="text-[#FF9F0A] font-semibold">{getSourceLabel(track.source)}</dd>
                </div>
                {track.genre && (
                  <div className="flex items-center justify-between py-1.5 border-b border-white/[0.06]">
                    <dt className="text-neutral-400">Janr</dt>
                    <dd className="text-white font-medium">{track.genre}</dd>
                  </div>
                )}
              </dl>

              <button
                type="button"
                onClick={() => setInfoOpen(false)}
                className="w-full py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer"
              >
                Yopish
              </button>
            </div>
          </div>
        )}
      </>
    );
  },
  (prev, next) =>
    prev.isActive === next.isActive &&
    prev.isPlaying === next.isPlaying &&
    prev.liked === next.liked &&
    prev.isDownloading === next.isDownloading &&
    prev.index === next.index &&
    prev.showDate === next.showDate &&
    prev.removeLabel === next.removeLabel &&
    prev.hasRemove === next.hasRemove &&
    prev.track.id === next.track.id &&
    prev.track.title === next.track.title &&
    prev.track.artist === next.track.artist &&
    prev.track.artwork === next.track.artwork &&
    prev.track.duration === next.track.duration
);

TrackRowContent.displayName = 'TrackRowContent';

export const TrackRow: React.FC<TrackRowProps> = React.memo(
  ({ track, index, contextList, onRemove, removeLabel = 'O‘chirish', showDate = false }) => {
    const {
      currentTrack,
      isPlaying,
      playTrack,
      openVideoPlayer,
      togglePlay,
      isTrackLiked,
      toggleLikeTrack,
      addToQueue,
      playNext,
      setPlaylistModalTrack,
      downloadTrack,
      downloadingIds,
    } = usePlayerState();

    const isActive = currentTrack?.id === track.id;
    const isRowPlaying = isActive ? isPlaying : false;
    const liked = isTrackLiked(track.id);
    const isDownloading = Boolean(downloadingIds[track.id]);

    const contextListRef = useRef(contextList);
    contextListRef.current = contextList;
    const onRemoveRef = useRef(onRemove);
    onRemoveRef.current = onRemove;
    const trackRef = useRef(track);
    trackRef.current = track;
    const isActiveRef = useRef(isActive);
    isActiveRef.current = isActive;

    const handleRowClick = useCallback(() => {
      if (isActiveRef.current) {
        togglePlay();
      } else {
        playTrack(trackRef.current, contextListRef.current);
      }
    }, [playTrack, togglePlay]);

    const handleOpenVideo = useCallback(() => {
      openVideoPlayer(trackRef.current, contextListRef.current);
    }, [openVideoPlayer]);

    const handlePlayNext = useCallback(() => {
      playNext(trackRef.current);
    }, [playNext]);

    const handleAddToQueue = useCallback(() => {
      addToQueue(trackRef.current);
    }, [addToQueue]);

    const handleAddToPlaylist = useCallback(() => {
      setPlaylistModalTrack(trackRef.current);
    }, [setPlaylistModalTrack]);

    const handleDownload = useCallback(() => {
      downloadTrack(trackRef.current);
    }, [downloadTrack]);

    const handleToggleLike = useCallback(() => {
      toggleLikeTrack(trackRef.current);
    }, [toggleLikeTrack]);

    const handleTriggerRemove = useCallback(() => {
      onRemoveRef.current?.();
    }, []);

    return (
      <TrackRowContent
        track={track}
        index={index}
        isActive={isActive}
        isPlaying={isRowPlaying}
        liked={liked}
        isDownloading={isDownloading}
        showDate={showDate}
        removeLabel={removeLabel}
        hasRemove={Boolean(onRemove)}
        onRowClick={handleRowClick}
        onOpenVideo={handleOpenVideo}
        onPlayNext={handlePlayNext}
        onAddToQueue={handleAddToQueue}
        onAddToPlaylist={handleAddToPlaylist}
        onDownload={handleDownload}
        onToggleLike={handleToggleLike}
        onTriggerRemove={handleTriggerRemove}
      />
    );
  }
);

TrackRow.displayName = 'TrackRow';

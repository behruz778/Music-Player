import React from 'react';
import {
  Download,
  Heart,
  ListEnd,
  ListPlus,
  Loader2,
  Pause,
  Play,
  Trash2,
} from 'lucide-react';
import { UnifiedTrack } from '../types/media';
import { useUnifiedPlayer } from '../context/UnifiedPlayerContext';
import { formatFileSize, formatTime, getCatalogLabel } from '../utils/format';
import { TrackArtwork } from './TrackArtwork';

interface TrackRowProps {
  track: UnifiedTrack;
  index?: number;
  contextList?: UnifiedTrack[];
  onRemove?: () => void;
  removeLabel?: string;
  showDownload?: boolean;
}

export const TrackRow: React.FC<TrackRowProps> = ({
  track,
  index,
  contextList,
  onRemove,
  removeLabel = "O‘chirish",
  showDownload = true,
}) => {
  const {
    currentTrack,
    isPlaying,
    isBuffering,
    playTrack,
    togglePlay,
    addToQueue,
    isTrackLiked,
    toggleLikeTrack,
    setPlaylistModalTrack,
    downloadTrack,
    downloadingIds,
  } = useUnifiedPlayer();

  const isActive = currentTrack?.id === track.id;
  const liked = isTrackLiked(track.id);
  const isDownloading = Boolean(downloadingIds[track.id]);
  const canDownload = showDownload;

  const handlePrimaryClick = () => {
    if (isActive) {
      togglePlay();
    } else {
      playTrack(track, contextList);
    }
  };

  return (
    <div
      className={`group flex items-center gap-2 sm:gap-3 px-2 sm:px-3.5 py-2.5 rounded-xl transition-colors min-w-0 ${
        isActive ? 'bg-white/[0.08]' : 'hover:bg-white/[0.05]'
      }`}
    >
      {/* Optional Track Index (Desktop) */}
      {index !== undefined && (
        <div className="hidden sm:flex w-6 justify-center shrink-0">
          <span
            className={`text-xs font-mono tabular-nums ${
              isActive ? 'text-[#1DB954] font-semibold' : 'text-neutral-500 group-hover:hidden'
            }`}
          >
            {index + 1}
          </span>
          {!isActive && (
            <button
              onClick={handlePrimaryClick}
              className="hidden group-hover:flex text-white cursor-pointer"
              aria-label={`${track.title} ijro etish`}
            >
              <Play size={14} fill="currentColor" />
            </button>
          )}
        </div>
      )}

      {/* Playable Artwork + Info */}
      <button
        onClick={handlePrimaryClick}
        className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1 text-left cursor-pointer"
      >
        <div className="relative shrink-0">
          <TrackArtwork
            src={track.artwork}
            alt={track.title}
            source={track.source}
            className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg"
            iconSize={18}
          />
          <span
            className={`absolute inset-0 rounded-lg bg-black/55 flex items-center justify-center transition-opacity ${
              isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
            }`}
          >
            {isActive && isBuffering ? (
              <Loader2 size={16} className="animate-spin text-[#1DB954]" />
            ) : isActive && isPlaying ? (
              <Pause size={16} fill="currentColor" className="text-[#1DB954]" />
            ) : (
              <Play size={16} fill="currentColor" className="text-white ml-0.5" />
            )}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <p
            className={`text-xs sm:text-sm font-semibold truncate ${
              isActive ? 'text-[#1DB954]' : 'text-white'
            }`}
          >
            {track.title}
          </p>
          <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-neutral-400 truncate mt-0.5">
            <span className="truncate">{track.artist}</span>
            <span aria-hidden="true">·</span>
            <span className="shrink-0 text-neutral-300">{getCatalogLabel(track)}</span>
            {track.duration > 0 && (
              <>
                <span className="md:hidden" aria-hidden="true">·</span>
                <span className="md:hidden shrink-0 font-mono tabular-nums text-neutral-500">
                  {formatTime(track.duration)}
                </span>
              </>
            )}
            {track.fileSize ? (
              <>
                <span className="hidden sm:inline" aria-hidden="true">·</span>
                <span className="hidden sm:inline shrink-0 font-mono tabular-nums text-neutral-500">
                  {formatFileSize(track.fileSize)}
                </span>
              </>
            ) : null}
          </div>
        </div>
      </button>

      {/* Duration (Desktop) */}
      <span className="hidden md:inline-block text-xs font-mono tabular-nums text-neutral-400 w-12 text-right shrink-0">
        {track.duration > 0 ? formatTime(track.duration) : 'To‘liq'}
      </span>

      {/* Actions (Compact on small phones so zero overflow occurs) */}
      <div className="flex items-center gap-0 sm:gap-1 shrink-0">
        <button
          onClick={() => toggleLikeTrack(track)}
          className={`min-h-[40px] min-w-[34px] sm:min-w-[38px] flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
            liked
              ? 'text-[#1DB954] hover:bg-white/8'
              : 'text-neutral-400 hover:text-white hover:bg-white/8'
          }`}
          title={liked ? 'Sevimlilardan olish' : 'Sevimlilarga qo‘shish'}
          aria-label={liked ? 'Sevimlilardan olish' : 'Sevimlilarga qo‘shish'}
        >
          <Heart size={15} fill={liked ? 'currentColor' : 'none'} />
        </button>

        <button
          onClick={() => addToQueue(track)}
          className="hidden sm:flex min-h-[40px] min-w-[38px] items-center justify-center rounded-lg text-neutral-400 hover:text-white hover:bg-white/8 transition-colors cursor-pointer"
          title="Navbatga qo‘shish"
          aria-label="Navbatga qo‘shish"
        >
          <ListEnd size={16} />
        </button>

        <button
          onClick={() => setPlaylistModalTrack(track)}
          className="min-h-[40px] min-w-[34px] sm:min-w-[38px] flex items-center justify-center rounded-lg text-neutral-400 hover:text-white hover:bg-white/8 transition-colors cursor-pointer"
          title="Pleylistga qo‘shish"
          aria-label="Pleylistga qo‘shish"
        >
          <ListPlus size={15} />
        </button>

        {canDownload && (
          <button
            onClick={() => downloadTrack(track)}
            disabled={isDownloading}
            className="min-h-[40px] min-w-[34px] sm:min-w-[38px] flex items-center justify-center rounded-lg text-neutral-400 hover:text-[#1DB954] hover:bg-white/8 transition-colors cursor-pointer disabled:opacity-50"
            title="Yuklab olish"
            aria-label="Qurilmaga yuklab olish"
          >
            {isDownloading ? (
              <Loader2 size={15} className="animate-spin text-[#1DB954]" />
            ) : (
              <Download size={15} />
            )}
          </button>
        )}

        {onRemove && (
          <button
            onClick={onRemove}
            className="min-h-[40px] min-w-[34px] sm:min-w-[38px] flex items-center justify-center rounded-lg text-neutral-400 hover:text-red-400 hover:bg-white/8 transition-colors cursor-pointer"
            title={removeLabel}
            aria-label={removeLabel}
          >
            <Trash2 size={15} />
          </button>
        )}
      </div>
    </div>
  );
};

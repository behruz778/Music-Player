import React from 'react';
import { ArrowDown, ArrowUp, ListMusic, Play, Trash2, X } from 'lucide-react';
import { useUnifiedPlayer } from '../context/UnifiedPlayerContext';
import { formatTime, getSourceLabel } from '../utils/format';
import { TrackArtwork } from './TrackArtwork';

export const QueueDrawer: React.FC = () => {
  const {
    isQueueOpen,
    setIsQueueOpen,
    queue,
    currentIndex,
    currentTrack,
    isPlaying,
    jumpToQueueIndex,
    removeFromQueue,
    reorderQueue,
    clearQueue,
  } = useUnifiedPlayer();

  if (!isQueueOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-xs"
        onClick={() => setIsQueueOpen(false)}
      />

      <aside className="relative z-10 w-full max-w-md h-full bg-[#141414] border-l border-white/10 flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/8">
          <div>
            <h2 className="text-base font-bold font-display text-white">Ijro navbati</h2>
            <p className="text-xs text-neutral-400 mt-0.5">
              {queue.length} ta trek · Barcha manbalar birgalikda
            </p>
          </div>
          <div className="flex items-center gap-1">
            {queue.length > 0 && (
              <button
                onClick={clearQueue}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-neutral-400 hover:text-red-400 hover:bg-white/5 transition-colors cursor-pointer"
              >
                Tozalash
              </button>
            )}
            <button
              onClick={() => setIsQueueOpen(false)}
              className="p-2 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Navbatni yopish"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 pb-24">
          {queue.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-white/5 mx-auto flex items-center justify-center text-neutral-500">
                <ListMusic size={22} />
              </div>
              <p className="text-sm font-medium text-neutral-300">Navbat hozircha bo‘sh</p>
              <p className="text-xs text-neutral-500 max-w-xs mx-auto">
                Mahalliy MP3, onlayn musiqa yoki YouTube treklarini navbatga qo‘shib uzluksiz
                tinglang.
              </p>
            </div>
          ) : (
            <>
              {currentTrack && (
                <div className="space-y-2">
                  <p className="text-xs font-medium text-neutral-400 px-1">Hozir ijro etilmoqda</p>
                  <div className="flex items-center gap-3 p-3 rounded-xl bg-[#1DB954]/12 border border-[#1DB954]/25">
                    <TrackArtwork
                      src={currentTrack.artwork}
                      alt={currentTrack.title}
                      source={currentTrack.source}
                      className="w-12 h-12 rounded-lg"
                      iconSize={20}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[#1DB954] truncate">
                        {currentTrack.title}
                      </p>
                      <p className="text-xs text-neutral-300 truncate mt-0.5">
                        {currentTrack.artist} · {getSourceLabel(currentTrack.source)}
                      </p>
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-neutral-300">
                      {isPlaying ? 'Ijroda' : 'Pauza'}
                    </span>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <p className="text-xs font-medium text-neutral-400 px-1">
                  Navbatdagi barcha treklar
                </p>
                <div className="space-y-1">
                  {queue.map((track, idx) => {
                    const isCurrent = idx === currentIndex;
                    return (
                      <div
                        key={`${track.id}-${idx}`}
                        className={`group flex items-center gap-2.5 p-2 rounded-xl transition-colors ${
                          isCurrent
                            ? 'bg-white/8'
                            : 'hover:bg-white/6'
                        }`}
                      >
                        <button
                          onClick={() => jumpToQueueIndex(idx)}
                          className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <div className="relative shrink-0">
                            <TrackArtwork
                              src={track.artwork}
                              alt={track.title}
                              source={track.source}
                              className="w-10 h-10 rounded-lg"
                              iconSize={16}
                            />
                            <span className="absolute inset-0 bg-black/50 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                              <Play size={14} fill="currentColor" />
                            </span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <p
                              className={`text-sm font-medium truncate ${
                                isCurrent ? 'text-[#1DB954]' : 'text-white'
                              }`}
                            >
                              {track.title}
                            </p>
                            <p className="text-xs text-neutral-400 truncate">
                              {track.artist} · {getSourceLabel(track.source)}
                              {track.duration > 0 ? ` · ${formatTime(track.duration)}` : ''}
                            </p>
                          </div>
                        </button>

                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            onClick={() => reorderQueue(idx, idx - 1)}
                            disabled={idx === 0}
                            className="p-1.5 rounded-lg text-neutral-500 hover:text-white disabled:opacity-20 transition-colors cursor-pointer"
                            title="Yuqoriga"
                            aria-label="Yuqoriga ko‘tarish"
                          >
                            <ArrowUp size={14} />
                          </button>
                          <button
                            onClick={() => reorderQueue(idx, idx + 1)}
                            disabled={idx === queue.length - 1}
                            className="p-1.5 rounded-lg text-neutral-500 hover:text-white disabled:opacity-20 transition-colors cursor-pointer"
                            title="Pastga"
                            aria-label="Pastga tushirish"
                          >
                            <ArrowDown size={14} />
                          </button>
                          <button
                            onClick={() => removeFromQueue(idx)}
                            className="p-1.5 rounded-lg text-neutral-500 hover:text-red-400 transition-colors cursor-pointer"
                            title="Olib tashlash"
                            aria-label="Navbatdan olib tashlash"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </aside>
    </div>
  );
};

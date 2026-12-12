import React, { useState } from 'react';
import { ArrowDown, ArrowUp, GripVertical, ListMusic, Trash2, X } from 'lucide-react';
import { useUnifiedPlayer } from '../context/UnifiedPlayerContext';
import { formatTime } from '../utils/format';
import { TrackArtwork } from './TrackArtwork';

export const QueueDrawer: React.FC = () => {
  const {
    queue,
    currentIndex,
    isQueueOpen,
    setIsQueueOpen,
    jumpToQueueIndex,
    removeFromQueue,
    reorderQueue,
    clearQueue,
  } = useUnifiedPlayer();

  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);

  if (!isQueueOpen) return null;

  return (
    <div className="fixed inset-0 z-[68] flex justify-end">
      <div
        className="absolute inset-0 bg-black/65"
        onClick={() => setIsQueueOpen(false)}
      />

      <aside className="relative z-10 w-full max-w-md h-full liquid-glass-strong border-l border-white/[0.12] flex flex-col animate-spring-in">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#FF9F0A]/15 text-[#FF9F0A] flex items-center justify-center">
              <ListMusic size={18} />
            </div>
            <div>
              <h2 className="text-sm font-bold font-display text-white">Ijro navbati</h2>
              <p className="text-[11px] text-neutral-400">
                {queue.length} ta trek · Sudrab tartiblang
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {queue.length > 0 && (
              <button
                type="button"
                onClick={clearQueue}
                className="px-3 py-1.5 rounded-full bg-white/[0.07] hover:bg-red-500/20 text-xs font-medium text-neutral-300 hover:text-red-300 transition-colors cursor-pointer"
              >
                Tozalash
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsQueueOpen(false)}
              className="w-9 h-9 rounded-full bg-white/[0.07] hover:bg-white/[0.14] flex items-center justify-center text-neutral-300 hover:text-white cursor-pointer"
              aria-label="Navbatni yopish"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Draggable Queue List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-1.5 pb-24">
          {queue.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-6 py-16">
              <div className="w-14 h-14 rounded-3xl bg-white/[0.05] flex items-center justify-center text-neutral-500 mb-3">
                <ListMusic size={26} />
              </div>
              <p className="text-sm font-semibold text-white">Navbat hozircha bo‘sh</p>
              <p className="text-xs text-neutral-400 mt-1">
                Istalgan trekni ijro eting yoki menyudan «Navbatga qo‘shish»ni tanlang.
              </p>
            </div>
          ) : (
            queue.map((track, idx) => {
              const isActive = idx === currentIndex;
              const isDropTarget = overIdx === idx && dragIdx !== null && dragIdx !== idx;
              return (
                <div
                  key={`${track.id}-${idx}`}
                  draggable
                  onDragStart={() => setDragIdx(idx)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (overIdx !== idx) setOverIdx(idx);
                  }}
                  onDrop={() => {
                    if (dragIdx !== null && dragIdx !== idx) {
                      reorderQueue(dragIdx, idx);
                    }
                    setDragIdx(null);
                    setOverIdx(null);
                  }}
                  onDragEnd={() => {
                    setDragIdx(null);
                    setOverIdx(null);
                  }}
                  className={`flex items-center gap-2.5 p-2 rounded-2xl border transition-colors ${
                    isDropTarget
                      ? 'border-[#FF9F0A] bg-[#FF9F0A]/15'
                      : isActive
                      ? 'bg-[#FF9F0A]/[0.12] border-[#FF9F0A]/30'
                      : 'bg-white/[0.03] border-white/[0.05] hover:bg-white/[0.07]'
                  }`}
                >
                  <div className="text-neutral-500 cursor-grab active:cursor-grabbing px-0.5 shrink-0">
                    <GripVertical size={15} />
                  </div>

                  <button
                    type="button"
                    onClick={() => jumpToQueueIndex(idx)}
                    className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <TrackArtwork
                      src={track.artwork}
                      alt={track.title}
                      className="w-10 h-10 rounded-xl shrink-0"
                      iconSize={15}
                    />
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-xs font-semibold truncate ${
                          isActive ? 'text-[#FF9F0A]' : 'text-white'
                        }`}
                      >
                        {track.title}
                      </p>
                      <p className="text-[11px] text-neutral-400 truncate">
                        {track.artist} · {formatTime(track.duration)}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => reorderQueue(idx, idx - 1)}
                      disabled={idx === 0}
                      className="w-7 h-7 rounded-full flex items-center justify-center text-neutral-400 hover:text-white hover:bg-white/10 disabled:opacity-25 cursor-pointer"
                      aria-label="Yuqoriga surish"
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => reorderQueue(idx, idx + 1)}
                      disabled={idx === queue.length - 1}
                      className="w-7 h-7 rounded-full flex items-center justify-center text-neutral-400 hover:text-white hover:bg-white/10 disabled:opacity-25 cursor-pointer"
                      aria-label="Pastga surish"
                    >
                      <ArrowDown size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeFromQueue(idx)}
                      className="w-7 h-7 rounded-full flex items-center justify-center text-neutral-400 hover:text-red-400 hover:bg-red-500/15 cursor-pointer"
                      aria-label="Navbatdan olib tashlash"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
};

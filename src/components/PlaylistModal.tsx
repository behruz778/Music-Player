import React, { useRef, useState } from 'react';
import { Check, ListMusic, Plus, X } from 'lucide-react';
import { useUnifiedPlayer } from '../context/UnifiedPlayerContext';
import { useSwipeDismiss } from '../hooks/useSwipeDismiss';
import { TrackArtwork } from './TrackArtwork';

export const PlaylistModal: React.FC = () => {
  const {
    playlistModalTrack,
    setPlaylistModalTrack,
    playlists,
    addTrackToPlaylist,
    createPlaylist,
  } = useUnifiedPlayer();

  const [newName, setNewName] = useState('');
  const listScrollRef = useRef<HTMLDivElement | null>(null);

  const { dragStyle, backdropOpacity, bindSwipeHandlers, bindHandleHandlers } = useSwipeDismiss({
    enabled: Boolean(playlistModalTrack),
    scrollRef: listScrollRef,
    onSwipeDown: () => setPlaylistModalTrack(null),
    onSwipeBack: () => setPlaylistModalTrack(null),
  });

  if (!playlistModalTrack) return null;

  const handleCreateAndAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    createPlaylist(newName.trim(), '', playlistModalTrack);
    setNewName('');
    setPlaylistModalTrack(null);
  };

  return (
    <div
      className="fixed inset-0 z-[72] flex items-end sm:items-center justify-center sm:p-4"
      onClick={() => setPlaylistModalTrack(null)}
    >
      <div
        style={{ opacity: backdropOpacity }}
        className="absolute inset-0 bg-black/70 backdrop-blur-xs transition-opacity"
        aria-hidden="true"
      />

      <div
        {...bindSwipeHandlers}
        style={dragStyle}
        className="relative z-10 w-full max-w-md rounded-t-3xl sm:rounded-3xl liquid-glass-strong p-5 safe-bottom-pad space-y-4 animate-sheet-up sm:animate-spring-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          {...bindHandleHandlers}
          className="sm:hidden -mt-2 pb-1 flex justify-center touch-none cursor-grab"
        >
          <span className="w-10 h-1.5 rounded-full bg-white/25" />
        </div>

        <div {...bindHandleHandlers} className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <TrackArtwork
              src={playlistModalTrack.artwork}
              alt={playlistModalTrack.title}
              className="w-11 h-11 rounded-xl shrink-0"
              iconSize={16}
            />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[#FF9F0A]">Pleylistga qo‘shish</p>
              <h3 className="text-sm font-bold text-white truncate">{playlistModalTrack.title}</h3>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setPlaylistModalTrack(null)}
            className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-full bg-white/[0.08] hover:bg-white/[0.16] flex items-center justify-center text-neutral-200 hover:text-white cursor-pointer shrink-0"
            aria-label="Yopish"
          >
            <X size={20} />
          </button>
        </div>

        {/* Create new playlist inline */}
        <form onSubmit={handleCreateAndAdd} className="flex items-center gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Yangi pleylist nomi..."
            className="flex-1 px-3.5 py-2.5 rounded-2xl bg-[#0A0A0C] border border-white/[0.12] text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#FF9F0A]"
          />
          <button
            type="submit"
            disabled={!newName.trim()}
            className="inline-flex items-center gap-1 px-3.5 py-2.5 rounded-2xl bg-[#FF9F0A] text-black text-xs font-bold disabled:opacity-40 cursor-pointer shrink-0"
          >
            <Plus size={14} /> Yaratish
          </button>
        </form>

        {/* Existing playlists */}
        <div ref={listScrollRef} className="max-h-60 overflow-y-auto space-y-1.5 pr-0.5">
          {playlists.map((pl) => {
            const exists = pl.tracks.some((t) => t.id === playlistModalTrack.id);
            return (
              <button
                key={pl.id}
                type="button"
                onClick={() => {
                  addTrackToPlaylist(pl.id, playlistModalTrack);
                  setPlaylistModalTrack(null);
                }}
                className="w-full flex items-center justify-between gap-3 p-2.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.06] text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-white/[0.07] flex items-center justify-center text-[#FF9F0A] shrink-0">
                    <ListMusic size={16} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">{pl.name}</p>
                    <p className="text-[11px] text-neutral-400">{pl.tracks.length} ta trek</p>
                  </div>
                </div>
                {exists ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#FF9F0A] shrink-0">
                    <Check size={14} /> Mavjud
                  </span>
                ) : (
                  <Plus size={16} className="text-neutral-400 shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

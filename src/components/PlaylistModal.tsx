import React, { useState } from 'react';
import { Check, ListMusic, Plus, X } from 'lucide-react';
import { useUnifiedPlayer } from '../context/UnifiedPlayerContext';
import { getSourceLabel } from '../utils/format';
import { TrackArtwork } from './TrackArtwork';

export const PlaylistModal: React.FC = () => {
  const {
    playlistModalTrack,
    setPlaylistModalTrack,
    playlists,
    addTrackToPlaylist,
    createPlaylist,
  } = useUnifiedPlayer();

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');

  if (!playlistModalTrack) return null;

  const handleCreateAndAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    createPlaylist(newName.trim(), newDescription.trim(), playlistModalTrack);
    setNewName('');
    setNewDescription('');
    setShowCreateForm(false);
    setPlaylistModalTrack(null);
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Pleylistga qo‘shish"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#181818] border border-white/10 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/8">
          <h2 className="text-base font-bold font-display text-white">Pleylistga qo‘shish</h2>
          <button
            onClick={() => setPlaylistModalTrack(null)}
            className="p-2 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Yopish"
          >
            <X size={18} />
          </button>
        </div>

        {/* Selected Track Summary */}
        <div className="px-5 py-3.5 bg-white/[0.03] border-b border-white/6 flex items-center gap-3">
          <TrackArtwork
            src={playlistModalTrack.artwork}
            alt={playlistModalTrack.title}
            source={playlistModalTrack.source}
            className="w-11 h-11 rounded-lg"
            iconSize={18}
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-white truncate">{playlistModalTrack.title}</p>
            <p className="text-xs text-neutral-400 truncate mt-0.5">
              {playlistModalTrack.artist} · {getSourceLabel(playlistModalTrack.source)}
            </p>
          </div>
        </div>

        <div className="p-5 space-y-4 max-h-[60vh] overflow-y-auto">
          {!showCreateForm ? (
            <button
              onClick={() => setShowCreateForm(true)}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-white/8 hover:bg-white/12 text-sm font-medium text-white transition-colors cursor-pointer"
            >
              <Plus size={16} className="text-[#1DB954]" />
              Yangi pleylist yaratish
            </button>
          ) : (
            <form onSubmit={handleCreateAndAdd} className="space-y-3 p-3.5 rounded-xl bg-white/5 border border-white/8">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Pleylist nomi (masalan: Yo‘l musiqasi)"
                autoFocus
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#121212] border border-white/12 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#1DB954]"
              />
              <input
                type="text"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="Qisqa tavsif (ixtiyoriy)"
                className="w-full px-3.5 py-2 rounded-lg bg-[#121212] border border-white/12 text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#1DB954]"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="px-3 py-1.5 rounded-lg text-xs text-neutral-400 hover:text-white cursor-pointer"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={!newName.trim()}
                  className="px-4 py-1.5 rounded-lg bg-[#1DB954] text-black text-xs font-semibold hover:bg-[#1ED760] disabled:opacity-40 transition-colors cursor-pointer"
                >
                  Yaratish va qo‘shish
                </button>
              </div>
            </form>
          )}

          {/* Existing Playlists */}
          <div className="space-y-1.5">
            {playlists.length === 0 ? (
              <p className="text-center text-xs text-neutral-500 py-4">
                Hali pleylist yaratilmagan. Yuqoridagi tugma orqali birinchisini yarating.
              </p>
            ) : (
              playlists.map((pl) => {
                const alreadyIn = pl.tracks.some((t) => t.id === playlistModalTrack.id);
                return (
                  <button
                    key={pl.id}
                    onClick={() => {
                      addTrackToPlaylist(pl.id, playlistModalTrack);
                      setPlaylistModalTrack(null);
                    }}
                    className="w-full flex items-center justify-between gap-3 p-2.5 rounded-xl hover:bg-white/8 transition-colors text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-lg overflow-hidden bg-white/6 flex items-center justify-center shrink-0">
                        {pl.coverArt ? (
                          <img
                            src={pl.coverArt}
                            alt={pl.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <ListMusic size={18} className="text-neutral-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white truncate">{pl.name}</p>
                        <p className="text-xs text-neutral-400">
                          {pl.tracks.length} ta trek
                        </p>
                      </div>
                    </div>
                    {alreadyIn ? (
                      <span className="text-xs font-medium text-[#1DB954] inline-flex items-center gap-1 shrink-0">
                        <Check size={14} /> Qo‘shilgan
                      </span>
                    ) : (
                      <Plus size={16} className="text-neutral-400 shrink-0" />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

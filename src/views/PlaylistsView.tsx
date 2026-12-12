import React, { useState } from 'react';
import { Clock, Heart, ListMusic, Play, Plus, Shuffle } from 'lucide-react';
import { useUnifiedPlayer } from '../context/UnifiedPlayerContext';
import { TrackArtwork } from '../components/TrackArtwork';

interface PlaylistsViewProps {
  onOpenPlaylist: (playlistId: string) => void;
}

export const PlaylistsView: React.FC<PlaylistsViewProps> = ({ onOpenPlaylist }) => {
  const {
    playlists,
    createPlaylist,
    likedTracks,
    watchLater,
    playQueue,
    openVideoPlayer,
    showToast,
  } = useUnifiedPlayer();

  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const pl = createPlaylist(name.trim(), desc.trim());
    setName('');
    setDesc('');
    setShowCreate(false);
    onOpenPlaylist(pl.id);
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header (Universal Safe-Area Support) */}
      <header className="sticky top-0 z-30 -mx-4 sm:-mx-6 px-4 sm:px-6 safe-header pb-3 bg-[#0A0A0C]/92 backdrop-blur-xl border-b border-white/[0.07] flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-3xl font-extrabold font-display text-white tracking-tight truncate">
            Pleylistlar
          </h1>
          <p className="text-xs text-neutral-400 mt-0.5 truncate">
            {playlists.length} ta to‘plam · Mahalliy, Onlayn va YouTube
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate((prev) => !prev)}
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-full bg-[#FF9F0A] hover:bg-[#FFB340] text-black text-xs font-bold shadow-lg shadow-[#FF9F0A]/25 active:scale-95 transition-all cursor-pointer shrink-0"
        >
          <Plus size={16} strokeWidth={2.5} />
          <span>Yangi pleylist</span>
        </button>
      </header>

      {/* Inline Create Playlist Form */}
      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="rounded-3xl liquid-glass p-4 sm:p-5 space-y-3 animate-spring-in"
        >
          <h2 className="text-sm font-bold text-white">Yangi pleylist yaratish</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Pleylist nomi..."
              autoFocus
              className="px-4 py-2.5 rounded-2xl bg-[#0A0A0C] border border-white/[0.12] text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#FF9F0A]"
            />
            <input
              type="text"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="Qisqacha tavsif (ixtiyoriy)..."
              className="px-4 py-2.5 rounded-2xl bg-[#0A0A0C] border border-white/[0.12] text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#FF9F0A]"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="px-5 py-2 rounded-full bg-[#FF9F0A] text-black text-xs font-bold cursor-pointer"
            >
              Saqlash
            </button>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 rounded-full bg-white/[0.08] text-neutral-300 text-xs font-medium cursor-pointer"
            >
              Bekor qilish
            </button>
          </div>
        </form>
      )}

      {/* Smart Collections: Sevimlilar + Keyinroq ko'rish */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="rounded-3xl bg-gradient-to-br from-[#FF9F0A]/22 via-[#151519] to-[#121215] border border-[#FF9F0A]/25 p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-[#FF9F0A] text-black flex items-center justify-center shrink-0 shadow-lg shadow-[#FF9F0A]/30">
              <Heart size={22} fill="currentColor" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold font-display text-white">Sevimli treklar</h2>
              <p className="text-xs text-neutral-300 mt-0.5">{likedTracks.length} ta qo‘shiq</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (likedTracks.length > 0) playQueue(likedTracks, 0, true);
                else showToast('Sevimlilar ro‘yxati bo‘sh', 'info');
              }}
              className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
              title="Aralashtirib ijro"
            >
              <Shuffle size={15} />
            </button>
            <button
              type="button"
              onClick={() => {
                if (likedTracks.length > 0) playQueue(likedTracks, 0);
                else showToast('Sevimlilar ro‘yxati bo‘sh', 'info');
              }}
              className="w-10 h-10 rounded-full bg-[#FF9F0A] text-black flex items-center justify-center shadow-md cursor-pointer"
              title="Ijro etish"
            >
              <Play size={16} fill="currentColor" className="ml-0.5" />
            </button>
          </div>
        </div>

        <div className="rounded-3xl bg-gradient-to-br from-[#FF2D55]/22 via-[#151519] to-[#121215] border border-[#FF2D55]/25 p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-[#FF2D55] text-white flex items-center justify-center shrink-0 shadow-lg shadow-[#FF2D55]/30">
              <Clock size={22} />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold font-display text-white">Keyinroq ko‘rish</h2>
              <p className="text-xs text-neutral-300 mt-0.5">{watchLater.length} ta video</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (watchLater.length > 0) openVideoPlayer(watchLater[0], watchLater);
              else showToast('Keyinroq ko‘rish ro‘yxati bo‘sh', 'info');
            }}
            className="w-10 h-10 rounded-full bg-[#FF2D55] text-white flex items-center justify-center shadow-md shrink-0 cursor-pointer"
            title="Ko‘rishni boshlash"
          >
            <Play size={16} fill="currentColor" className="ml-0.5" />
          </button>
        </div>
      </section>

      {/* User & Curated Playlists Grid */}
      <section className="space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold text-neutral-400 uppercase tracking-wider">
          <ListMusic size={14} className="text-[#FF9F0A]" />
          <span>Mening pleylistlarim</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {playlists.map((pl) => (
            <div
              key={pl.id}
              onClick={() => onOpenPlaylist(pl.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenPlaylist(pl.id);
                }
              }}
              className="group rounded-2xl bg-[#121215] border border-white/[0.08] hover:border-white/[0.18] p-3.5 transition-all cursor-pointer space-y-3"
            >
              <div className="relative aspect-square rounded-xl overflow-hidden bg-[#1A1A1F]">
                <TrackArtwork
                  src={pl.coverArt || pl.tracks[0]?.artwork}
                  alt={pl.name}
                  className="w-full h-full rounded-none group-hover:scale-105 transition-transform duration-300"
                  iconSize={32}
                />
                {pl.tracks.length > 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      playQueue(pl.tracks, 0);
                    }}
                    className="absolute bottom-2.5 right-2.5 w-10 h-10 rounded-full bg-[#FF9F0A] text-black flex items-center justify-center shadow-xl opacity-0 group-hover:opacity-100 translate-y-1 group-hover:translate-y-0 transition-all cursor-pointer"
                    aria-label={`${pl.name} pleylistini ijro etish`}
                  >
                    <Play size={16} fill="currentColor" className="ml-0.5" />
                  </button>
                )}
              </div>

              <div className="min-w-0">
                <p className="text-sm font-bold text-white truncate">{pl.name}</p>
                <p className="text-[11.5px] text-neutral-400 line-clamp-2 mt-0.5">
                  {pl.description || `${pl.tracks.length} ta trek`}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

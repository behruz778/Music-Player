import React, { useRef, useState } from 'react';
import {
  Clock,
  Disc3,
  Heart,
  ListMusic,
  Play,
  Plus,
  Shuffle,
  Trash2,
  Upload,
} from 'lucide-react';
import { useUnifiedPlayer } from '../context/UnifiedPlayerContext';
import { LibrarySubTab } from '../types/media';
import { formatFileSize } from '../utils/format';
import { TrackArtwork } from '../components/TrackArtwork';
import { TrackRow } from '../components/TrackRow';

interface LibraryViewProps {
  activeSubTab: LibrarySubTab;
  onChangeSubTab: (sub: LibrarySubTab) => void;
  onOpenPlaylist: (playlistId: string) => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  activeSubTab,
  onChangeSubTab,
  onOpenPlaylist,
}) => {
  const {
    localTracks,
    isLoadingLocal,
    uploadLocalFiles,
    removeLocalTrack,
    likedTracks,
    history,
    clearHistory,
    playlists,
    createPlaylist,
    deletePlaylist,
    playQueue,
  } = useUnifiedPlayer();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showCreatePlaylist, setShowCreatePlaylist] = useState(false);
  const [playlistName, setPlaylistName] = useState('');
  const [playlistDesc, setPlaylistDesc] = useState('');

  const totalLocalBytes = localTracks.reduce((sum, t) => sum + (t.fileSize || 0), 0);

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    await uploadLocalFiles(files);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.length) {
      await uploadLocalFiles(e.dataTransfer.files);
    }
  };

  const handleCreatePlaylist = (e: React.FormEvent) => {
    e.preventDefault();
    if (!playlistName.trim()) return;
    const created = createPlaylist(playlistName.trim(), playlistDesc.trim());
    setPlaylistName('');
    setPlaylistDesc('');
    setShowCreatePlaylist(false);
    onOpenPlaylist(created.id);
  };

  return (
    <div className="space-y-6 pb-8">
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.m4a,.ogg"
        multiple
        onChange={(e) => {
          handleFilesSelected(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />

      {/* Library Header */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1
            className="font-extrabold font-display text-white"
            style={{ fontSize: 'var(--text-h1)' }}
          >
            Kutubxona
          </h1>
          <p className="text-xs sm:text-sm text-neutral-400 mt-1">
            Pleylistlar, sevimli qo‘shiqlar, mahalliy fayllar va tinglash tarixi
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1DB954] text-black text-xs font-semibold hover:bg-[#1ED760] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload size={15} />
            Audio yuklash
          </button>
          <button
            onClick={() => {
              onChangeSubTab('playlists');
              setShowCreatePlaylist(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1A1A1A] border border-white/10 text-white text-xs font-semibold hover:bg-[#242424] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus size={15} />
            Yangi pleylist
          </button>
        </div>
      </section>

      {/* Sub-navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(
          [
            { id: 'playlists', label: `Pleylistlar (${playlists.length})`, icon: ListMusic },
            { id: 'liked', label: `Sevimlilar (${likedTracks.length})`, icon: Heart },
            { id: 'local', label: `Yuklanganlar (${localTracks.length})`, icon: Disc3 },
            { id: 'history', label: `Tarix (${history.length})`, icon: Clock },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onChangeSubTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-white text-black'
                  : 'bg-[#181818] text-neutral-300 hover:bg-[#242424] hover:text-white'
              }`}
            >
              <Icon size={14} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: PLAYLISTS */}
      {activeSubTab === 'playlists' && (
        <section className="space-y-5">
          {showCreatePlaylist && (
            <form
              onSubmit={handleCreatePlaylist}
              className="rounded-2xl bg-[#181818] border border-white/10 p-5 space-y-3.5 max-w-lg"
            >
              <h2 className="text-base font-bold font-display text-white">
                Yangi aralash pleylist yaratish
              </h2>
              <p className="text-xs text-neutral-400">
                Bitta pleylist ichiga telefon MP3 fayllari, onlayn qo‘shiqlar va YouTube treklarini
                birga joylashtirishingiz mumkin.
              </p>
              <input
                type="text"
                value={playlistName}
                onChange={(e) => setPlaylistName(e.target.value)}
                placeholder="Pleylist nomi"
                autoFocus
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#121212] border border-white/12 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#1DB954]"
              />
              <input
                type="text"
                value={playlistDesc}
                onChange={(e) => setPlaylistDesc(e.target.value)}
                placeholder="Qisqa tavsif (ixtiyoriy)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#121212] border border-white/12 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#1DB954]"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreatePlaylist(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-neutral-400 hover:text-white cursor-pointer"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={!playlistName.trim()}
                  className="px-5 py-2 rounded-xl bg-[#1DB954] text-black text-xs font-semibold hover:bg-[#1ED760] disabled:opacity-40 transition-colors cursor-pointer"
                >
                  Yaratish
                </button>
              </div>
            </form>
          )}

          {playlists.length === 0 ? (
            <div className="rounded-2xl bg-[#181818] border border-white/8 p-10 text-center space-y-3">
              <p className="text-sm font-medium text-neutral-200">Hali pleylistlar yo‘q</p>
              <button
                onClick={() => setShowCreatePlaylist(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1DB954] text-black text-xs font-semibold cursor-pointer"
              >
                <Plus size={15} />
                Birinchi pleylistni yaratish
              </button>
            </div>
          ) : (
            <div className="sado-card-grid">
              {playlists.map((pl) => {
                const sources = Array.from(new Set(pl.tracks.map((t) => t.source)));
                return (
                  <div
                    key={pl.id}
                    onClick={() => onOpenPlaylist(pl.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => e.key === 'Enter' && onOpenPlaylist(pl.id)}
                    className="group rounded-2xl bg-[#181818] hover:bg-[#222222] transition-colors p-4 flex flex-col justify-between gap-3 cursor-pointer"
                  >
                    <div>
                      <div className="relative aspect-square rounded-xl overflow-hidden mb-3 bg-[#121212]">
                        <TrackArtwork
                          src={pl.coverArt || pl.tracks[0]?.artwork}
                          alt={pl.name}
                          className="w-full h-full rounded-xl"
                          iconSize={40}
                        />
                        {pl.tracks.length > 0 && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              playQueue(pl.tracks, 0);
                            }}
                            className="absolute bottom-3 right-3 w-11 h-11 rounded-full bg-[#1DB954] text-black flex items-center justify-center shadow-xl opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all cursor-pointer"
                            aria-label={`${pl.name} ijro etish`}
                          >
                            <Play size={18} fill="currentColor" className="ml-0.5" />
                          </button>
                        )}
                      </div>
                      <h3 className="text-sm font-bold text-white truncate">{pl.name}</h3>
                      {pl.description && (
                        <p className="text-xs text-neutral-400 line-clamp-2 mt-1">
                          {pl.description}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-white/6">
                      <span className="text-xs text-neutral-400">
                        {pl.tracks.length} ta trek
                        {sources.length > 1 ? ' · Aralash' : ''}
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          deletePlaylist(pl.id);
                        }}
                        className="p-1.5 rounded-lg text-neutral-500 hover:text-red-400 hover:bg-white/8 transition-colors cursor-pointer"
                        title="Pleylistni o‘chirish"
                        aria-label="Pleylistni o‘chirish"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: LIKED SONGS */}
      {activeSubTab === 'liked' && (
        <section className="space-y-4">
          {likedTracks.length > 0 && (
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={() => playQueue(likedTracks, 0)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1DB954] text-black text-xs font-semibold hover:bg-[#1ED760] transition-colors cursor-pointer"
              >
                <Play size={15} fill="currentColor" />
                Barchasini ijro etish
              </button>
              <button
                onClick={() => playQueue(likedTracks, 0, true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 text-white text-xs font-medium hover:bg-white/15 transition-colors cursor-pointer"
              >
                <Shuffle size={15} />
                Aralashtirib ijro
              </button>
            </div>
          )}

          {likedTracks.length === 0 ? (
            <div className="rounded-2xl bg-[#181818] border border-white/8 p-10 text-center space-y-2">
              <Heart size={28} className="mx-auto text-neutral-500" />
              <p className="text-sm font-medium text-neutral-200">Sevimli treklar hozircha yo‘q</p>
              <p className="text-xs text-neutral-400 max-w-sm mx-auto">
                Istalgan mahalliy, onlayn yoki YouTube trekida yurakcha belgisini bosing — ular shu
                yerda jamlanadi.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#161616] border border-white/6 p-2 divide-y divide-white/[0.04]">
              {likedTracks.map((track, idx) => (
                <TrackRow
                  key={track.id}
                  track={track}
                  index={idx}
                  contextList={likedTracks}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: LOCAL FILES (IndexedDB) */}
      {activeSubTab === 'local' && (
        <section className="space-y-5">
          {/* Drag & Drop Upload Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && fileInputRef.current?.click()}
            className={`rounded-2xl border-2 border-dashed p-7 text-center transition-colors cursor-pointer ${
              isDragging
                ? 'border-[#1DB954] bg-[#1DB954]/10'
                : 'border-white/14 bg-[#161616] hover:border-white/25 hover:bg-[#1A1A1A]'
            }`}
          >
            <div className="w-12 h-12 rounded-2xl bg-[#1DB954]/15 text-[#1DB954] mx-auto flex items-center justify-center mb-3">
              <Upload size={22} />
            </div>
            <p className="text-sm font-semibold text-white">
              Qurilmangizdan audio fayllarni yuklang
            </p>
            <p className="text-xs text-neutral-400 mt-1">
              MP3, WAV, M4A, OGG formatlari · Sahifa yangilanganda ham IndexedDB da saqlanib qoladi
            </p>
          </div>

          {localTracks.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <button
                  onClick={() => playQueue(localTracks, 0)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1DB954] text-black text-xs font-semibold hover:bg-[#1ED760] transition-colors cursor-pointer"
                >
                  <Play size={15} fill="currentColor" />
                  Barchasini ijro etish
                </button>
                <button
                  onClick={() => playQueue(localTracks, 0, true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 text-white text-xs font-medium hover:bg-white/15 transition-colors cursor-pointer"
                >
                  <Shuffle size={15} />
                  Aralashtirish
                </button>
              </div>
              <p className="text-xs font-mono tabular-nums text-neutral-400">
                {localTracks.length} ta fayl · {formatFileSize(totalLocalBytes)}
              </p>
            </div>
          )}

          {isLoadingLocal ? (
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-16 rounded-xl bg-[#181818] animate-pulse" />
              ))}
            </div>
          ) : localTracks.length === 0 ? (
            <p className="text-center text-xs text-neutral-500 py-4">
              Hali mahalliy fayllar yuklanmagan. Yuqoridagi maydonga audio fayl tashlang yoki tanlang.
            </p>
          ) : (
            <div className="rounded-2xl bg-[#161616] border border-white/6 p-2 divide-y divide-white/[0.04]">
              {localTracks.map((track, idx) => (
                <TrackRow
                  key={track.id}
                  track={track}
                  index={idx}
                  contextList={localTracks}
                  onRemove={() => removeLocalTrack(track.id)}
                  removeLabel="Qurilma xotirasidan o‘chirish"
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 4: RECENTLY PLAYED HISTORY */}
      {activeSubTab === 'history' && (
        <section className="space-y-4">
          {history.length > 0 && (
            <div className="flex items-center justify-between gap-3">
              <button
                onClick={() => playQueue(history, 0)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1DB954] text-black text-xs font-semibold hover:bg-[#1ED760] transition-colors cursor-pointer"
              >
                <Play size={15} fill="currentColor" />
                Tarixni ijro etish
              </button>
              <button
                onClick={clearHistory}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-400 hover:text-red-400 transition-colors cursor-pointer"
              >
                <Trash2 size={14} />
                Tarixni tozalash
              </button>
            </div>
          )}

          {history.length === 0 ? (
            <div className="rounded-2xl bg-[#181818] border border-white/8 p-10 text-center space-y-2">
              <Clock size={28} className="mx-auto text-neutral-500" />
              <p className="text-sm font-medium text-neutral-200">Tinglash tarixi bo‘sh</p>
              <p className="text-xs text-neutral-400">
                Siz tinglagan barcha mahalliy, onlayn va YouTube treklari shu yerda saqlanadi.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#161616] border border-white/6 p-2 divide-y divide-white/[0.04]">
              {history.map((track, idx) => (
                <TrackRow
                  key={`${track.id}-${idx}`}
                  track={track}
                  index={idx}
                  contextList={history}
                />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};

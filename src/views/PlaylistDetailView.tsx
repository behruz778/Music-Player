import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Edit3,
  Play,
  Search,
  Shuffle,
  Trash2,
  Upload,
} from 'lucide-react';
import { useUnifiedPlayer } from '../context/UnifiedPlayerContext';
import { NavTab } from '../types/media';
import { getSourceLabel } from '../utils/format';
import { TrackArtwork } from '../components/TrackArtwork';
import { TrackRow } from '../components/TrackRow';

interface PlaylistDetailViewProps {
  playlistId: string;
  onBack: () => void;
  onNavigate: (tab: NavTab) => void;
}

export const PlaylistDetailView: React.FC<PlaylistDetailViewProps> = ({
  playlistId,
  onBack,
  onNavigate,
}) => {
  const {
    playlists,
    playQueue,
    renamePlaylist,
    deletePlaylist,
    removeTrackFromPlaylist,
    uploadLocalFiles,
    addTrackToPlaylist,
  } = useUnifiedPlayer();

  const playlist = playlists.find((pl) => pl.id === playlistId);
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(playlist?.name || '');
  const [editDesc, setEditDesc] = useState(playlist?.description || '');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!playlist) {
    return (
      <div className="py-16 text-center space-y-4">
        <p className="text-base font-semibold text-white">Pleylist topilmadi</p>
        <button
          onClick={onBack}
          className="px-4 py-2 rounded-xl bg-white/10 text-xs font-medium text-white hover:bg-white/15 cursor-pointer"
        >
          Kutubxonaga qaytish
        </button>
      </div>
    );
  }

  const uniqueSources = Array.from(new Set(playlist.tracks.map((t) => getSourceLabel(t.source))));

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) return;
    renamePlaylist(playlist.id, editName.trim(), editDesc.trim());
    setIsEditing(false);
  };

  const handleUploadDirectlyToPlaylist = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const saved = await uploadLocalFiles(files);
    for (const track of saved) {
      addTrackToPlaylist(playlist.id, track);
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-6 pb-8">
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.m4a,.ogg"
        multiple
        onChange={handleUploadDirectlyToPlaylist}
        className="hidden"
      />

      <button
        onClick={onBack}
        className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-400 hover:text-white transition-colors cursor-pointer"
      >
        <ArrowLeft size={16} />
        Kutubxonaga qaytish
      </button>

      {/* Playlist Header */}
      <section className="rounded-2xl bg-gradient-to-b from-[#232323] to-[#141414] border border-white/8 p-5 sm:p-7 flex flex-col sm:flex-row items-start sm:items-end gap-6">
        <TrackArtwork
          src={playlist.coverArt || playlist.tracks[0]?.artwork}
          alt={playlist.name}
          className="w-36 h-36 sm:w-44 sm:h-44 rounded-xl shadow-2xl shadow-black/60"
          iconSize={48}
        />

        <div className="flex-1 min-w-0 space-y-3 w-full">
          {isEditing ? (
            <form onSubmit={handleSaveEdit} className="space-y-2.5 max-w-md">
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                autoFocus
                className="w-full px-3.5 py-2 rounded-xl bg-[#121212] border border-white/15 text-base font-bold text-white focus:outline-none focus:border-[#1DB954]"
              />
              <input
                type="text"
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                placeholder="Tavsif"
                className="w-full px-3.5 py-2 rounded-xl bg-[#121212] border border-white/15 text-xs text-white focus:outline-none focus:border-[#1DB954]"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#1DB954] text-black text-xs font-semibold cursor-pointer"
                >
                  <Check size={14} /> Saqlash
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-3 py-1.5 rounded-lg text-xs text-neutral-400 hover:text-white cursor-pointer"
                >
                  Bekor qilish
                </button>
              </div>
            </form>
          ) : (
            <>
              <p className="text-xs font-medium text-neutral-400">
                Pleylist · {playlist.tracks.length} ta trek
                {uniqueSources.length > 0 ? ` · ${uniqueSources.join(', ')}` : ''}
              </p>
              <h1 className="text-2xl sm:text-4xl font-extrabold font-display text-white break-words">
                {playlist.name}
              </h1>
              {playlist.description && (
                <p className="text-sm text-neutral-300 max-w-2xl">{playlist.description}</p>
              )}
            </>
          )}

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <button
              onClick={() => playQueue(playlist.tracks, 0)}
              disabled={playlist.tracks.length === 0}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1DB954] text-black text-xs font-semibold hover:bg-[#1ED760] disabled:opacity-40 transition-colors cursor-pointer"
            >
              <Play size={15} fill="currentColor" />
              Ijro etish
            </button>

            <button
              onClick={() => playQueue(playlist.tracks, 0, true)}
              disabled={playlist.tracks.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 text-white text-xs font-medium hover:bg-white/15 disabled:opacity-40 transition-colors cursor-pointer"
            >
              <Shuffle size={15} />
              Aralashtirish
            </button>

            <button
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/8 text-neutral-200 text-xs font-medium hover:bg-white/14 transition-colors cursor-pointer"
            >
              <Upload size={14} />
              MP3 qo‘shish
            </button>

            <button
              onClick={() => {
                setEditName(playlist.name);
                setEditDesc(playlist.description || '');
                setIsEditing(true);
              }}
              className="p-2.5 rounded-xl bg-white/8 text-neutral-300 hover:text-white hover:bg-white/14 transition-colors cursor-pointer"
              title="Tahrirlash"
              aria-label="Pleylistni tahrirlash"
            >
              <Edit3 size={15} />
            </button>

            <button
              onClick={() => {
                deletePlaylist(playlist.id);
                onBack();
              }}
              className="p-2.5 rounded-xl bg-white/8 text-neutral-300 hover:text-red-400 hover:bg-white/14 transition-colors cursor-pointer"
              title="Pleylistni o‘chirish"
              aria-label="Pleylistni o‘chirish"
            >
              <Trash2 size={15} />
            </button>
          </div>
        </div>
      </section>

      {/* Tracks List */}
      {playlist.tracks.length === 0 ? (
        <div className="rounded-2xl bg-[#161616] border border-white/6 p-10 text-center space-y-4">
          <p className="text-sm font-medium text-neutral-200">Bu pleylist hozircha bo‘sh</p>
          <p className="text-xs text-neutral-400 max-w-md mx-auto">
            Qurilmangizdan MP3 yuklang yoki Qidiruv / YouTube bo‘limlaridan istalgan qo‘shiqni shu
            pleylistga qo‘shing.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1DB954] text-black text-xs font-semibold cursor-pointer"
            >
              <Upload size={14} />
              Mahalliy fayl qo‘shish
            </button>
            <button
              onClick={() => onNavigate('search')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 text-white text-xs font-medium hover:bg-white/15 cursor-pointer"
            >
              <Search size={14} />
              Onlayn trek qidirish
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-[#161616] border border-white/6 p-2 divide-y divide-white/[0.04]">
          {playlist.tracks.map((track, idx) => (
            <TrackRow
              key={`${track.id}-${idx}`}
              track={track}
              index={idx}
              contextList={playlist.tracks}
              onRemove={() => removeTrackFromPlaylist(playlist.id, track.id)}
              removeLabel="Pleylistdan olib tashlash"
            />
          ))}
        </div>
      )}
    </div>
  );
};

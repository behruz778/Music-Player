import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Disc3,
  Heart,
  History,
  ListMusic,
  Loader2,
  MoreHorizontal,
  Music2,
  Play,
  Plus,
  Search,
  Shuffle,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useUnifiedPlayer } from '../context/UnifiedPlayerContext';
import { LibrarySubTab, UnifiedTrack } from '../types/media';
import { fetchUnifiedHomeCharts, searchAllMusicDatabases } from '../services/onlineMusicApi';
import { MAIN_YOUTUBE_TRACKS } from '../services/youtubeApi';
import { TrackArtwork } from '../components/TrackArtwork';
import { TrackRow } from '../components/TrackRow';

interface LibraryViewProps {
  onOpenPlaylist: (playlistId: string) => void;
}

const SUB_TABS: { id: LibrarySubTab; label: string }[] = [
  { id: 'songs', label: 'Qo‘shiqlar' },
  { id: 'playlists', label: 'Pleylistlar' },
  { id: 'recent', label: 'Yaqinda' },
  { id: 'albums', label: 'Albomlar' },
];

export const LibraryView: React.FC<LibraryViewProps> = ({ onOpenPlaylist }) => {
  const {
    localTracks,
    uploadLocalFiles,
    removeLocalTrack,
    likedTracks,
    history,
    clearHistory,
    playlists,
    createPlaylist,
    playQueue,
    showToast,
    eqSettings,
    setIsEqOpen,
  } = useUnifiedPlayer();

  const [subTab, setSubTab] = useState<LibrarySubTab>('songs');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [onlineMatches, setOnlineMatches] = useState<UnifiedTrack[]>([]);
  const [isSearchingOnline, setIsSearchingOnline] = useState(false);

  // Catalog discovery songs merged cleanly so the Library feels alive on first load
  const [catalogSongs, setCatalogSongs] = useState<UnifiedTrack[]>(MAIN_YOUTUBE_TRACKS);

  // Header + menu & options menu
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);
  const [optionsMenuOpen, setOptionsMenuOpen] = useState(false);
  const [creatingPlaylist, setCreatingPlaylist] = useState(false);
  const [newPlName, setNewPlName] = useState('');
  const [selectedAlbumName, setSelectedAlbumName] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Load real online charts once for rich music discovery inside Library
  useEffect(() => {
    let active = true;
    fetchUnifiedHomeCharts()
      .then((charts) => {
        if (!active) return;
        const merged = [
          ...charts.spotifyStyleCharts,
          ...charts.audiusFullTracks,
          ...MAIN_YOUTUBE_TRACKS,
        ];
        const uniqueMap = new Map<string, UnifiedTrack>();
        for (const t of merged) {
          if (!uniqueMap.has(t.id)) uniqueMap.set(t.id, t);
        }
        if (uniqueMap.size > 0) {
          setCatalogSongs(Array.from(uniqueMap.values()));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Debounced live online music search when user searches inside Library
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setOnlineMatches([]);
      setIsSearchingOnline(false);
      return;
    }
    let cancelled = false;
    setIsSearchingOnline(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await searchAllMusicDatabases(trimmed);
        if (!cancelled) {
          setOnlineMatches([...res.spotifyCatalog, ...res.audius, ...res.youtube].slice(0, 18));
        }
      } catch {
        if (!cancelled) setOnlineMatches([]);
      } finally {
        if (!cancelled) setIsSearchingOnline(false);
      }
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery]);

  // Combined songs library (Local first, then Liked, then Online Catalog deduplicated)
  const allSongs = useMemo(() => {
    const map = new Map<string, UnifiedTrack>();
    for (const t of localTracks) map.set(t.id, t);
    for (const t of likedTracks) if (!map.has(t.id)) map.set(t.id, t);
    for (const t of catalogSongs) if (!map.has(t.id)) map.set(t.id, t);
    return Array.from(map.values());
  }, [catalogSongs, likedTracks, localTracks]);

  const filteredSongs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allSongs;
    return allSongs.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        (t.album || '').toLowerCase().includes(q)
    );
  }, [allSongs, searchQuery]);

  // Group tracks into Albums
  const albums = useMemo(() => {
    const groups = new Map<string, { name: string; artist: string; artwork?: string; tracks: UnifiedTrack[] }>();
    for (const track of allSongs) {
      const albumName = (track.album || 'Yakka treklar').trim();
      const existing = groups.get(albumName);
      if (existing) {
        existing.tracks.push(track);
        if (!existing.artwork && track.artwork) existing.artwork = track.artwork;
      } else {
        groups.set(albumName, {
          name: albumName,
          artist: track.artist,
          artwork: track.artwork,
          tracks: [track],
        });
      }
    }
    return Array.from(groups.values());
  }, [allSongs]);

  const activePlayableList = useMemo(() => {
    if (subTab === 'recent') return history;
    if (subTab === 'albums' && selectedAlbumName) {
      return albums.find((a) => a.name === selectedAlbumName)?.tracks || [];
    }
    return filteredSongs;
  }, [albums, filteredSongs, history, selectedAlbumName, subTab]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      await uploadLocalFiles(files);
      setSubTab('songs');
    }
    e.target.value = '';
  };

  const handleCreatePlaylist = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlName.trim()) return;
    const pl = createPlaylist(newPlName.trim());
    setNewPlName('');
    setCreatingPlaylist(false);
    onOpenPlaylist(pl.id);
  };

  return (
    <div className="space-y-5 pb-8">
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.m4a,.ogg"
        multiple
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* Top Header with Universal Safe-Area Support */}
      <header className="sticky top-0 z-30 -mx-4 sm:-mx-6 px-4 sm:px-6 safe-header pb-3 bg-[#0A0A0C]/92 backdrop-blur-xl border-b border-white/[0.07] flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-3xl font-extrabold font-display text-white tracking-tight truncate">
            Musiqa kutubxonasi
          </h1>
          <p className="text-xs text-neutral-400 mt-0.5 truncate">
            {localTracks.length} mahalliy · {likedTracks.length} sevimli · {playlists.length} pleylist
          </p>
        </div>

        <div className="flex items-center gap-2 relative shrink-0">
          {/* Dedicated On-Demand Equalizer Trigger Button */}
          <button
            type="button"
            onClick={() => {
              setPlusMenuOpen(false);
              setOptionsMenuOpen(false);
              setIsEqOpen(true);
            }}
            className={`min-w-[44px] min-h-[44px] w-11 h-11 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
              eqSettings.enabled && (eqSettings.preset !== 'flat' || (eqSettings.reverb ?? 0) > 0)
                ? 'bg-[#FF9F0A]/15 border-[#FF9F0A]/40 text-[#FF9F0A]'
                : 'bg-[#16161B] hover:bg-[#1E1E24] border-white/[0.1] text-neutral-200 hover:text-white'
            }`}
            aria-label="Ekvalayzerni ochish"
            title="Ekvalayzer"
          >
            <Sliders size={18} />
          </button>

          {/* + Button */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setPlusMenuOpen((p) => !p);
                setOptionsMenuOpen(false);
              }}
              className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-full bg-[#FF9F0A] hover:bg-[#FFB340] text-black flex items-center justify-center shadow-lg shadow-[#FF9F0A]/30 active:scale-95 transition-all cursor-pointer"
              aria-label="Qo‘shish"
              title="Audio qo‘shish yoki pleylist yaratish"
            >
              <Plus size={21} strokeWidth={2.5} />
            </button>

            {plusMenuOpen && (
              <div className="absolute right-0 top-13 w-56 rounded-2xl liquid-glass-strong p-1.5 z-40 animate-spring-in">
                <button
                  type="button"
                  onClick={() => {
                    setPlusMenuOpen(false);
                    fileInputRef.current?.click();
                  }}
                  className="w-full min-h-[44px] px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-white hover:bg-white/10 flex items-center gap-2.5 cursor-pointer"
                >
                  <Upload size={15} className="text-[#FF9F0A]" />
                  <span>Mahalliy audio (MP3/WAV)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlusMenuOpen(false);
                    setCreatingPlaylist(true);
                  }}
                  className="w-full min-h-[44px] px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-white hover:bg-white/10 flex items-center gap-2.5 cursor-pointer"
                >
                  <ListMusic size={15} className="text-[#FF9F0A]" />
                  <span>Yangi pleylist yaratish</span>
                </button>
              </div>
            )}
          </div>

          {/* Options (...) Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setOptionsMenuOpen((p) => !p);
                setPlusMenuOpen(false);
              }}
              className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-full bg-[#16161B] hover:bg-[#1E1E24] border border-white/[0.1] flex items-center justify-center text-neutral-200 hover:text-white transition-colors cursor-pointer"
              aria-label="Parametrlar"
            >
              <MoreHorizontal size={19} />
            </button>

            {optionsMenuOpen && (
              <div className="absolute right-0 top-12 w-52 rounded-2xl liquid-glass-strong p-1.5 z-40 animate-spring-in">
                <button
                  type="button"
                  onClick={() => {
                    setOptionsMenuOpen(false);
                    setIsEqOpen(true);
                  }}
                  className="w-full px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-white hover:bg-white/10 flex items-center gap-2.5 cursor-pointer"
                >
                  <Sliders size={14} className="text-[#FF9F0A]" />
                  <span>Ekvalayzerni ochish</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOptionsMenuOpen(false);
                    clearHistory();
                  }}
                  className="w-full px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-red-300 hover:bg-red-500/15 flex items-center gap-2.5 cursor-pointer"
                >
                  <Trash2 size={14} />
                  <span>Tinglash tarixini tozalash</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Inline Create Playlist Card */}
      {creatingPlaylist && (
        <form
          onSubmit={handleCreatePlaylist}
          className="rounded-2xl liquid-glass p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 animate-spring-in"
        >
          <input
            type="text"
            value={newPlName}
            onChange={(e) => setNewPlName(e.target.value)}
            placeholder="Pleylist nomi (masalan: Mashina uchun xitlar)..."
            autoFocus
            className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#0A0A0C] border border-white/[0.12] text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#FF9F0A]"
          />
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-[#FF9F0A] text-black text-xs font-bold cursor-pointer"
            >
              Yaratish
            </button>
            <button
              type="button"
              onClick={() => setCreatingPlaylist(false)}
              className="px-3 py-2.5 rounded-xl bg-white/[0.08] text-neutral-300 text-xs font-medium cursor-pointer"
            >
              Bekor
            </button>
          </div>
        </form>
      )}

      {/* Horizontal Pill Tabs (Songs, Playlists, Recently Played, Albums) */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {SUB_TABS.map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setSubTab(tab.id);
                setSelectedAlbumName(null);
              }}
              className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                active
                  ? 'bg-[#FF9F0A] text-black shadow-md shadow-[#FF9F0A]/25'
                  : 'bg-[#16161B] text-neutral-300 border border-white/[0.08] hover:bg-[#1E1E24] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Three Sleek Quick-Action Buttons Below Tabs: Search, Play All, Shuffle All */}
      <div className="grid grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => {
            setSearchOpen((prev) => !prev);
            window.setTimeout(() => searchInputRef.current?.focus(), 60);
          }}
          className={`py-2.5 px-3 rounded-2xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
            searchOpen
              ? 'bg-[#FF9F0A]/20 border-[#FF9F0A]/45 text-[#FF9F0A]'
              : 'bg-[#121215] border-white/[0.08] text-white hover:bg-[#1A1A1F]'
          }`}
        >
          <Search size={15} className="text-[#FF9F0A]" />
          <span>Qidirish</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (activePlayableList.length === 0) {
              showToast('Ijro etish uchun treklar mavjud emas', 'info');
              return;
            }
            playQueue(activePlayableList, 0, false);
          }}
          className="py-2.5 px-3 rounded-2xl bg-[#FF9F0A] hover:bg-[#FFB340] text-black text-xs font-bold flex items-center justify-center gap-2 shadow-md shadow-[#FF9F0A]/20 active:scale-[0.98] transition-all cursor-pointer"
        >
          <Play size={15} fill="currentColor" />
          <span className="truncate">Barchasi</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (activePlayableList.length === 0) {
              showToast('Aralashtirish uchun treklar mavjud emas', 'info');
              return;
            }
            playQueue(activePlayableList, 0, true);
          }}
          className="py-2.5 px-3 rounded-2xl bg-[#121215] hover:bg-[#1A1A1F] border border-white/[0.08] text-white text-xs font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer"
        >
          <Shuffle size={15} className="text-[#FF9F0A]" />
          <span className="truncate">Aralash</span>
        </button>
      </div>

      {/* Expandable Live Library + Global Online Music Search */}
      {searchOpen && (
        <div className="relative animate-spring-in">
          <Search
            size={16}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
          />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Kutubxona va onlayn musiqa qidirish (ijrochi, qo‘shiq)..."
            className="w-full h-11 pl-10 pr-10 rounded-2xl bg-[#121215] border border-white/[0.12] text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#FF9F0A]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white cursor-pointer"
              aria-label="Tozalash"
            >
              <X size={16} />
            </button>
          )}
        </div>
      )}

      {/* ================================================================
          SUB-TAB 1: SONGS (Local Device Audio + Liked + Online Music)
         ================================================================ */}
      {subTab === 'songs' && (
        <div className="space-y-5">
          {/* Quick Local Upload Strip */}
          {localTracks.length === 0 && !searchQuery && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full rounded-2xl bg-[#121215] hover:bg-[#18181E] border border-dashed border-white/[0.16] hover:border-[#FF9F0A]/50 p-4 flex items-center justify-between gap-3 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 text-left">
                <div className="w-10 h-10 rounded-xl bg-[#FF9F0A]/15 text-[#FF9F0A] flex items-center justify-center shrink-0">
                  <Upload size={18} />
                </div>
                <div>
                  <p className="text-xs font-bold text-white">Qurilmadan audio fayl qo‘shish</p>
                  <p className="text-[11px] text-neutral-400 mt-0.5">
                    MP3, WAV, M4A, OGG — Ekvalayzer va oflayn ijro bilan ishlaydi
                  </p>
                </div>
              </div>
              <span className="px-3 py-1.5 rounded-full bg-white/[0.08] text-xs font-semibold text-white shrink-0">
                Tanlash
              </span>
            </button>
          )}

          {/* Library Tracks List */}
          <div className="rounded-2xl bg-[#121215] border border-white/[0.08] p-1.5 sm:p-2 divide-y divide-white/[0.04]">
            {filteredSongs.length === 0 ? (
              <div className="py-10 text-center text-xs text-neutral-400">
                Kutubxonada mos trek topilmadi.
              </div>
            ) : (
              filteredSongs.map((track, idx) => (
                <TrackRow
                  key={track.id}
                  track={track}
                  index={idx}
                  contextList={filteredSongs}
                  showDate={track.source === 'local'}
                  onRemove={
                    track.source === 'local' ? () => removeLocalTrack(track.id) : undefined
                  }
                  removeLabel="Qurilmadan o‘chirish"
                />
              ))
            )}
          </div>

          {/* Live Online Search Results when searching */}
          {searchQuery.trim().length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-[#FF9F0A]">
                {isSearchingOnline ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Sparkles size={14} />
                )}
                <span>Onlayn musiqa natijalari ({onlineMatches.length})</span>
              </div>
              {onlineMatches.length > 0 && (
                <div className="rounded-2xl bg-[#121215] border border-white/[0.08] p-1.5 sm:p-2 divide-y divide-white/[0.04]">
                  {onlineMatches.map((track, idx) => (
                    <TrackRow
                      key={`online-${track.id}-${idx}`}
                      track={track}
                      index={idx}
                      contextList={onlineMatches}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ================================================================
          SUB-TAB 2: PLAYLISTS
         ================================================================ */}
      {subTab === 'playlists' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
          {/* Sevimlilar Smart Card */}
          <button
            type="button"
            onClick={() => {
              if (likedTracks.length > 0) playQueue(likedTracks, 0);
              else showToast('Sevimli treklar hozircha bo‘sh', 'info');
            }}
            className="rounded-2xl bg-gradient-to-br from-[#FF9F0A]/25 to-[#121215] border border-[#FF9F0A]/30 p-3.5 text-left hover:border-[#FF9F0A]/60 transition-all cursor-pointer flex flex-col justify-between aspect-square"
          >
            <div className="w-11 h-11 rounded-2xl bg-[#FF9F0A] text-black flex items-center justify-center shadow-lg shadow-[#FF9F0A]/30">
              <Heart size={20} fill="currentColor" />
            </div>
            <div>
              <p className="text-sm font-bold text-white">Sevimlilarim</p>
              <p className="text-[11px] text-neutral-300 mt-0.5">{likedTracks.length} ta trek</p>
            </div>
          </button>

          {playlists.map((pl) => (
            <button
              key={pl.id}
              type="button"
              onClick={() => onOpenPlaylist(pl.id)}
              className="group rounded-2xl bg-[#121215] border border-white/[0.08] hover:border-white/[0.16] p-3 text-left transition-all cursor-pointer space-y-2.5"
            >
              <div className="relative aspect-square rounded-xl overflow-hidden bg-[#1A1A1F]">
                <TrackArtwork
                  src={pl.coverArt || pl.tracks[0]?.artwork}
                  alt={pl.name}
                  className="w-full h-full rounded-none group-hover:scale-105 transition-transform duration-300"
                  iconSize={28}
                />
                <span className="absolute bottom-2 right-2 w-9 h-9 rounded-full bg-[#FF9F0A] text-black flex items-center justify-center opacity-0 group-hover:opacity-100 translate-y-1 group-hover:translate-y-0 transition-all shadow-lg">
                  <Play size={15} fill="currentColor" className="ml-0.5" />
                </span>
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-bold text-white truncate">{pl.name}</p>
                <p className="text-[11px] text-neutral-400 truncate mt-0.5">
                  {pl.tracks.length} ta trek
                </p>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* ================================================================
          SUB-TAB 3: RECENTLY PLAYED
         ================================================================ */}
      {subTab === 'recent' && (
        <div className="rounded-2xl bg-[#121215] border border-white/[0.08] p-2">
          {history.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <History size={24} className="text-neutral-500 mx-auto" />
              <p className="text-sm font-semibold text-white">Yaqinda tinglanganlar yo‘q</p>
              <p className="text-xs text-neutral-400">
                Tinglagan qo‘shiqlaringiz avtomatik shu yerda saqlanadi.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/[0.04]">
              {history.map((track, idx) => (
                <TrackRow
                  key={`hist-${track.id}-${idx}`}
                  track={track}
                  index={idx}
                  contextList={history}
                  showDate
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================================================================
          SUB-TAB 4: ALBUMS
         ================================================================ */}
      {subTab === 'albums' && (
        <>
          {selectedAlbumName ? (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => setSelectedAlbumName(null)}
                className="text-xs font-semibold text-[#FF9F0A] hover:underline cursor-pointer"
              >
                ← Barcha albomlarga qaytish
              </button>
              <h2 className="text-lg font-bold text-white">{selectedAlbumName}</h2>
              <div className="rounded-2xl bg-[#121215] border border-white/[0.08] p-2 divide-y divide-white/[0.04]">
                {(albums.find((a) => a.name === selectedAlbumName)?.tracks || []).map(
                  (track, idx, arr) => (
                    <TrackRow
                      key={track.id}
                      track={track}
                      index={idx}
                      contextList={arr}
                    />
                  )
                )}
              </div>
            </div>
          ) : albums.length === 0 ? (
            <div className="py-12 text-center text-xs text-neutral-400">
              <Music2 size={24} className="mx-auto mb-2 text-neutral-500" />
              Albomlar topilmadi
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
              {albums.map((alb) => (
                <button
                  key={alb.name}
                  type="button"
                  onClick={() => setSelectedAlbumName(alb.name)}
                  className="group rounded-2xl bg-[#121215] border border-white/[0.08] hover:border-white/[0.16] p-3 text-left transition-all cursor-pointer space-y-2.5"
                >
                  <div className="relative aspect-square rounded-xl overflow-hidden bg-[#1A1A1F]">
                    <TrackArtwork
                      src={alb.artwork}
                      alt={alb.name}
                      className="w-full h-full rounded-none group-hover:scale-105 transition-transform duration-300"
                      iconSize={28}
                    />
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/75 text-[10px] font-semibold text-white flex items-center gap-1">
                      <Disc3 size={11} className="text-[#FF9F0A]" />
                      {alb.tracks.length}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-bold text-white truncate">{alb.name}</p>
                    <p className="text-[11px] text-neutral-400 truncate mt-0.5">{alb.artist}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};

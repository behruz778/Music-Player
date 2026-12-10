import React, { useEffect, useRef, useState } from 'react';
import {
  Disc3,
  Download,
  Heart,
  ListEnd,
  ListPlus,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  Shuffle,
  Upload,
} from 'lucide-react';
import { useUnifiedPlayer } from '../context/UnifiedPlayerContext';
import { fetchUnifiedHomeCharts, UnifiedHomeCharts } from '../services/onlineMusicApi';
import { MAIN_YOUTUBE_TRACKS } from '../services/youtubeApi';
import { LibrarySubTab, NavTab, UnifiedTrack } from '../types/media';
import { ASSETS, formatTime, getCatalogLabel, getUzbekGreeting } from '../utils/format';
import { PhoneInstallBanner } from '../components/PWAComponents';
import { TrackArtwork } from '../components/TrackArtwork';
import { TrackRow } from '../components/TrackRow';

interface HomeViewProps {
  onNavigate: (tab: NavTab) => void;
  onOpenLibrarySubTab: (sub: LibrarySubTab) => void;
  onOpenPlaylist: (playlistId: string) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  onNavigate,
  onOpenLibrarySubTab,
  onOpenPlaylist,
}) => {
  const {
    currentTrack,
    isPlaying,
    playTrack,
    playQueue,
    togglePlay,
    addToQueue,
    setPlaylistModalTrack,
    downloadTrack,
    downloadingIds,
    localTracks,
    likedTracks,
    history,
    playlists,
    uploadLocalFiles,
  } = useUnifiedPlayer();

  const [charts, setCharts] = useState<UnifiedHomeCharts>({
    uzbekFullHits: [],
    audiusFullTracks: [],
    spotifyStyleCharts: [],
    uzbekClassics: [],
  });
  const [loadingCharts, setLoadingCharts] = useState(true);
  const [chartsError, setChartsError] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadCharts = async () => {
    setLoadingCharts(true);
    setChartsError(false);
    try {
      const data = await fetchUnifiedHomeCharts();
      setCharts(data);
      const total =
        data.uzbekFullHits.length +
        data.audiusFullTracks.length +
        data.spotifyStyleCharts.length;
      if (total === 0) setChartsError(true);
    } catch {
      setChartsError(true);
    } finally {
      setLoadingCharts(false);
    }
  };

  useEffect(() => {
    loadCharts();
  }, []);

  const handleQuickUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const saved = await uploadLocalFiles(files);
    if (saved.length > 0) {
      playTrack(saved[0], saved);
    }
    e.target.value = '';
  };

  const handlePlayMixedSession = () => {
    const mixed: UnifiedTrack[] = [
      ...localTracks.slice(0, 4),
      ...charts.uzbekFullHits.slice(0, 8),
      ...charts.spotifyStyleCharts.slice(0, 6),
      ...charts.uzbekClassics.slice(0, 4),
      ...charts.audiusFullTracks.slice(0, 4),
    ];
    if (mixed.length > 0) {
      playQueue(mixed, 0, true);
    } else {
      playQueue(MAIN_YOUTUBE_TRACKS.slice(0, 12), 0, true);
    }
  };

  const renderCardShelf = (
    title: string,
    subtitle: string,
    tracks: UnifiedTrack[],
    actionLabel: string,
    onAction: () => void,
    aspect: 'square' | 'video' = 'square'
  ) => {
    if (!loadingCharts && tracks.length === 0) return null;

    return (
      <section className="space-y-3.5">
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <h2
              className="font-bold font-display text-white truncate"
              style={{ fontSize: 'var(--text-h2)' }}
            >
              {title}
            </h2>
            <p className="text-xs text-neutral-400 mt-0.5 line-clamp-1">{subtitle}</p>
          </div>
          <button
            onClick={onAction}
            className="text-xs font-semibold text-neutral-400 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {actionLabel}
          </button>
        </div>

        {loadingCharts ? (
          <div className={aspect === 'video' ? 'sado-video-grid' : 'sado-card-grid'}>
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="rounded-xl bg-[#181818] p-3 space-y-3 animate-pulse">
                <div
                  className={`w-full rounded-lg bg-white/8 ${
                    aspect === 'video' ? 'aspect-video' : 'aspect-square'
                  }`}
                />
                <div className="h-3.5 w-3/4 rounded bg-white/8" />
                <div className="h-3 w-1/2 rounded bg-white/6" />
              </div>
            ))}
          </div>
        ) : (
          <div
            className={`scrollbar-none ${
              aspect === 'video' ? 'sado-shelf-videos' : 'sado-shelf-cards'
            }`}
          >
            {tracks.slice(0, 10).map((track) => {
              const active = currentTrack?.id === track.id;
              const isDl = Boolean(downloadingIds[track.id]);
              return (
                <div
                  key={track.id}
                  style={{
                    width:
                      aspect === 'video'
                        ? 'clamp(220px, 68vw, 270px)'
                        : 'var(--shelf-card-w)',
                  }}
                  className="group sm:!w-auto shrink-0 snap-start rounded-xl bg-[#181818] hover:bg-[#222222] transition-colors p-2.5 sm:p-3 flex flex-col justify-between gap-2.5"
                >
                  <div>
                    <div
                      onClick={() => (active ? togglePlay() : playTrack(track, tracks))}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) =>
                        e.key === 'Enter' && (active ? togglePlay() : playTrack(track, tracks))
                      }
                      className={`relative rounded-lg overflow-hidden mb-2.5 cursor-pointer bg-black ${
                        aspect === 'video' ? 'aspect-video' : 'aspect-square'
                      }`}
                    >
                      <TrackArtwork
                        src={track.artwork}
                        alt={track.title}
                        source={track.source}
                        className="w-full h-full rounded-lg"
                        iconSize={30}
                      />
                      {track.duration > 0 && (
                        <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-black/75 text-[10px] font-mono tabular-nums text-neutral-100">
                          {formatTime(track.duration)}
                        </span>
                      )}
                      <span
                        className={`absolute bottom-2 right-2 w-10 h-10 rounded-full bg-[#1DB954] text-black flex items-center justify-center shadow-xl transition-all ${
                          active
                            ? 'opacity-100 translate-y-0'
                            : 'opacity-90 sm:opacity-0 sm:translate-y-1 sm:group-hover:opacity-100 sm:group-hover:translate-y-0'
                        }`}
                      >
                        {active && isPlaying ? (
                          <Pause size={16} fill="currentColor" />
                        ) : (
                          <Play size={16} fill="currentColor" className="ml-0.5" />
                        )}
                      </span>
                    </div>

                    <p
                      className={`text-xs sm:text-sm font-semibold truncate ${
                        active ? 'text-[#1DB954]' : 'text-white'
                      }`}
                    >
                      {track.title}
                    </p>
                    <p className="text-[11px] sm:text-xs text-neutral-400 truncate mt-0.5">
                      {track.artist}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-1.5 border-t border-white/6">
                    <span className="text-[10px] sm:text-[11px] text-neutral-400 truncate">
                      {getCatalogLabel(track)}
                    </span>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        onClick={() => addToQueue(track)}
                        className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                        title="Navbatga qo‘shish"
                        aria-label="Navbatga qo‘shish"
                      >
                        <ListEnd size={14} />
                      </button>
                      <button
                        onClick={() => setPlaylistModalTrack(track)}
                        className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                        title="Pleylistga qo‘shish"
                        aria-label="Pleylistga qo‘shish"
                      >
                        <ListPlus size={14} />
                      </button>
                      <button
                        onClick={() => downloadTrack(track)}
                        disabled={isDl}
                        className="p-1.5 rounded-lg text-neutral-400 hover:text-[#1DB954] hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
                        title="To‘liq MP3 yuklab olish"
                        aria-label="To‘liq MP3 yuklab olish"
                      >
                        {isDl ? (
                          <Loader2 size={14} className="animate-spin text-[#1DB954]" />
                        ) : (
                          <Download size={14} />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    );
  };

  return (
    <div className="space-y-7 pb-8">
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.m4a,.ogg"
        multiple
        onChange={handleQuickUpload}
        className="hidden"
      />

      {/* Mobile / Phone Home-Screen Install Banner */}
      <PhoneInstallBanner />

      {/* Editorial Studio Hero */}
      <section className="relative rounded-2xl overflow-hidden bg-[#181818] border border-white/8 min-h-[195px] sm:min-h-[235px] flex items-end">
        <img
          src={ASSETS.heroStudio}
          alt="Sado musiqa studiyasi"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0D0D0D] via-[#0D0D0D]/75 to-black/25" />

        <div className="relative z-10 w-full p-4 sm:p-6 lg:p-7 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-xl">
            <p className="text-xs font-medium text-[#1DB954]">
              {getUzbekGreeting()} · YouTube · Spotify bazasi · Audius · Mahalliy MP3
            </p>
            <h1
              className="font-extrabold font-display tracking-tight text-white leading-tight"
              style={{ fontSize: 'var(--text-hero)' }}
            >
              Barcha musiqalar to‘liq formatda
            </h1>
            <p className="text-xs sm:text-sm text-neutral-300 leading-relaxed">
              O‘zbek xitlari, jahon chartlari, YouTube akkauntingiz va telefoningizdagi MP3 fayllar
              — barchasi yagona pleyerda.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={handlePlayMixedSession}
              className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl bg-[#1DB954] text-black text-xs sm:text-sm font-semibold hover:bg-[#1ED760] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap min-h-[42px]"
            >
              <Shuffle size={16} />
              Aralash ijro
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/12 backdrop-blur-md text-white text-xs sm:text-sm font-medium hover:bg-white/20 transition-colors cursor-pointer whitespace-nowrap min-h-[42px]"
            >
              <Upload size={16} />
              MP3 yuklash
            </button>
          </div>
        </div>
      </section>

      {/* Spotify-style Quick Access Grid */}
      <section>
        <div className="sado-quick-grid">
          <div
            onClick={() => onOpenLibrarySubTab('liked')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && onOpenLibrarySubTab('liked')}
            className="group flex items-center gap-2.5 sm:gap-3.5 rounded-xl bg-[#181818] hover:bg-[#232323] transition-colors overflow-hidden pr-2.5 cursor-pointer"
          >
            <div className="w-13 h-13 sm:w-16 sm:h-16 bg-gradient-to-br from-[#1DB954] to-emerald-900 flex items-center justify-center shrink-0 text-white">
              <Heart size={20} fill="currentColor" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs sm:text-sm font-semibold text-white truncate">Sevimlilar</p>
              <p className="text-[11px] sm:text-xs text-neutral-400">{likedTracks.length} trek</p>
            </div>
          </div>

          <div
            onClick={() => onOpenLibrarySubTab('local')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && onOpenLibrarySubTab('local')}
            className="group flex items-center gap-2.5 sm:gap-3.5 rounded-xl bg-[#181818] hover:bg-[#232323] transition-colors overflow-hidden pr-2.5 cursor-pointer"
          >
            <div className="w-13 h-13 sm:w-16 sm:h-16 bg-gradient-to-br from-neutral-700 to-neutral-900 flex items-center justify-center shrink-0 text-[#1DB954]">
              <Disc3 size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs sm:text-sm font-semibold text-white truncate">Yuklanganlar</p>
              <p className="text-[11px] sm:text-xs text-neutral-400">{localTracks.length} fayl</p>
            </div>
          </div>

          {playlists.slice(0, 4).map((pl) => (
            <div
              key={pl.id}
              onClick={() => onOpenPlaylist(pl.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && onOpenPlaylist(pl.id)}
              className="group flex items-center gap-2.5 sm:gap-3.5 rounded-xl bg-[#181818] hover:bg-[#232323] transition-colors overflow-hidden pr-2.5 cursor-pointer"
            >
              <TrackArtwork
                src={pl.coverArt || pl.tracks[0]?.artwork}
                alt={pl.name}
                className="w-13 h-13 sm:w-16 sm:h-16 rounded-none"
                iconSize={20}
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs sm:text-sm font-semibold text-white truncate">{pl.name}</p>
                <p className="text-[11px] sm:text-xs text-neutral-400">{pl.tracks.length} trek</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {chartsError && (
        <div className="rounded-2xl bg-[#181818] border border-white/8 p-5 text-center space-y-3">
          <p className="text-xs sm:text-sm text-neutral-300">
            Onlayn musiqa bazalarini yuklab bo‘lmadi. Internet aloqasini tekshirib qayta urining.
          </p>
          <button
            onClick={loadCharts}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 text-xs font-semibold text-white hover:bg-white/15 cursor-pointer"
          >
            <RefreshCw size={14} />
            Qayta yuklash
          </button>
        </div>
      )}

      {/* 1. O'zbekiston Top Xitlari (Full-Length YouTube Music) */}
      {renderCardShelf(
        'O‘zbekiston Top Xitlari',
        'To‘liq formatdagi eng ommabop o‘zbek qo‘shiqlari (3–5 daqiqa)',
        charts.uzbekFullHits,
        'YouTube’da ko‘rish',
        () => onNavigate('youtube'),
        'video'
      )}

      {/* 2. Spotify-style Global Top Charts (Auto-upgraded to Full-Length!) */}
      {renderCardShelf(
        'Jahon Top 20 — Spotify bazasi',
        'Eng mashhur global xitlar — bosilganda to‘liq versiyasi ijro etiladi',
        charts.spotifyStyleCharts,
        'Qidiruvga o‘tish',
        () => onNavigate('search'),
        'square'
      )}

      {/* 3. Audius Full-Length MP3 & Downloadable */}
      {renderCardShelf(
        'Audius — To‘liq MP3 va Yuklab olish',
        'To‘liq uzunlikdagi bepul oqimlar va qurilmaga MP3 yuklab olish',
        charts.audiusFullTracks,
        'Barchasini izlash',
        () => onNavigate('search'),
        'square'
      )}

      {/* 4. Uzbek Estrada & Classics */}
      {renderCardShelf(
        'O‘zbek Estrada va Klassika',
        'Sevara Nazarkhan, Yulduz Usmonova, Shohruhxon, Munisa Rizayeva va boshqalar',
        charts.uzbekClassics,
        'Ko‘proq topish',
        () => onNavigate('search'),
        'video'
      )}

      {/* Recently Played */}
      {history.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg sm:text-xl font-bold font-display text-white">
              Yaqinda tinglanganlar
            </h2>
            <button
              onClick={() => onOpenLibrarySubTab('history')}
              className="text-xs font-semibold text-neutral-400 hover:text-white transition-colors cursor-pointer"
            >
              To‘liq tarix
            </button>
          </div>
          <div className="rounded-2xl bg-[#161616] border border-white/6 p-1.5 sm:p-2 divide-y divide-white/[0.04]">
            {history.slice(0, 6).map((track, idx) => (
              <TrackRow key={`${track.id}-${idx}`} track={track} index={idx} contextList={history} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

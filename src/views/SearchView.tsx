import React, { useEffect, useMemo, useState } from 'react';
import { Loader2, Search, X } from 'lucide-react';
import { useUnifiedPlayer } from '../context/UnifiedPlayerContext';
import { searchAllMusicDatabases } from '../services/onlineMusicApi';
import { UnifiedTrack } from '../types/media';
import { TrackRow } from '../components/TrackRow';

type SourceFilter = 'all' | 'youtube' | 'spotify' | 'audius' | 'local';

const QUICK_SEARCH_QUERIES = [
  'Hamdam Sobirov',
  'Konsta',
  'Jaloliddin Ahmadaliyev',
  'Sevara Nazarkhan',
  'Yulduz Usmonova',
  'Shohruhxon',
  'Munisa Rizayeva',
  'The Weeknd',
  'Billie Eilish',
  'Miyagi',
  'Eminem',
  'Lo-Fi',
];

export const SearchView: React.FC = () => {
  const { localTracks } = useUnifiedPlayer();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<SourceFilter>('all');
  const [youtubeResults, setYoutubeResults] = useState<UnifiedTrack[]>([]);
  const [spotifyResults, setSpotifyResults] = useState<UnifiedTrack[]>([]);
  const [audiusResults, setAudiusResults] = useState<UnifiedTrack[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const matchingLocal = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return localTracks.slice(0, 6);
    return localTracks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        (t.album && t.album.toLowerCase().includes(q))
    );
  }, [localTracks, query]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setYoutubeResults([]);
      setSpotifyResults([]);
      setAudiusResults([]);
      setSearchError(null);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setIsLoading(true);
      setSearchError(null);
      try {
        const res = await searchAllMusicDatabases(trimmed);
        if (!cancelled) {
          setYoutubeResults(res.youtube);
          setSpotifyResults(res.spotifyCatalog);
          setAudiusResults(res.audius);
        }
      } catch {
        if (!cancelled) {
          setSearchError('Qidiruv vaqtincha ishlamadi. Internet aloqasini tekshiring.');
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }, 380);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query]);

  const hasQuery = query.trim().length > 0;
  const showYouTube = filter === 'all' || filter === 'youtube';
  const showSpotify = filter === 'all' || filter === 'spotify';
  const showAudius = filter === 'all' || filter === 'audius';
  const showLocal = filter === 'all' || filter === 'local';

  return (
    <div className="space-y-5 pb-8">
      {/* Search Header & Input */}
      <section className="space-y-3.5">
        <div>
          <h1
            className="font-extrabold font-display text-white"
            style={{ fontSize: 'var(--text-h1)' }}
          >
            Qidiruv
          </h1>
          <p className="text-xs sm:text-sm text-neutral-400 mt-0.5">
            YouTube, Spotify bazasi, Audius MP3 va mahalliy fayllardan bir vaqtda izlang
          </p>
        </div>

        <div className="relative">
          <Search
            size={19}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Qo‘shiq, ijrochi nomi yoki albomni yozing..."
            className="w-full pl-11 pr-11 py-3.5 rounded-2xl bg-[#1A1A1A] border border-white/10 text-sm sm:text-base text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#1DB954] transition-colors"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 cursor-pointer"
              aria-label="Qidiruvni tozalash"
            >
              <X size={17} />
            </button>
          )}
        </div>

        {/* Horizontally scrollable filter bar for mobile */}
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-1 -mx-1 px-1">
          {(
            [
              { id: 'all', label: 'Barcha bazalar' },
              { id: 'youtube', label: `YouTube${hasQuery ? ` (${youtubeResults.length})` : ''}` },
              {
                id: 'spotify',
                label: `Spotify bazasi${hasQuery ? ` (${spotifyResults.length})` : ''}`,
              },
              { id: 'audius', label: `Audius MP3${hasQuery ? ` (${audiusResults.length})` : ''}` },
              { id: 'local', label: `Mahalliy (${matchingLocal.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[38px] ${
                filter === tab.id
                  ? 'bg-[#1DB954] text-black'
                  : 'bg-[#181818] text-neutral-300 hover:bg-[#242424] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {!hasQuery ? (
        <section className="space-y-6">
          <div className="space-y-3">
            <h2 className="text-base font-bold font-display text-white">Mashhur so‘rovlar</h2>
            <div className="flex flex-wrap gap-2">
              {QUICK_SEARCH_QUERIES.map((term) => (
                <button
                  key={term}
                  onClick={() => setQuery(term)}
                  className="px-3.5 py-2 rounded-xl bg-[#181818] hover:bg-[#242424] border border-white/6 text-xs sm:text-sm font-medium text-neutral-200 hover:text-white transition-colors cursor-pointer min-h-[40px]"
                >
                  {term}
                </button>
              ))}
            </div>
          </div>

          {localTracks.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-base font-bold font-display text-white">
                Qurilmangizdagi treklar ({localTracks.length})
              </h2>
              <div className="rounded-2xl bg-[#161616] border border-white/6 p-1.5 sm:p-2 divide-y divide-white/[0.04]">
                {localTracks.slice(0, 6).map((track, idx) => (
                  <TrackRow key={track.id} track={track} index={idx} contextList={localTracks} />
                ))}
              </div>
            </div>
          )}
        </section>
      ) : (
        <div className="space-y-7">
          {searchError && (
            <div className="rounded-xl bg-red-500/10 border border-red-500/25 px-4 py-3 text-xs text-red-200">
              {searchError}
            </div>
          )}

          {isLoading && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs text-neutral-400">
                <Loader2 size={15} className="animate-spin text-[#1DB954]" />
                Barcha musiqa bazalaridan qidirilmoqda...
              </div>
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-16 rounded-xl bg-[#181818] animate-pulse" />
              ))}
            </div>
          )}

          {!isLoading && showYouTube && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-base sm:text-lg font-bold font-display text-white">
                  YouTube — To‘liq treklar ({youtubeResults.length})
                </h2>
              </div>
              {youtubeResults.length === 0 ? (
                <p className="text-xs text-neutral-500 py-1">YouTube’da natija topilmadi.</p>
              ) : (
                <div className="rounded-2xl bg-[#161616] border border-white/6 p-1.5 sm:p-2 divide-y divide-white/[0.04]">
                  {youtubeResults.map((track, idx) => (
                    <TrackRow
                      key={track.id}
                      track={track}
                      index={idx}
                      contextList={youtubeResults}
                      showDownload
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {!isLoading && showSpotify && (
            <section className="space-y-2.5">
              <div>
                <h2 className="text-base sm:text-lg font-bold font-display text-white">
                  Spotify & Global Katalog ({spotifyResults.length})
                </h2>
                <p className="text-[11px] text-neutral-400">
                  Har qanday qo‘shiq bosilganda to‘liq uzunlikdagi versiyasi avtomatik ijro etiladi
                </p>
              </div>
              {spotifyResults.length === 0 ? (
                <p className="text-xs text-neutral-500 py-1">Global katalogda natija topilmadi.</p>
              ) : (
                <div className="rounded-2xl bg-[#161616] border border-white/6 p-1.5 sm:p-2 divide-y divide-white/[0.04]">
                  {spotifyResults.map((track, idx) => (
                    <TrackRow
                      key={track.id}
                      track={track}
                      index={idx}
                      contextList={spotifyResults}
                      showDownload
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {!isLoading && showAudius && (
            <section className="space-y-2.5">
              <div>
                <h2 className="text-base sm:text-lg font-bold font-display text-white">
                  Audius — To‘liq MP3 va Yuklab olish ({audiusResults.length})
                </h2>
              </div>
              {audiusResults.length === 0 ? (
                <p className="text-xs text-neutral-500 py-1">Audius bazasida natija topilmadi.</p>
              ) : (
                <div className="rounded-2xl bg-[#161616] border border-white/6 p-1.5 sm:p-2 divide-y divide-white/[0.04]">
                  {audiusResults.map((track, idx) => (
                    <TrackRow
                      key={track.id}
                      track={track}
                      index={idx}
                      contextList={audiusResults}
                      showDownload
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {!isLoading && showLocal && (
            <section className="space-y-2.5">
              <h2 className="text-base sm:text-lg font-bold font-display text-white">
                Mahalliy fayllar ({matchingLocal.length})
              </h2>
              {matchingLocal.length === 0 ? (
                <p className="text-xs text-neutral-500 py-1">
                  Qurilmangizdagi fayllar orasida mos trek topilmadi.
                </p>
              ) : (
                <div className="rounded-2xl bg-[#161616] border border-white/6 p-1.5 sm:p-2 divide-y divide-white/[0.04]">
                  {matchingLocal.map((track, idx) => (
                    <TrackRow
                      key={track.id}
                      track={track}
                      index={idx}
                      contextList={matchingLocal}
                      showDownload
                    />
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
};

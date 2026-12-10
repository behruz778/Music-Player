import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Download,
  Heart,
  Link2,
  ListEnd,
  ListMusic,
  ListPlus,
  Loader2,
  Pause,
  Play,
  Search,
  ThumbsUp,
  Tv,
  Users,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import { useUnifiedPlayer } from '../context/UnifiedPlayerContext';
import { fetchLiveYouTubeTrending, searchYouTubeTracks } from '../services/youtubeApi';
import {
  fetchChannelLatestVideos,
  fetchMyLikedYouTubeVideos,
  fetchMyYouTubePlaylists,
  fetchMyYouTubeSubscriptions,
  fetchYouTubePlaylistTracks,
  YouTubeSubscription,
  YouTubeUserPlaylist,
} from '../services/youtubeAuth';
import { UnifiedTrack, YouTubeCategory } from '../types/media';
import { formatTime } from '../utils/format';
import { GoogleYouTubeSignInButton } from '../components/GoogleYouTubeSignInButton';
import { TrackArtwork } from '../components/TrackArtwork';

type YouTubeSubTab = 'feed' | 'liked' | 'playlists' | 'subscriptions';

const CATEGORIES: { id: YouTubeCategory; label: string }[] = [
  { id: 'uzbek', label: 'O‘zbekcha xitlar' },
  { id: 'hits', label: 'Jahon xitlari' },
  { id: 'rap', label: 'O‘zbek Rep' },
  { id: 'lofi', label: 'Lo-Fi & Fokus' },
  { id: 'electronic', label: 'Elektron' },
  { id: 'acoustic', label: 'Akustik' },
  { id: 'retro', label: 'Klassika' },
];

export const YouTubeView: React.FC = () => {
  const {
    currentTrack,
    isPlaying,
    playTrack,
    playQueue,
    togglePlay,
    addToQueue,
    setPlaylistModalTrack,
    isTrackLiked,
    toggleLikeTrack,
    showYouTubeVideo,
    setShowYouTubeVideo,
    setIsNowPlayingOpen,
    downloadTrack,
    downloadingIds,
    settings,
    ytUser,
    ytToken,
    ytAuthError,
    ytAuthErrorCode,
    clearYtAuthError,
    isYouTubeConnecting,
    connectYouTubeAccount,
    showToast,
    createPlaylist,
  } = useUnifiedPlayer();

  const [subTab, setSubTab] = useState<YouTubeSubTab>('feed');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<YouTubeCategory>('uzbek');
  const [feedTracks, setFeedTracks] = useState<UnifiedTrack[]>([]);
  const [loadingFeed, setLoadingFeed] = useState(true);

  // Search state
  const [searchResults, setSearchResults] = useState<UnifiedTrack[] | null>(null);
  const [searchMode, setSearchMode] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);

  // Connected YouTube Account data
  const [myLiked, setMyLiked] = useState<UnifiedTrack[]>([]);
  const [myPlaylists, setMyPlaylists] = useState<YouTubeUserPlaylist[]>([]);
  const [mySubs, setMySubs] = useState<YouTubeSubscription[]>([]);
  const [loadingAccountTab, setLoadingAccountTab] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);

  // Drill-down inside a YouTube Playlist or Subscribed Channel
  const [openedPlaylist, setOpenedPlaylist] = useState<YouTubeUserPlaylist | null>(null);
  const [openedPlaylistTracks, setOpenedPlaylistTracks] = useState<UnifiedTrack[]>([]);
  const [openedChannel, setOpenedChannel] = useState<YouTubeSubscription | null>(null);
  const [openedChannelTracks, setOpenedChannelTracks] = useState<UnifiedTrack[]>([]);
  const [loadingDrilldown, setLoadingDrilldown] = useState(false);

  // Load live YouTube trending feed per category
  useEffect(() => {
    let active = true;
    setLoadingFeed(true);
    fetchLiveYouTubeTrending(category)
      .then((tracks) => {
        if (active) setFeedTracks(tracks);
      })
      .finally(() => {
        if (active) setLoadingFeed(false);
      });
    return () => {
      active = false;
    };
  }, [category]);

  // Load user's real YouTube account tabs when signed in
  const loadAccountTabData = useCallback(
    async (tab: YouTubeSubTab) => {
      if (!ytToken || tab === 'feed') return;
      setLoadingAccountTab(true);
      setAccountError(null);
      try {
        if (tab === 'liked') {
          const videos = await fetchMyLikedYouTubeVideos(ytToken);
          setMyLiked(videos);
        } else if (tab === 'playlists') {
          const pls = await fetchMyYouTubePlaylists(ytToken);
          setMyPlaylists(pls);
        } else if (tab === 'subscriptions') {
          const subs = await fetchMyYouTubeSubscriptions(ytToken);
          setMySubs(subs);
        }
      } catch (err) {
        setAccountError(
          err instanceof Error && err.message === 'AUTH_EXPIRED'
            ? 'YouTube sessiyasi tugadi. Qayta kiring.'
            : "YouTube akkaunt ma'lumotlarini yuklab bo‘lmadi."
        );
      } finally {
        setLoadingAccountTab(false);
      }
    },
    [ytToken]
  );

  useEffect(() => {
    if (ytToken && subTab !== 'feed') {
      loadAccountTabData(subTab);
    }
  }, [ytToken, subTab, loadAccountTabData]);

  const handleOpenYTPlaylist = async (pl: YouTubeUserPlaylist) => {
    if (!ytToken) return;
    setOpenedPlaylist(pl);
    setOpenedPlaylistTracks([]);
    setLoadingDrilldown(true);
    try {
      const tracks = await fetchYouTubePlaylistTracks(pl.id, ytToken);
      setOpenedPlaylistTracks(tracks);
    } catch {
      showToast('Pleylist treklarini yuklab bo‘lmadi', 'error');
    } finally {
      setLoadingDrilldown(false);
    }
  };

  const handleOpenYTChannel = async (sub: YouTubeSubscription) => {
    if (!ytToken) return;
    setOpenedChannel(sub);
    setOpenedChannelTracks([]);
    setLoadingDrilldown(true);
    try {
      const tracks = await fetchChannelLatestVideos(sub.channelId, ytToken);
      setOpenedChannelTracks(tracks);
    } catch {
      showToast('Kanal videolarini yuklab bo‘lmadi', 'error');
    } finally {
      setLoadingDrilldown(false);
    }
  };

  const handleImportYTPlaylistToSado = () => {
    if (!openedPlaylist || openedPlaylistTracks.length === 0) return;
    const created = createPlaylist(
      openedPlaylist.title,
      'YouTube akkauntdan import qilingan pleylist',
      openedPlaylistTracks[0]
    );
    // Remaining tracks can be queued immediately
    playQueue(openedPlaylistTracks, 0);
    showToast(`"${created.name}" Sado’ga qo‘shildi va ijro boshlandi`, 'success');
  };

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      setSearchResults(null);
      setSearchMode(null);
      return;
    }

    setIsSearching(true);
    setSubTab('feed');
    setOpenedPlaylist(null);
    setOpenedChannel(null);
    try {
      const result = await searchYouTubeTracks(trimmed, settings.youtubeApiKey);
      setSearchResults(result.tracks);
      setSearchMode(result.mode);
      if (result.mode === 'direct' && result.tracks[0]) {
        playTrack(result.tracks[0]);
        setShowYouTubeVideo(true);
        showToast('YouTube havolasi ilova ichida ochildi', 'success');
      }
    } finally {
      setIsSearching(false);
    }
  };

  const clearSearch = () => {
    setQuery('');
    setSearchResults(null);
    setSearchMode(null);
  };

  const handlePlayWithOptionalVideo = (
    track: UnifiedTrack,
    list: UnifiedTrack[],
    openVideo = false
  ) => {
    const active = currentTrack?.id === track.id;
    if (openVideo) {
      setShowYouTubeVideo(true);
      setIsNowPlayingOpen(true);
    }
    if (active) {
      if (!openVideo) togglePlay();
    } else {
      playTrack(track, list);
    }
  };

  const renderVideoGrid = (tracks: UnifiedTrack[], emptyText: string) => {
    if (tracks.length === 0) {
      return (
        <div className="rounded-2xl bg-[#181818] border border-white/8 p-8 text-center">
          <p className="text-sm text-neutral-300">{emptyText}</p>
        </div>
      );
    }

    return (
      <div className="sado-video-grid">
        {tracks.map((track) => {
          const active = currentTrack?.id === track.id;
          const liked = isTrackLiked(track.id);
          const isDl = Boolean(downloadingIds[track.id]);
          return (
            <div
              key={track.id}
              className="group rounded-xl bg-[#181818] hover:bg-[#222222] transition-colors overflow-hidden flex flex-col justify-between"
            >
              <div
                onClick={() => handlePlayWithOptionalVideo(track, tracks, false)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) =>
                  e.key === 'Enter' && handlePlayWithOptionalVideo(track, tracks, false)
                }
                className="relative aspect-video bg-black overflow-hidden cursor-pointer"
              >
                <TrackArtwork
                  src={track.artwork}
                  alt={track.title}
                  source="youtube"
                  className="w-full h-full rounded-none"
                  iconSize={36}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                <span className="absolute bottom-2.5 left-2.5 text-[11px] font-mono tabular-nums text-neutral-100 bg-black/80 px-2 py-0.5 rounded-md">
                  {track.duration > 0 ? formatTime(track.duration) : 'To‘liq'}
                </span>
                <span
                  className={`absolute bottom-2.5 right-2.5 w-11 h-11 rounded-full bg-[#1DB954] text-black flex items-center justify-center shadow-xl transition-all ${
                    active
                      ? 'opacity-100'
                      : 'opacity-90 sm:opacity-0 sm:translate-y-1 sm:group-hover:opacity-100 sm:group-hover:translate-y-0'
                  }`}
                >
                  {active && isPlaying ? (
                    <Pause size={18} fill="currentColor" />
                  ) : (
                    <Play size={18} fill="currentColor" className="ml-0.5" />
                  )}
                </span>
              </div>

              <div className="p-3.5 space-y-2.5">
                <div>
                  <p
                    className={`text-sm font-semibold line-clamp-2 leading-snug ${
                      active ? 'text-[#1DB954]' : 'text-white'
                    }`}
                  >
                    {track.title}
                  </p>
                  <p className="text-xs text-neutral-400 truncate mt-1">
                    {track.artist}
                    {track.viewsText ? ` · ${track.viewsText}` : ''}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-white/6 gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handlePlayWithOptionalVideo(track, tracks, false)}
                      className="text-xs font-semibold text-[#1DB954] hover:underline cursor-pointer"
                    >
                      {active && isPlaying ? 'To‘xtatish' : 'Audio'}
                    </button>
                    <span className="text-neutral-600" aria-hidden="true">
                      ·
                    </span>
                    <button
                      onClick={() => handlePlayWithOptionalVideo(track, tracks, true)}
                      className="text-xs font-medium text-neutral-300 hover:text-white cursor-pointer"
                    >
                      Video ko‘rish
                    </button>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      onClick={() => toggleLikeTrack(track)}
                      className={`min-h-[38px] min-w-[36px] flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                        liked
                          ? 'text-[#1DB954] hover:bg-white/10'
                          : 'text-neutral-400 hover:text-white hover:bg-white/10'
                      }`}
                      title="Sevimlilar"
                      aria-label="Sevimlilar"
                    >
                      <Heart size={15} fill={liked ? 'currentColor' : 'none'} />
                    </button>
                    <button
                      onClick={() => addToQueue(track)}
                      className="min-h-[38px] min-w-[36px] flex items-center justify-center rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                      title="Navbatga qo‘shish"
                      aria-label="Navbatga qo‘shish"
                    >
                      <ListEnd size={15} />
                    </button>
                    <button
                      onClick={() => setPlaylistModalTrack(track)}
                      className="min-h-[38px] min-w-[34px] flex items-center justify-center rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                      title="Pleylistga qo‘shish"
                      aria-label="Pleylistga qo‘shish"
                    >
                      <ListPlus size={15} />
                    </button>
                    <button
                      onClick={() => downloadTrack(track)}
                      disabled={isDl}
                      className="min-h-[38px] min-w-[34px] flex items-center justify-center rounded-lg text-neutral-400 hover:text-[#1DB954] hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
                      title="MP3 musiqa formatda yuklab olish"
                      aria-label="MP3 musiqa formatda yuklab olish"
                    >
                      {isDl ? (
                        <Loader2 size={15} className="animate-spin text-[#1DB954]" />
                      ) : (
                        <Download size={15} />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-5 pb-8">
      {/* Header + Connected YouTube Account Bar */}
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1
            className="font-extrabold font-display text-white"
            style={{ fontSize: 'var(--text-h1)' }}
          >
            YouTube
          </h1>
          <p className="text-xs sm:text-sm text-neutral-400 mt-0.5">
            Jonli to‘liq videolar, musiqalar, shaxsiy pleylistlar va obunalaringiz bir joyda
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <GoogleYouTubeSignInButton compact />
          <button
            onClick={() => setShowYouTubeVideo(!showYouTubeVideo)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap min-h-[40px] ${
              showYouTubeVideo
                ? 'bg-[#1DB954] text-black'
                : 'bg-[#1A1A1A] text-neutral-200 border border-white/10 hover:bg-[#242424]'
            }`}
          >
            {showYouTubeVideo ? <Video size={15} /> : <VideoOff size={15} />}
            {showYouTubeVideo ? 'Video rejimi' : 'Faqat audio'}
          </button>
        </div>
      </section>

      {/* Actionable YouTube Sign-In Diagnostic Banner */}
      {ytAuthError && !ytUser && (
        <div className="rounded-2xl bg-amber-500/10 border border-amber-500/25 p-4 text-xs sm:text-sm text-amber-100 space-y-2.5">
          <div className="flex items-start justify-between gap-3">
            <p className="leading-relaxed">{ytAuthError}</p>
            <button
              type="button"
              onClick={clearYtAuthError}
              className="p-1 rounded-lg text-amber-200/80 hover:text-white cursor-pointer shrink-0"
              aria-label="Yopish"
            >
              <X size={16} />
            </button>
          </div>
          {ytAuthErrorCode === 'auth/unauthorized-domain' && typeof window !== 'undefined' && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(window.location.hostname).catch(() => {});
                  showToast(`Domen nusxalandi: ${window.location.hostname}`, 'success');
                }}
                className="px-3 py-1.5 rounded-lg bg-amber-400 text-black text-xs font-semibold hover:bg-amber-300 cursor-pointer"
              >
                Domenni nusxalash ({window.location.hostname})
              </button>
              <span className="text-[11px] text-amber-200/80">
                Akkauntga kirmasdan ham YouTube qidiruv va tinglash to‘liq ishlaydi!
              </span>
            </div>
          )}
        </div>
      )}

      {/* Live YouTube Search & Direct Link Input */}
      <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search
            size={18}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Istalgan qo‘shiq, klip, ijrochi yoki YouTube havolasini yozing..."
            className="w-full pl-10 pr-10 py-3 rounded-xl bg-[#1A1A1A] border border-white/10 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#1DB954]"
          />
          {query && (
            <button
              type="button"
              onClick={clearSearch}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-neutral-400 hover:text-white cursor-pointer"
              aria-label="Tozalash"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <button
          type="submit"
          disabled={isSearching}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#1DB954] text-black text-sm font-semibold hover:bg-[#1ED760] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap min-h-[44px]"
        >
          {isSearching ? <Loader2 size={16} className="animate-spin" /> : <Link2 size={16} />}
          YouTube’dan izlash
        </button>
      </form>

      {/* YouTube-Native Navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-1 -mx-1 px-1">
        {(
          [
            { id: 'feed', label: 'Tavsiyalar', icon: Tv },
            { id: 'liked', label: 'Yoqtirganlarim', icon: ThumbsUp },
            { id: 'playlists', label: 'Pleylistlarim', icon: ListMusic },
            { id: 'subscriptions', label: 'Obunalarim', icon: Users },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                setSubTab(tab.id);
                setOpenedPlaylist(null);
                setOpenedChannel(null);
              }}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[40px] ${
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

      {/* TAB 1: LIVE FEED & SEARCH RESULTS */}
      {subTab === 'feed' && (
        <div className="space-y-4">
          {searchResults !== null ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-neutral-400">
                  “{query}” bo‘yicha {searchResults.length} ta to‘liq natija
                  {searchMode === 'account' ? ' · YouTube akkaunt orqali' : ''}
                </p>
                <button
                  onClick={clearSearch}
                  className="text-xs font-semibold text-[#1DB954] hover:underline cursor-pointer shrink-0"
                >
                  Tavsiyalarga qaytish
                </button>
              </div>
              {renderVideoGrid(searchResults, 'Natija topilmadi. Boshqa nom bilan izlab ko‘ring.')}
            </>
          ) : (
            <>
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-1 -mx-1 px-1">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => setCategory(cat.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[38px] ${
                      category === cat.id
                        ? 'bg-[#1DB954] text-black font-semibold'
                        : 'bg-[#181818] text-neutral-300 hover:bg-[#242424]'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              {loadingFeed ? (
                <div className="sado-video-grid">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="rounded-xl bg-[#181818] overflow-hidden animate-pulse">
                      <div className="aspect-video bg-white/8" />
                      <div className="p-3.5 space-y-2">
                        <div className="h-4 w-4/5 rounded bg-white/8" />
                        <div className="h-3 w-1/2 rounded bg-white/6" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                renderVideoGrid(feedTracks, 'Hozircha videolar yuklanmadi.')
              )}
            </>
          )}
        </div>
      )}

      {/* ACCOUNT-POWERED TABS (Require Google/YouTube Sign-In) */}
      {subTab !== 'feed' && !ytUser && (
        <div className="rounded-2xl bg-[#181818] border border-white/10 p-6 sm:p-10 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#1DB954]/15 text-[#1DB954] mx-auto flex items-center justify-center">
            <Tv size={26} />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="text-lg font-bold font-display text-white">
              YouTube akkauntingizni ulang
            </h2>
            <p className="text-xs sm:text-sm text-neutral-400 leading-relaxed">
              Google / YouTube akkauntingiz bilan kiring — barcha yoqtirgan videolaringiz, shaxsiy
              pleylistlaringiz va obuna bo‘lgan kanallaringiz to‘g‘ridan-to‘g‘ri Sado ichida
              ochiladi.
            </p>
          </div>
          <div className="pt-1 flex justify-center">
            <GoogleYouTubeSignInButton />
          </div>
        </div>
      )}

      {/* SIGNED-IN AFTER RELOAD (Token cleared from memory for security — 1-click refresh) */}
      {subTab !== 'feed' && ytUser && !ytToken && (
        <div className="rounded-2xl bg-[#181818] border border-white/10 p-6 sm:p-10 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#1DB954]/15 text-[#1DB954] mx-auto flex items-center justify-center">
            <Tv size={26} />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="text-lg font-bold font-display text-white">
              Salom, {ytUser.displayName || 'YouTube foydalanuvchi'}!
            </h2>
            <p className="text-xs sm:text-sm text-neutral-400 leading-relaxed">
              Xavfsizlik sabab sahifa yangilanganda YouTube ruxsatini bir bosishda tasdiqlash
              kerak — shundan so‘ng shaxsiy pleylist, yoqtirgan videolar va obunalaringiz darhol
              yuklanadi.
            </p>
          </div>
          <div className="pt-1 flex justify-center">
            <button
              type="button"
              onClick={connectYouTubeAccount}
              disabled={isYouTubeConnecting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1DB954] text-black text-sm font-semibold hover:bg-[#1ED760] transition-colors cursor-pointer disabled:opacity-60 min-h-[44px]"
            >
              {isYouTubeConnecting ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Tv size={16} />
              )}
              {isYouTubeConnecting ? 'Yuklanmoqda...' : 'YouTube ma’lumotlarini yuklash'}
            </button>
          </div>
        </div>
      )}

      {/* SIGNED-IN ACCOUNT TABS */}
      {subTab !== 'feed' && ytUser && ytToken && (
        <div className="space-y-4">
          {accountError && (
            <div className="rounded-xl bg-red-500/10 border border-red-500/25 px-4 py-3 text-xs text-red-200 flex items-center justify-between gap-2">
              <span>{accountError}</span>
              <button
                onClick={() => loadAccountTabData(subTab)}
                className="text-xs font-semibold text-white underline cursor-pointer"
              >
                Qayta yuklash
              </button>
            </div>
          )}

          {loadingAccountTab ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="rounded-xl bg-[#181818] overflow-hidden animate-pulse">
                  <div className="aspect-video bg-white/8" />
                  <div className="p-3.5 space-y-2">
                    <div className="h-4 w-3/4 rounded bg-white/8" />
                    <div className="h-3 w-1/2 rounded bg-white/6" />
                  </div>
                </div>
              ))}
            </div>
          ) : subTab === 'liked' ? (
            <div className="space-y-4">
              {myLiked.length > 0 && (
                <div className="flex items-center justify-between">
                  <p className="text-xs text-neutral-400">
                    Yoqtirilgan YouTube videolaringiz ({myLiked.length})
                  </p>
                  <button
                    onClick={() => playQueue(myLiked, 0)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1DB954] text-black text-xs font-semibold hover:bg-[#1ED760] cursor-pointer"
                  >
                    <Play size={14} fill="currentColor" />
                    Barchasini ijro etish
                  </button>
                </div>
              )}
              {renderVideoGrid(
                myLiked,
                'YouTube akkauntingizda yoqtirilgan videolar topilmadi.'
              )}
            </div>
          ) : subTab === 'playlists' ? (
            openedPlaylist ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    onClick={() => setOpenedPlaylist(null)}
                    className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-300 hover:text-white cursor-pointer"
                  >
                    <ArrowLeft size={16} />
                    Pleylistlarimga qaytish
                  </button>
                  {openedPlaylistTracks.length > 0 && (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => playQueue(openedPlaylistTracks, 0)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1DB954] text-black text-xs font-semibold cursor-pointer"
                      >
                        <Play size={14} fill="currentColor" />
                        Barchasini ijro
                      </button>
                      <button
                        onClick={handleImportYTPlaylistToSado}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 text-white text-xs font-medium hover:bg-white/15 cursor-pointer"
                      >
                        <ListPlus size={14} />
                        Sado’ga saqlash
                      </button>
                    </div>
                  )}
                </div>

                <div>
                  <h2 className="text-xl font-bold font-display text-white">
                    {openedPlaylist.title}
                  </h2>
                  <p className="text-xs text-neutral-400 mt-0.5">
                    {openedPlaylistTracks.length} ta video
                  </p>
                </div>

                {loadingDrilldown ? (
                  <div className="py-12 flex justify-center">
                    <Loader2 size={24} className="animate-spin text-[#1DB954]" />
                  </div>
                ) : (
                  renderVideoGrid(openedPlaylistTracks, 'Ushbu pleylistda ochiq videolar yo‘q.')
                )}
              </div>
            ) : myPlaylists.length === 0 ? (
              <div className="rounded-2xl bg-[#181818] border border-white/8 p-8 text-center">
                <p className="text-sm text-neutral-300">
                  YouTube akkauntingizda pleylistlar topilmadi.
                </p>
              </div>
            ) : (
              <div className="sado-video-grid">
                {myPlaylists.map((pl) => (
                  <button
                    key={pl.id}
                    onClick={() => handleOpenYTPlaylist(pl)}
                    className="group rounded-xl bg-[#181818] hover:bg-[#222222] transition-colors overflow-hidden text-left cursor-pointer"
                  >
                    <div className="relative aspect-video bg-black">
                      <TrackArtwork
                        src={pl.thumbnail}
                        alt={pl.title}
                        source="youtube"
                        className="w-full h-full rounded-none"
                        iconSize={32}
                      />
                      <span className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-md bg-black/80 text-xs font-mono tabular-nums text-white">
                        {pl.itemCount} video
                      </span>
                    </div>
                    <div className="p-3.5">
                      <p className="text-sm font-semibold text-white truncate">{pl.title}</p>
                      {pl.description && (
                        <p className="text-xs text-neutral-400 line-clamp-1 mt-0.5">
                          {pl.description}
                        </p>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )
          ) : openedChannel ? (
            <div className="space-y-4">
              <button
                onClick={() => setOpenedChannel(null)}
                className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-300 hover:text-white cursor-pointer"
              >
                <ArrowLeft size={16} />
                Obunalarimga qaytish
              </button>
              <div className="flex items-center gap-3">
                <TrackArtwork
                  src={openedChannel.thumbnail}
                  alt={openedChannel.title}
                  source="youtube"
                  className="w-12 h-12 rounded-full"
                  iconSize={20}
                />
                <div>
                  <h2 className="text-lg font-bold font-display text-white">
                    {openedChannel.title}
                  </h2>
                  <p className="text-xs text-neutral-400">So‘nggi videolari</p>
                </div>
              </div>
              {loadingDrilldown ? (
                <div className="py-12 flex justify-center">
                  <Loader2 size={24} className="animate-spin text-[#1DB954]" />
                </div>
              ) : (
                renderVideoGrid(openedChannelTracks, 'Ushbu kanalda videolar topilmadi.')
              )}
            </div>
          ) : mySubs.length === 0 ? (
            <div className="rounded-2xl bg-[#181818] border border-white/8 p-8 text-center">
              <p className="text-sm text-neutral-300">Obuna bo‘lgan kanallaringiz topilmadi.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {mySubs.map((sub) => (
                <button
                  key={sub.channelId}
                  onClick={() => handleOpenYTChannel(sub)}
                  className="flex items-center gap-3 p-3 rounded-xl bg-[#181818] hover:bg-[#232323] transition-colors text-left cursor-pointer"
                >
                  <TrackArtwork
                    src={sub.thumbnail}
                    alt={sub.title}
                    source="youtube"
                    className="w-12 h-12 rounded-full"
                    iconSize={20}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-white truncate">{sub.title}</p>
                    <p className="text-xs text-neutral-400 truncate mt-0.5">
                      So‘nggi videolarni ko‘rish
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

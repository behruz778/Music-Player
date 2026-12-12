import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bell,
  Clock,
  Download,
  Headphones,
  Heart,
  ListEnd,
  ListPlus,
  Loader2,
  LogIn,
  MoreVertical,
  Play,
  Radio,
  RefreshCw,
  Search,
  Sliders,
  Sparkles,
  Trash2,
  Video,
  X,
  Youtube,
} from 'lucide-react';
import { useUnifiedPlayer } from '../context/UnifiedPlayerContext';
import { UnifiedTrack, YouTubeCategory } from '../types/media';
import {
  fetchLiveYouTubeTrending,
  MAIN_YOUTUBE_TRACKS,
  searchYouTubeTracks,
} from '../services/youtubeApi';
import {
  fetchMyLikedYouTubeVideos,
  fetchMyYouTubePlaylists,
  fetchMyYouTubeSubscriptions,
  fetchYouTubePlaylistTracks,
  YouTubeSubscription,
  YouTubeUserPlaylist,
} from '../services/youtubeAuth';
import { formatTime } from '../utils/format';
import { TrackArtwork } from '../components/TrackArtwork';

type FeedChipId = YouTubeCategory | 'subscriptions' | 'watch_later' | 'yt_liked';

const CATEGORY_CHIPS: { id: FeedChipId; label: string }[] = [
  { id: 'all', label: 'Barchasi' },
  { id: 'subscriptions', label: 'Obunalar' },
  { id: 'music', label: 'Musiqa' },
  { id: 'uzbek', label: 'O‘zbekcha' },
  { id: 'live', label: 'Jonli' },
  { id: 'gaming', label: 'O‘yinlar' },
  { id: 'podcasts', label: 'Podkastlar' },
  { id: 'rap', label: 'O‘zbek Rep' },
  { id: 'lofi', label: 'Lo-Fi' },
  { id: 'hits', label: 'Jahon Xitlari' },
  { id: 'watch_later', label: 'Keyinroq' },
];

export const YouTubeView: React.FC = () => {
  const {
    settings,
    openVideoPlayer,
    playTrack,
    addToQueue,
    isTrackLiked,
    toggleLikeTrack,
    isInWatchLater,
    toggleWatchLater,
    watchLater,
    watchProgress,
    setPlaylistModalTrack,
    downloadTrack,
    downloadingIds,
    ytUser,
    ytToken,
    ytChannel,
    isYouTubeConnecting,
    connectYouTubeAccount,
    notifications,
    unreadNotificationCount,
    markNotificationsRead,
    clearNotifications,
    currentTrack,
    isPlaying,
    eqSettings,
    setIsEqOpen,
  } = useUnifiedPlayer();

  const [activeChip, setActiveChip] = useState<FeedChipId>('all');
  const [feedVideos, setFeedVideos] = useState<UnifiedTrack[]>(MAIN_YOUTUBE_TRACKS.slice(0, 12));
  const [isLoadingFeed, setIsLoadingFeed] = useState(false);

  // Pull-to-Refresh state (main YouTube feed & category chips only)
  const rootRef = useRef<HTMLDivElement | null>(null);
  const pullStartYRef = useRef<number | null>(null);
  const pullStartXRef = useRef<number | null>(null);
  const pullActiveRef = useRef(false);
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Expandable 300ms debounced search bar
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<UnifiedTrack[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchModeLabel, setSearchModeLabel] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Notifications popover
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement | null>(null);

  // Video card context menu
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  // YouTube Account Subscriptions & Playlists
  const [subscriptions, setSubscriptions] = useState<YouTubeSubscription[]>([]);
  const [ytPlaylists, setYtPlaylists] = useState<YouTubeUserPlaylist[]>([]);
  const [ytLiked, setYtLiked] = useState<UnifiedTrack[]>([]);
  const [selectedPlaylistItems, setSelectedPlaylistItems] = useState<{
    title: string;
    tracks: UnifiedTrack[];
  } | null>(null);
  const [isLoadingAccount, setIsLoadingAccount] = useState(false);

  // Close popovers on outside click
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (!(e.target as HTMLElement).closest('[data-video-menu]')) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  // Load feed when category chip changes
  useEffect(() => {
    if (activeChip === 'watch_later') {
      setFeedVideos(watchLater);
      return;
    }
    if (activeChip === 'subscriptions' || activeChip === 'yt_liked') {
      return;
    }

    let cancelled = false;
    setIsLoadingFeed(true);
    fetchLiveYouTubeTrending(activeChip)
      .then((tracks) => {
        if (!cancelled && tracks.length > 0) {
          setFeedVideos(tracks);
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingFeed(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeChip, watchLater]);

  // Load YouTube account data when signed in & viewing subscriptions
  useEffect(() => {
    if (!ytToken || activeChip !== 'subscriptions') return;
    let cancelled = false;
    setIsLoadingAccount(true);
    Promise.allSettled([
      fetchMyYouTubeSubscriptions(ytToken),
      fetchMyYouTubePlaylists(ytToken),
      fetchMyLikedYouTubeVideos(ytToken),
    ])
      .then(([subsRes, plRes, likedRes]) => {
        if (cancelled) return;
        if (subsRes.status === 'fulfilled') setSubscriptions(subsRes.value);
        if (plRes.status === 'fulfilled') setYtPlaylists(plRes.value);
        if (likedRes.status === 'fulfilled') setYtLiked(likedRes.value);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingAccount(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeChip, ytToken]);

  // 300ms Debounced Ultra-Fast YouTube Search (cached via memory + sessionStorage)
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setSearchResults([]);
      setIsSearching(false);
      setSearchModeLabel('');
      return;
    }

    let cancelled = false;
    setIsSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await searchYouTubeTracks(trimmed, settings.youtubeApiKey);
        if (!cancelled) {
          setSearchResults(res.tracks);
          setSearchModeLabel(
            res.mode === 'direct'
              ? 'YouTube havola aniqlandi'
              : res.mode === 'account'
              ? 'YouTube akkaunt qidiruvi'
              : res.mode === 'api'
              ? 'YouTube API v3'
              : 'Tezkor YouTube qidiruv'
          );
        }
      } finally {
        if (!cancelled) setIsSearching(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery, settings.youtubeApiKey]);

  const handleOpenSearch = () => {
    setSearchOpen(true);
    window.setTimeout(() => searchInputRef.current?.focus(), 60);
  };

  const handleOpenChannelSearch = useCallback((channelName: string) => {
    setSearchOpen(true);
    setSearchQuery(channelName);
  }, []);

  const handleOpenYtPlaylist = async (pl: YouTubeUserPlaylist) => {
    if (!ytToken) return;
    setIsLoadingAccount(true);
    try {
      const items = await fetchYouTubePlaylistTracks(pl.id, ytToken);
      setSelectedPlaylistItems({ title: pl.title, tracks: items });
    } finally {
      setIsLoadingAccount(false);
    }
  };

  const isShowingSearch = searchQuery.trim().length > 0;
  const canPullToRefresh =
    !isShowingSearch &&
    activeChip !== 'subscriptions' &&
    activeChip !== 'watch_later' &&
    activeChip !== 'yt_liked';

  const getScrollTop = useCallback(() => {
    const scrollEl = rootRef.current?.closest('main');
    return scrollEl ? scrollEl.scrollTop : window.scrollY;
  }, []);

  const triggerPullRefresh = useCallback(async () => {
    if (!canPullToRefresh || isRefreshing) return;
    const targetCategory = activeChip as YouTubeCategory;
    setIsRefreshing(true);
    setPullDistance(56);
    try {
      const fresh = await fetchLiveYouTubeTrending(targetCategory, true);
      if (fresh.length > 0) {
        setFeedVideos(fresh);
      }
    } finally {
      setIsRefreshing(false);
      setPullDistance(0);
    }
  }, [activeChip, canPullToRefresh, isRefreshing]);

  const handleTouchStart = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      if (!canPullToRefresh || isRefreshing || e.touches.length !== 1) return;
      if (getScrollTop() > 0) return;
      pullStartYRef.current = e.touches[0].clientY;
      pullStartXRef.current = e.touches[0].clientX;
      pullActiveRef.current = true;
    },
    [canPullToRefresh, getScrollTop, isRefreshing]
  );

  const handleTouchMove = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      if (
        !pullActiveRef.current ||
        pullStartYRef.current === null ||
        pullStartXRef.current === null ||
        isRefreshing
      ) {
        return;
      }

      if (getScrollTop() > 0) {
        pullActiveRef.current = false;
        setPullDistance(0);
        return;
      }

      const deltaY = e.touches[0].clientY - pullStartYRef.current;
      const deltaX = Math.abs(e.touches[0].clientX - pullStartXRef.current);

      // Ignore horizontal swipes (category chips / iOS edge back)
      if (deltaX > Math.abs(deltaY) * 1.15 && deltaX > 10) {
        pullActiveRef.current = false;
        setPullDistance(0);
        return;
      }

      if (deltaY <= 0) {
        setPullDistance(0);
        return;
      }

      const damped = Math.min(112, Math.round(deltaY * 0.55));
      setPullDistance(damped);
    },
    [getScrollTop, isRefreshing]
  );

  const handleTouchEnd = useCallback(() => {
    if (!pullActiveRef.current) return;
    pullActiveRef.current = false;
    pullStartYRef.current = null;
    pullStartXRef.current = null;

    if (pullDistance > 70 && canPullToRefresh && !isRefreshing) {
      void triggerPullRefresh();
    } else {
      setPullDistance(0);
    }
  }, [canPullToRefresh, isRefreshing, pullDistance, triggerPullRefresh]);

  const displayedVideos = isShowingSearch
    ? searchResults
    : activeChip === 'watch_later'
    ? watchLater
    : feedVideos;

  return (
    <div
      ref={rootRef}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      className="space-y-4 pb-8"
    >
      {/* ================================================================
          Clean YouTube Dark Top Header with Universal Safe-Area Support
         ================================================================ */}
      <header className="sticky top-0 z-30 -mx-4 sm:-mx-6 px-4 sm:px-6 safe-header pb-3 bg-[#0A0A0C]/92 backdrop-blur-xl border-b border-white/[0.07]">
        <div className="flex items-center justify-between gap-2.5">
          {/* Left Branding (collapses nicely on mobile when search is expanded) */}
          {!searchOpen && (
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#FF0033] to-[#FF2D55] flex items-center justify-center shadow-lg shadow-[#FF0033]/30 shrink-0">
                <Youtube size={20} className="text-white" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-base sm:text-lg font-extrabold font-display tracking-tight text-white">
                    Sado Video
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#FF2D55]/20 text-[#FF2D55]">
                    HD
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Expandable Search Bar */}
          {searchOpen ? (
            <div className="flex-1 flex items-center gap-2 animate-spring-in">
              <div className="relative flex-1">
                <Search
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
                />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="YouTube qidirish yoki havola joylashtirish..."
                  className="w-full min-h-[44px] h-11 pl-10 pr-11 rounded-full bg-[#16161B] border border-white/[0.14] text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#FF2D55] transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      searchInputRef.current?.focus();
                    }}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-neutral-300 cursor-pointer"
                    aria-label="Tozalash"
                  >
                    <X size={15} />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setSearchOpen(false);
                  setSearchQuery('');
                }}
                className="min-h-[44px] px-3.5 h-11 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-xs font-semibold text-neutral-200 cursor-pointer shrink-0"
              >
                Bekor
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 shrink-0">
              {/* Desktop quick search pill / Mobile 44x44 search icon */}
              <button
                type="button"
                onClick={handleOpenSearch}
                className="min-w-[44px] min-h-[44px] h-11 px-3 sm:px-4 rounded-full bg-[#16161B] hover:bg-[#1E1E24] border border-white/[0.1] flex items-center justify-center gap-2 text-xs text-neutral-400 hover:text-white transition-colors cursor-pointer"
                aria-label="YouTube qidirish"
              >
                <Search size={17} className="text-neutral-200" />
                <span className="hidden sm:inline">YouTube video yoki qo‘shiq qidirish...</span>
              </button>

              {/* On-Demand Equalizer Trigger Button */}
              <button
                type="button"
                onClick={() => setIsEqOpen(true)}
                className={`relative min-w-[44px] min-h-[44px] w-11 h-11 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                  eqSettings.enabled && (eqSettings.preset !== 'flat' || (eqSettings.reverb ?? 0) > 0)
                    ? 'bg-[#FF9F0A]/15 border-[#FF9F0A]/40 text-[#FF9F0A]'
                    : 'bg-[#16161B] hover:bg-[#1E1E24] border-white/[0.1] text-neutral-200 hover:text-white'
                }`}
                aria-label="Ekvalayzer"
                title="Ekvalayzerni ochish"
              >
                <Sliders size={17} />
              </button>

              {/* Working Notification Bell with Popover */}
              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  onClick={() => {
                    const next = !notifOpen;
                    setNotifOpen(next);
                    if (next) markNotificationsRead();
                  }}
                  className="relative min-w-[44px] min-h-[44px] w-11 h-11 rounded-full bg-[#16161B] hover:bg-[#1E1E24] border border-white/[0.1] flex items-center justify-center text-neutral-200 hover:text-white transition-colors cursor-pointer"
                  aria-label="Bildirishnomalar"
                  title="Bildirishnomalar"
                >
                  <Bell size={18} />
                  {unreadNotificationCount > 0 && (
                    <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#FF2D55] text-[10px] font-bold text-white flex items-center justify-center">
                      {unreadNotificationCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 top-11 w-80 max-w-[calc(100vw-2rem)] rounded-2xl liquid-glass-strong p-3 z-50 animate-spring-in">
                    <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-white/[0.08]">
                      <span className="text-xs font-bold text-white">Bildirishnomalar</span>
                      {notifications.length > 0 && (
                        <button
                          type="button"
                          onClick={clearNotifications}
                          className="text-[11px] text-neutral-400 hover:text-red-400 flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 size={11} /> Tozalash
                        </button>
                      )}
                    </div>

                    {notifications.length === 0 ? (
                      <p className="text-xs text-neutral-400 text-center py-6">
                        Yangi bildirishnomalar yo‘q
                      </p>
                    ) : (
                      <div className="max-h-72 overflow-y-auto space-y-1.5">
                        {notifications.map((n) => (
                          <div
                            key={n.id}
                            onClick={() => {
                              if (n.track) {
                                if (n.track.youtubeId) openVideoPlayer(n.track);
                                else playTrack(n.track);
                                setNotifOpen(false);
                              }
                            }}
                            className={`p-2.5 rounded-xl bg-white/[0.04] border border-white/[0.06] ${
                              n.track ? 'cursor-pointer hover:bg-white/[0.08]' : ''
                            }`}
                          >
                            <p className="text-xs font-semibold text-white">{n.title}</p>
                            <p className="text-[11px] text-neutral-400 mt-0.5 leading-snug">
                              {n.body}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Horizontally Scrollable Glassmorphic Category Chips */}
        {!isShowingSearch && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-3 pb-0.5">
            {CATEGORY_CHIPS.map((chip) => {
              const active = activeChip === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => {
                    setActiveChip(chip.id);
                    setSelectedPlaylistItems(null);
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                    active
                      ? 'bg-[#FF2D55] text-white shadow-md shadow-[#FF2D55]/30 border border-[#FF2D55]'
                      : 'liquid-glass-chip text-neutral-200'
                  }`}
                >
                  {chip.label}
                  {chip.id === 'watch_later' && watchLater.length > 0 && (
                    <span className="ml-1.5 opacity-80 font-mono text-[10px]">
                      {watchLater.length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </header>

      {/* Pull-to-Refresh Compact Top Indicator (Main Feed & Category Chips Only) */}
      {canPullToRefresh && (pullDistance > 10 || isRefreshing) && (
        <div
          className="flex items-center justify-center overflow-hidden transition-[height,opacity] duration-150"
          style={{
            height: `${isRefreshing ? 48 : Math.min(76, Math.max(0, pullDistance - 8))}px`,
            opacity: isRefreshing ? 1 : Math.min(1, pullDistance / 52),
          }}
          aria-live="polite"
        >
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#16161B] border border-white/[0.12] shadow-lg text-xs font-semibold text-neutral-200">
            {isRefreshing ? (
              <>
                <Loader2 size={14} className="animate-spin text-[#FF2D55]" />
                <span>Yangilanmoqda...</span>
              </>
            ) : (
              <>
                <RefreshCw
                  size={14}
                  className={`transition-colors ${
                    pullDistance > 70 ? 'text-[#FF2D55]' : 'text-neutral-400'
                  }`}
                  style={{ transform: `rotate(${Math.min(360, pullDistance * 3)}deg)` }}
                />
                <span>{pullDistance > 70 ? 'Yangilash uchun qo‘yib yuboring' : 'Yangilash uchun torting'}</span>
              </>
            )}
          </div>
        </div>
      )}

      {/* Search Status Row */}
      {isShowingSearch && (
        <div className="flex items-center justify-between text-xs text-neutral-400 px-1">
          <div className="flex items-center gap-2">
            {isSearching ? (
              <Loader2 size={14} className="animate-spin text-[#FF2D55]" />
            ) : (
              <Sparkles size={14} className="text-[#FF2D55]" />
            )}
            <span>
              {isSearching
                ? `"${searchQuery}" qidirilmoqda...`
                : `"${searchQuery}" bo‘yicha ${searchResults.length} ta natija`}
            </span>
          </div>
          {searchModeLabel && (
            <span className="text-[11px] text-neutral-500 hidden sm:inline">{searchModeLabel}</span>
          )}
        </div>
      )}

      {/* ================================================================
          SUBSCRIPTIONS / YOUTUBE ACCOUNT VIEW
         ================================================================ */}
      {!isShowingSearch && activeChip === 'subscriptions' ? (
        <div className="space-y-6">
          {!ytUser ? (
            <div className="rounded-3xl bg-[#121215] border border-white/[0.08] p-8 text-center space-y-4 max-w-lg mx-auto">
              <div className="w-14 h-14 rounded-2xl bg-[#FF2D55]/15 text-[#FF2D55] flex items-center justify-center mx-auto">
                <Youtube size={28} />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-lg font-bold font-display text-white">
                  YouTube obunalaringizni ulang
                </h2>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  Google akkauntingiz bilan kiring — sevimli kanallaringiz, yoqtirgan videolaringiz va shaxsiy pleylistlaringiz shu yerda ko‘rinadi.
                </p>
              </div>
              <button
                type="button"
                onClick={connectYouTubeAccount}
                disabled={isYouTubeConnecting}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#FF2D55] hover:bg-[#FF375F] text-white text-xs font-bold shadow-lg shadow-[#FF2D55]/30 cursor-pointer disabled:opacity-50"
              >
                {isYouTubeConnecting ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <LogIn size={15} />
                )}
                <span>YouTube akkauntga kirish</span>
              </button>
            </div>
          ) : isLoadingAccount ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="space-y-2.5">
                  <div className="aspect-video rounded-2xl sado-skeleton" />
                  <div className="h-4 w-3/4 rounded sado-skeleton" />
                  <div className="h-3 w-1/2 rounded sado-skeleton" />
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-6">
              {ytChannel && (
                <div className="rounded-2xl bg-[#121215] border border-white/[0.08] p-4 flex items-center gap-3">
                  {ytChannel.avatar && (
                    <img
                      src={ytChannel.avatar}
                      alt={ytChannel.title}
                      loading="lazy"
                      decoding="async"
                      className="w-11 h-11 rounded-full object-cover"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">{ytChannel.title}</p>
                    <p className="text-xs text-neutral-400">
                      {subscriptions.length} ta obuna · {ytPlaylists.length} ta pleylist
                    </p>
                  </div>
                </div>
              )}

              {/* Subscriptions Row */}
              {subscriptions.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-sm font-bold text-white">Obuna bo‘lgan kanallar</h3>
                  <div className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-1">
                    {subscriptions.map((sub) => (
                      <button
                        key={sub.channelId}
                        type="button"
                        onClick={() => handleOpenChannelSearch(sub.title)}
                        className="flex flex-col items-center gap-1.5 w-20 shrink-0 cursor-pointer group"
                      >
                        <img
                          src={sub.thumbnail}
                          alt={sub.title}
                          loading="lazy"
                          decoding="async"
                          className="w-14 h-14 rounded-full object-cover border-2 border-white/10 group-hover:border-[#FF2D55] transition-colors"
                        />
                        <span className="text-[11px] text-neutral-300 truncate w-full text-center group-hover:text-white">
                          {sub.title}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* User YouTube Playlists */}
              {ytPlaylists.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-sm font-bold text-white">YouTube pleylistlarim</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                    {ytPlaylists.map((pl) => (
                      <button
                        key={pl.id}
                        type="button"
                        onClick={() => handleOpenYtPlaylist(pl)}
                        className="rounded-2xl bg-[#121215] border border-white/[0.08] overflow-hidden text-left hover:border-white/20 transition-colors cursor-pointer"
                      >
                        <div className="aspect-video bg-[#1A1A1F] relative">
                          <TrackArtwork
                            src={pl.thumbnail}
                            alt={pl.title}
                            className="w-full h-full rounded-none"
                          />
                          <span className="absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded bg-black/80 text-[10px] font-mono text-white">
                            {pl.itemCount} video
                          </span>
                        </div>
                        <div className="p-2.5">
                          <p className="text-xs font-semibold text-white truncate">{pl.title}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Selected Playlist or Liked Videos */}
              {(selectedPlaylistItems ? selectedPlaylistItems.tracks : ytLiked).length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-white">
                      {selectedPlaylistItems ? selectedPlaylistItems.title : 'Yoqtirgan videolarim'}
                    </h3>
                    {selectedPlaylistItems && (
                      <button
                        type="button"
                        onClick={() => setSelectedPlaylistItems(null)}
                        className="text-xs text-[#FF2D55] cursor-pointer"
                      >
                        Yoqtirganlarga qaytish
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {(selectedPlaylistItems ? selectedPlaylistItems.tracks : ytLiked).map(
                      (video, _idx, arr) => (
                        <VideoFeedCard
                          key={video.id}
                          video={video}
                          allVideos={arr}
                          watchRatio={watchProgress[video.id] || 0}
                          isCurrent={currentTrack?.id === video.id}
                          isPlaying={isPlaying}
                          liked={isTrackLiked(video.id)}
                          savedLater={isInWatchLater(video.id)}
                          isDownloading={Boolean(downloadingIds[video.id])}
                          menuOpen={openMenuId === video.id}
                          onToggleMenu={() =>
                            setOpenMenuId((prev) => (prev === video.id ? null : video.id))
                          }
                          onPlayVideo={() => openVideoPlayer(video, arr)}
                          onPlayAudio={() => playTrack(video, arr)}
                          onLike={() => toggleLikeTrack(video)}
                          onWatchLater={() => toggleWatchLater(video)}
                          onQueue={() => addToQueue(video)}
                          onPlaylist={() => setPlaylistModalTrack(video)}
                          onDownload={() => downloadTrack(video)}
                        />
                      )
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        /* ================================================================
           MAIN VIDEO FEED CARDS GRID (16:9 YouTube Dark Layout)
           ================================================================ */
        <>
          {isLoadingFeed || isSearching ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="space-y-2.5">
                  <div className="aspect-video rounded-2xl sado-skeleton" />
                  <div className="flex gap-3 pt-1">
                    <div className="w-9 h-9 rounded-full sado-skeleton shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3.5 w-4/5 rounded sado-skeleton" />
                      <div className="h-3 w-1/2 rounded sado-skeleton" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : displayedVideos.length === 0 ? (
            <div className="rounded-3xl bg-[#121215] border border-white/[0.08] p-10 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-white/[0.06] flex items-center justify-center text-neutral-400 mx-auto">
                {activeChip === 'watch_later' ? <Clock size={22} /> : <Radio size={22} />}
              </div>
              <p className="text-sm font-semibold text-white">
                {activeChip === 'watch_later'
                  ? '«Keyinroq ko‘rish» ro‘yxati bo‘sh'
                  : 'Natijalar topilmadi'}
              </p>
              <p className="text-xs text-neutral-400 max-w-sm mx-auto">
                {activeChip === 'watch_later'
                  ? 'Istalgan video kartasidagi soat tugmasini bosib keyinroq ko‘rish uchun saqlang.'
                  : 'Boshqa kalit so‘z kiriting yoki to‘g‘ridan-to‘g‘ri YouTube havolasini joylashtiring.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-5">
              {displayedVideos.map((video) => (
                <VideoFeedCard
                  key={video.id}
                  video={video}
                  allVideos={displayedVideos}
                  watchRatio={watchProgress[video.id] || 0}
                  isCurrent={currentTrack?.id === video.id}
                  isPlaying={isPlaying}
                  liked={isTrackLiked(video.id)}
                  savedLater={isInWatchLater(video.id)}
                  isDownloading={Boolean(downloadingIds[video.id])}
                  menuOpen={openMenuId === video.id}
                  onToggleMenu={() =>
                    setOpenMenuId((prev) => (prev === video.id ? null : video.id))
                  }
                  onPlayVideo={() => openVideoPlayer(video, displayedVideos)}
                  onPlayAudio={() => playTrack(video, displayedVideos)}
                  onLike={() => toggleLikeTrack(video)}
                  onWatchLater={() => toggleWatchLater(video)}
                  onQueue={() => addToQueue(video)}
                  onPlaylist={() => setPlaylistModalTrack(video)}
                  onDownload={() => downloadTrack(video)}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};

interface VideoFeedCardProps {
  video: UnifiedTrack;
  allVideos: UnifiedTrack[];
  watchRatio: number;
  isCurrent: boolean;
  isPlaying: boolean;
  liked: boolean;
  savedLater: boolean;
  isDownloading: boolean;
  menuOpen: boolean;
  onToggleMenu: () => void;
  onPlayVideo: () => void;
  onPlayAudio: () => void;
  onLike: () => void;
  onWatchLater: () => void;
  onQueue: () => void;
  onPlaylist: () => void;
  onDownload: () => void;
}

const VideoFeedCard: React.FC<VideoFeedCardProps> = React.memo(
  ({
    video,
    watchRatio,
    isCurrent,
    isPlaying,
    liked,
    savedLater,
    isDownloading,
    menuOpen,
    onToggleMenu,
    onPlayVideo,
    onPlayAudio,
    onLike,
    onWatchLater,
    onQueue,
    onPlaylist,
    onDownload,
  }) => {
    const channelInitial = (video.artist || 'Y').trim().charAt(0).toUpperCase();

    return (
      <article
        className={`${
          menuOpen ? '' : 'sado-feed-card '
        }group flex flex-col rounded-2xl bg-[#121215] border border-white/[0.07] hover:border-white/[0.14] transition-colors overflow-visible`}
      >
        {/* 16:9 Thumbnail Container */}
        <div
          role="button"
          tabIndex={0}
          onClick={onPlayVideo}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onPlayVideo();
            }
          }}
          className="relative aspect-video w-full rounded-t-2xl overflow-hidden bg-[#18181D] cursor-pointer"
        >
          <TrackArtwork
            src={video.artwork}
            alt={video.title}
            className="w-full h-full rounded-none group-hover:scale-[1.03] transition-transform duration-300"
            iconSize={32}
          />

          {/* Subtle vignette for badges */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/20 pointer-events-none" />

          {/* Active Playing Badge or Hover Play */}
          {isCurrent ? (
            <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-[#FF0033] text-white text-[10px] font-bold flex items-center gap-1.5 shadow-md">
              {isPlaying ? (
                <div className="flex items-end gap-[2px] h-2.5">
                  <span className="w-[2px] bg-white rounded-full eq-bar-1" />
                  <span className="w-[2px] bg-white rounded-full eq-bar-2" />
                  <span className="w-[2px] bg-white rounded-full eq-bar-3" />
                </div>
              ) : (
                <Play size={10} fill="currentColor" />
              )}
              <span>{isPlaying ? 'Ijroda' : 'Pauzada'}</span>
            </div>
          ) : (
            <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
              <span className="w-12 h-12 rounded-full bg-[#FF0033]/90 text-white flex items-center justify-center shadow-xl shadow-black/60">
                <Play size={20} fill="currentColor" className="ml-0.5" />
              </span>
            </div>
          )}

          {/* Quick Audio-Only Button top-right */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onPlayAudio();
            }}
            className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-black/70 hover:bg-[#FF9F0A] hover:text-black text-white text-[10px] font-semibold flex items-center gap-1 transition-colors cursor-pointer"
            title="Faqat musiqa (audio) sifatida tinglash"
          >
            <Headphones size={11} />
            <span>Audio</span>
          </button>

          {/* Duration Badge bottom-right */}
          {video.duration > 0 && (
            <span className="absolute bottom-2.5 right-2.5 px-1.5 py-0.5 rounded-md bg-black/85 text-[11px] font-mono tabular-nums font-medium text-white">
              {formatTime(video.duration)}
            </span>
          )}

          {/* Red Watch-Progress Bar Along Bottom Edge */}
          {watchRatio > 0.02 && (
            <div className="absolute inset-x-0 bottom-0 h-[3px] bg-white/25 pointer-events-none">
              <div
                className="h-full bg-[#FF0033]"
                style={{ width: `${Math.min(100, Math.round(watchRatio * 100))}%` }}
              />
            </div>
          )}
        </div>

        {/* Metadata & Clean Inline Actions */}
        <div className="p-3.5 flex flex-col gap-3 flex-1 justify-between">
          <div className="flex items-start gap-3">
            {/* Channel Avatar */}
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#2C2C34] to-[#1A1A20] border border-white/[0.1] flex items-center justify-center text-xs font-bold text-white shrink-0 mt-0.5">
              {channelInitial}
            </div>

            <div className="min-w-0 flex-1">
              <button
                type="button"
                onClick={onPlayVideo}
                className="text-left text-[13.5px] font-bold text-white line-clamp-2 leading-snug hover:text-[#FF2D55] transition-colors cursor-pointer"
              >
                {video.title}
              </button>
              <p className="text-xs text-neutral-400 truncate mt-1">
                {video.artist}
                {video.viewsText ? ` · ${video.viewsText}` : ''}
              </p>
            </div>

            {/* More Menu */}
            <div className="relative shrink-0" data-video-menu>
              <button
                type="button"
                onClick={onToggleMenu}
                className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Video menyusi"
              >
                <MoreVertical size={16} />
              </button>

              {menuOpen && (
                <div className="absolute right-0 top-9 w-48 rounded-2xl liquid-glass-strong p-1.5 z-40 animate-spring-in">
                  <button
                    type="button"
                    onClick={() => {
                      onToggleMenu();
                      onPlayVideo();
                    }}
                    className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium text-white hover:bg-white/10 flex items-center gap-2 cursor-pointer"
                  >
                    <Video size={14} className="text-[#FF2D55]" />
                    Video ko‘rish
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onToggleMenu();
                      onPlayAudio();
                    }}
                    className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium text-white hover:bg-white/10 flex items-center gap-2 cursor-pointer"
                  >
                    <Headphones size={14} className="text-[#FF9F0A]" />
                    Audio tinglash
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onToggleMenu();
                      onPlaylist();
                    }}
                    className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium text-white hover:bg-white/10 flex items-center gap-2 cursor-pointer"
                  >
                    <ListPlus size={14} />
                    Pleylistga qo‘shish
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onToggleMenu();
                      onDownload();
                    }}
                    disabled={isDownloading}
                    className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium text-white hover:bg-white/10 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isDownloading ? (
                      <Loader2 size={14} className="animate-spin text-[#FF9F0A]" />
                    ) : (
                      <Download size={14} />
                    )}
                    MP3 yuklab olish
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Inline Action Row (Like, Queue, Watch Later) */}
          <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-white/[0.06]">
            <button
              type="button"
              onClick={onLike}
              className={`flex-1 py-1.5 rounded-xl text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                liked
                  ? 'bg-[#FF2D55]/15 text-[#FF2D55]'
                  : 'bg-white/[0.04] text-neutral-300 hover:bg-white/[0.09] hover:text-white'
              }`}
            >
              <Heart size={13} fill={liked ? 'currentColor' : 'none'} />
              <span>{liked ? 'Yoqdi' : 'Yoqtirish'}</span>
            </button>

            <button
              type="button"
              onClick={onQueue}
              className="flex-1 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] text-[11px] font-semibold text-neutral-300 hover:text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <ListEnd size={13} />
              <span>Navbat</span>
            </button>

            <button
              type="button"
              onClick={onWatchLater}
              className={`flex-1 py-1.5 rounded-xl text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                savedLater
                  ? 'bg-[#FF9F0A]/15 text-[#FF9F0A]'
                  : 'bg-white/[0.04] text-neutral-300 hover:bg-white/[0.09] hover:text-white'
              }`}
            >
              <Clock size={13} />
              <span>{savedLater ? 'Saqlandi' : 'Keyinroq'}</span>
            </button>
          </div>
        </div>
      </article>
    );
  }
);

VideoFeedCard.displayName = 'VideoFeedCard';

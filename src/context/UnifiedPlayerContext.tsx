import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { User } from 'firebase/auth';
import {
  AppSettings,
  Playlist,
  RepeatMode,
  ToastMessage,
  UnifiedTrack,
} from '../types/media';
import {
  deleteLocalTrack,
  getAllLocalTracks,
  getLocalAudioBlob,
  saveDownloadedBlobToLibrary,
  saveLocalAudioFiles,
} from '../services/localDb';
import {
  downloadTrackFile,
  resolveBackgroundAudio,
  resolveFullLengthVersion,
} from '../services/onlineMusicApi';
import { MAIN_YOUTUBE_TRACKS } from '../services/youtubeApi';
import {
  fetchMyYouTubeChannel,
  formatYouTubeAuthError,
  initYouTubeAuth,
  signInWithYouTubeAccount,
  signOutYouTubeAccount,
  YouTubeChannelProfile,
} from '../services/youtubeAuth';
import { ASSETS } from '../utils/format';

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement | string,
        options: {
          height?: string | number;
          width?: string | number;
          videoId?: string;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: (event: { target: YTPlayerInstance }) => void;
            onStateChange?: (event: { data: number; target: YTPlayerInstance }) => void;
            onError?: (event: { data: number }) => void;
          };
        }
      ) => YTPlayerInstance;
      PlayerState: {
        UNSTARTED: number;
        ENDED: number;
        PLAYING: number;
        PAUSED: number;
        BUFFERING: number;
        CUED: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface YTPlayerInstance {
  loadVideoById: (options: { videoId: string; startSeconds?: number } | string) => void;
  cueVideoById: (options: { videoId: string; startSeconds?: number } | string) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  setVolume: (volume: number) => void;
  mute: () => void;
  unMute: () => void;
  setPlaybackRate: (rate: number) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  destroy: () => void;
}

const STORAGE_KEYS = {
  PLAYLISTS: 'sado_playlists_v1',
  LIKED: 'sado_liked_v1',
  HISTORY: 'sado_history_v1',
  SETTINGS: 'sado_settings_v1',
};

const DEFAULT_SETTINGS: AppSettings = {
  youtubeApiKey: '',
  defaultPlaybackRate: 1,
  preferVideoMode: false,
};

function createStarterPlaylists(): Playlist[] {
  const now = Date.now();
  const uzbekMain = MAIN_YOUTUBE_TRACKS.filter(
    (t) => t.category === 'uzbek' || t.category === 'rap'
  ).slice(0, 8);
  const globalMain = MAIN_YOUTUBE_TRACKS.filter(
    (t) => t.category === 'hits' || t.category === 'electronic'
  ).slice(0, 6);
  const classicMain = MAIN_YOUTUBE_TRACKS.filter((t) => t.category === 'retro');

  return [
    {
      id: 'pl-uzbek-top',
      name: 'O‘zbekcha Top Xitlar',
      description: 'Mirjalol Nematov, Hamdam Sobirov, Shohruhxon, Munisa Rizayeva va Konsta xitlari.',
      coverArt: ASSETS.tashkentNights,
      tracks: uzbekMain,
      createdAt: now - 86400000,
      updatedAt: now - 86400000,
    },
    {
      id: 'pl-jahon-top',
      name: 'Jahon Top Xitlari',
      description: 'The Weeknd, Billie Eilish, Bruno Mars, Dua Lipa va Eminem to‘liq qo‘shiqlari.',
      coverArt: ASSETS.electronicPulse,
      tracks: globalMain,
      createdAt: now - 43200000,
      updatedAt: now - 43200000,
    },
    {
      id: 'pl-oltin-klassika',
      name: 'O‘zbek Oltin Klassikasi',
      description: 'Sevara Nazarkhan, Yulduz Usmonova va Ozodbek Nazarbekovning eng sara asarlari.',
      coverArt: ASSETS.silkAcoustic,
      tracks: classicMain,
      createdAt: now - 21600000,
      updatedAt: now - 21600000,
    },
  ];
}

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

// Tiny valid 1-second silent 8kHz mono PCM WAV Blob URL used to preserve OS Media Session & unlock mobile audio across async fetches
function createSilentWavBlobUrl(): string {
  const sampleRate = 8000;
  const numSamples = sampleRate;
  const buffer = new ArrayBuffer(44 + numSamples);
  const view = new DataView(buffer);
  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true); // 8-bit unsigned
  writeStr(36, 'data');
  view.setUint32(40, numSamples, true);
  new Uint8Array(buffer, 44).fill(128); // 128 = digital silence for 8-bit unsigned PCM
  return URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' }));
}

export interface UnifiedPlayerContextValue {
  // Active playback state
  queue: UnifiedTrack[];
  currentIndex: number;
  currentTrack: UnifiedTrack | null;
  activeEngine: 'html5' | 'youtube';
  isPlaying: boolean;
  isBuffering: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  playbackRate: number;
  isShuffle: boolean;
  repeatMode: RepeatMode;
  playbackError: string | null;

  // Player controls
  playTrack: (track: UnifiedTrack, contextList?: UnifiedTrack[]) => void;
  playQueue: (tracks: UnifiedTrack[], startIndex?: number, shuffleStart?: boolean) => void;
  togglePlay: () => void;
  stopPlayback: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
  seek: (seconds: number) => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  setPlaybackRate: (rate: number) => void;
  toggleShuffle: () => void;
  cycleRepeatMode: () => void;

  // Queue management
  addToQueue: (track: UnifiedTrack) => void;
  playNext: (track: UnifiedTrack) => void;
  removeFromQueue: (index: number) => void;
  reorderQueue: (fromIndex: number, toIndex: number) => void;
  clearQueue: () => void;
  jumpToQueueIndex: (index: number) => void;

  // YouTube Account (Google Sign-In)
  ytUser: User | null;
  ytToken: string | null;
  ytChannel: YouTubeChannelProfile | null;
  isYouTubeConnecting: boolean;
  ytAuthError: string | null;
  ytAuthErrorCode: string | null;
  clearYtAuthError: () => void;
  connectYouTubeAccount: () => Promise<void>;
  disconnectYouTubeAccount: () => Promise<void>;

  // Unified Library (Local + Liked + History + Playlists)
  localTracks: UnifiedTrack[];
  isLoadingLocal: boolean;
  uploadLocalFiles: (files: FileList | File[]) => Promise<UnifiedTrack[]>;
  removeLocalTrack: (id: string) => Promise<void>;
  likedTracks: UnifiedTrack[];
  isTrackLiked: (trackId: string) => boolean;
  toggleLikeTrack: (track: UnifiedTrack) => void;
  history: UnifiedTrack[];
  clearHistory: () => void;
  playlists: Playlist[];
  createPlaylist: (name: string, description?: string, initialTrack?: UnifiedTrack) => Playlist;
  renamePlaylist: (playlistId: string, name: string, description?: string) => void;
  deletePlaylist: (playlistId: string) => void;
  addTrackToPlaylist: (playlistId: string, track: UnifiedTrack) => void;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => void;

  // Downloads
  downloadingIds: Record<string, boolean>;
  downloadTrack: (track: UnifiedTrack) => Promise<void>;

  // Settings
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => void;

  // Global UI overlays & YouTube video toggle
  isNowPlayingOpen: boolean;
  setIsNowPlayingOpen: (open: boolean) => void;
  isQueueOpen: boolean;
  setIsQueueOpen: (open: boolean) => void;
  showYouTubeVideo: boolean;
  setShowYouTubeVideo: (show: boolean) => void;
  playlistModalTrack: UnifiedTrack | null;
  setPlaylistModalTrack: (track: UnifiedTrack | null) => void;
  isSettingsOpen: boolean;
  setIsSettingsOpen: (open: boolean) => void;

  // Toast notifications
  toasts: ToastMessage[];
  showToast: (text: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;

  // Persistent YouTube host mount ref + docked mini/fullscreen slot anchors
  registerYouTubeHost: (el: HTMLDivElement | null) => void;
  miniVideoSlotEl: HTMLDivElement | null;
  fullVideoSlotEl: HTMLDivElement | null;
  registerMiniVideoSlot: (el: HTMLDivElement | null) => void;
  registerFullVideoSlot: (el: HTMLDivElement | null) => void;
}

const UnifiedPlayerContext = createContext<UnifiedPlayerContextValue | null>(null);

export const UnifiedPlayerProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  // Persistent library state
  const [settings, setSettings] = useState<AppSettings>(() =>
    readJsonStorage<AppSettings>(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS)
  );
  const [playlists, setPlaylists] = useState<Playlist[]>(() => {
    const saved = readJsonStorage<Playlist[]>(STORAGE_KEYS.PLAYLISTS, []);
    if (saved.length === 0) return createStarterPlaylists();
    const withoutLegacyDemos = saved.filter(
      (p) => p.id !== 'pl-tungi-fokus' && p.id !== 'pl-toshkent-energiya'
    );
    if (withoutLegacyDemos.length !== saved.length) {
      return [...createStarterPlaylists(), ...withoutLegacyDemos];
    }
    return saved;
  });
  const [likedTracks, setLikedTracks] = useState<UnifiedTrack[]>(() =>
    readJsonStorage<UnifiedTrack[]>(STORAGE_KEYS.LIKED, [])
  );
  const [history, setHistory] = useState<UnifiedTrack[]>(() =>
    readJsonStorage<UnifiedTrack[]>(STORAGE_KEYS.HISTORY, [])
  );
  const [localTracks, setLocalTracks] = useState<UnifiedTrack[]>([]);
  const [isLoadingLocal, setIsLoadingLocal] = useState(true);

  // YouTube Account (Firebase Auth + Google OAuth Bearer token in memory only)
  const [ytUser, setYtUser] = useState<User | null>(null);
  const [ytToken, setYtToken] = useState<string | null>(null);
  const [ytChannel, setYtChannel] = useState<YouTubeChannelProfile | null>(null);
  const [isYouTubeConnecting, setIsYouTubeConnecting] = useState(false);
  const [ytAuthError, setYtAuthError] = useState<string | null>(null);
  const [ytAuthErrorCode, setYtAuthErrorCode] = useState<string | null>(null);

  const clearYtAuthError = useCallback(() => {
    setYtAuthError(null);
    setYtAuthErrorCode(null);
  }, []);

  // Playback state
  const [queue, setQueue] = useState<UnifiedTrack[]>([]);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [activeEngine, setActiveEngine] = useState<'html5' | 'youtube'>('html5');
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRateState] = useState(
    () =>
      readJsonStorage<AppSettings>(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS).defaultPlaybackRate || 1
  );
  const [isShuffle, setIsShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [downloadingIds, setDownloadingIds] = useState<Record<string, boolean>>({});

  // Global overlays
  const [isNowPlayingOpen, setIsNowPlayingOpen] = useState(false);
  const [isQueueOpen, setIsQueueOpen] = useState(false);
  const [showYouTubeVideo, setShowYouTubeVideoState] = useState(
    () => readJsonStorage<AppSettings>(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS).preferVideoMode
  );
  const [playlistModalTrack, setPlaylistModalTrack] = useState<UnifiedTrack | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [miniVideoSlotEl, setMiniVideoSlotEl] = useState<HTMLDivElement | null>(null);
  const [fullVideoSlotEl, setFullVideoSlotEl] = useState<HTMLDivElement | null>(null);

  const registerMiniVideoSlot = useCallback((el: HTMLDivElement | null) => {
    setMiniVideoSlotEl(el);
  }, []);

  const registerFullVideoSlot = useCallback((el: HTMLDivElement | null) => {
    setFullVideoSlotEl(el);
  }, []);

  const currentTrack =
    currentIndex >= 0 && currentIndex < queue.length ? queue[currentIndex] : null;

  // Refs for dual-engine synchronization & lock-screen background playback
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const keepAliveAudioRef = useRef<HTMLAudioElement | null>(null);
  const silentWavUrlRef = useRef<string | null>(null);
  const isPrimingAudioRef = useRef(false);
  const pendingHtmlSeekRef = useRef<number | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const ytReadyRef = useRef(false);
  const ytHostRef = useRef<HTMLDivElement | null>(null);
  const pendingYouTubeRef = useRef<{
    videoId: string;
    startSeconds: number;
    autoplay: boolean;
  } | null>(null);
  const localUrlCacheRef = useRef<Map<string, string>>(new Map());
  const fullLengthCacheRef = useRef<Map<string, { youtubeId: string; duration: number }>>(
    new Map()
  );
  const backgroundAudioCacheRef = useRef<
    Map<string, { audioUrl: string; duration: number } | 'none'>
  >(new Map());
  const loadSeqRef = useRef(0);
  const ytPollRef = useRef<number | null>(null);
  const userPausedRef = useRef(false);
  const autoSwitchedToBgAudioRef = useRef(false);
  const bgResumeAttemptsRef = useRef(0);
  const bgResumeTimersRef = useRef<number[]>([]);
  const lastMediaPosSyncRef = useRef(0);

  const stateRef = useRef({
    queue,
    currentIndex,
    currentTrack,
    activeEngine,
    isShuffle,
    repeatMode,
    volume,
    isMuted,
    playbackRate,
    isPlaying,
    showYouTubeVideo,
    currentTime,
    duration,
  });
  stateRef.current = {
    queue,
    currentIndex,
    currentTrack,
    activeEngine,
    isShuffle,
    repeatMode,
    volume,
    isMuted,
    playbackRate,
    isPlaying,
    showYouTubeVideo,
    currentTime,
    duration,
  };

  // Toast helper
  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((text: string, type: ToastMessage['type'] = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, text, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  // Initialize Firebase Google/YouTube auth listener
  useEffect(() => {
    return initYouTubeAuth(
      (user, token) => {
        setYtUser(user);
        if (token) setYtToken(token);
      },
      () => {
        setYtUser(null);
        setYtToken(null);
        setYtChannel(null);
      }
    );
  }, []);

  const connectYouTubeAccount = useCallback(async () => {
    setIsYouTubeConnecting(true);
    setYtAuthError(null);
    setYtAuthErrorCode(null);
    try {
      const authResult = await signInWithYouTubeAccount();
      if (!authResult) {
        // Mobile redirect sign-in triggered
        return;
      }
      const { user, accessToken } = authResult;
      setYtUser(user);
      setYtToken(accessToken);
      const profile = await fetchMyYouTubeChannel(accessToken).catch(() => null);
      setYtChannel(profile);
      showToast(
        profile
          ? `YouTube akkaunt ulandi: ${profile.title}`
          : 'YouTube akkauntingiz muvaffaqiyatli ulandi',
        'success'
      );
    } catch (err) {
      const formatted = formatYouTubeAuthError(err);
      setYtAuthError(formatted.message);
      setYtAuthErrorCode(formatted.code);
      showToast(formatted.message, 'error');
    } finally {
      setIsYouTubeConnecting(false);
    }
  }, [showToast]);

  const disconnectYouTubeAccount = useCallback(async () => {
    await signOutYouTubeAccount();
    setYtUser(null);
    setYtToken(null);
    setYtChannel(null);
    showToast('YouTube akkaunt uzildi', 'info');
  }, [showToast]);

  // Sync localStorage state
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.PLAYLISTS, JSON.stringify(playlists));
    } catch {
      // Ignore
    }
  }, [playlists]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.LIKED, JSON.stringify(likedTracks));
    } catch {
      // Ignore
    }
  }, [likedTracks]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(history));
    } catch {
      // Ignore
    }
  }, [history]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    } catch {
      // Ignore
    }
  }, [settings]);

  // Load local tracks from IndexedDB on mount
  useEffect(() => {
    let active = true;
    setIsLoadingLocal(true);
    getAllLocalTracks()
      .then((tracks) => {
        if (active) setLocalTracks(tracks);
      })
      .finally(() => {
        if (active) setIsLoadingLocal(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Cleanup cached ObjectURLs & silent WAV on unmount
  useEffect(() => {
    const cache = localUrlCacheRef.current;
    return () => {
      cache.forEach((url) => URL.revokeObjectURL(url));
      cache.clear();
      if (silentWavUrlRef.current) {
        URL.revokeObjectURL(silentWavUrlRef.current);
        silentWavUrlRef.current = null;
      }
      bgResumeTimersRef.current.forEach((id) => window.clearTimeout(id));
      bgResumeTimersRef.current = [];
    };
  }, []);

  const ensureSilentWavUrl = useCallback((): string => {
    if (!silentWavUrlRef.current) {
      silentWavUrlRef.current = createSilentWavBlobUrl();
    }
    return silentWavUrlRef.current;
  }, []);

  const clearBgResumeTimers = useCallback(() => {
    bgResumeTimersRef.current.forEach((id) => window.clearTimeout(id));
    bgResumeTimersRef.current = [];
  }, []);

  const startKeepAliveSession = useCallback(() => {
    const ka = keepAliveAudioRef.current;
    if (!ka) return;
    const silentUrl = ensureSilentWavUrl();
    if (ka.src !== silentUrl) {
      ka.src = silentUrl;
    }
    ka.loop = true;
    ka.muted = false;
    ka.volume = 0.01;
    ka.play().catch(() => {});
  }, [ensureSilentWavUrl]);

  const stopKeepAliveSession = useCallback(() => {
    const ka = keepAliveAudioRef.current;
    if (ka && !ka.paused) {
      ka.pause();
    }
  }, []);

  // Synchronously unlock main <audio> inside user gesture before any async fetch (prevents iOS/Android NotAllowedError)
  const primeMainAudioGesture = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || (!audio.paused && !isPrimingAudioRef.current)) return;
    try {
      const silentUrl = ensureSilentWavUrl();
      isPrimingAudioRef.current = true;
      audio.src = silentUrl;
      audio.muted = false;
      audio.volume = 0.01;
      audio.play().catch(() => {
        isPrimingAudioRef.current = false;
      });
    } catch {
      isPrimingAudioRef.current = false;
    }
  }, [ensureSilentWavUrl]);

  const syncMediaSessionPosition = useCallback(
    (pos: number, dur: number, rate: number, force = false) => {
      if (
        typeof navigator === 'undefined' ||
        !('mediaSession' in navigator) ||
        typeof navigator.mediaSession.setPositionState !== 'function'
      ) {
        return;
      }
      if (!Number.isFinite(dur) || dur <= 0) return;
      const now = Date.now();
      if (!force && now - lastMediaPosSyncRef.current < 1000) return;
      lastMediaPosSyncRef.current = now;
      try {
        navigator.mediaSession.setPositionState({
          duration: dur,
          playbackRate: rate > 0 ? rate : 1,
          position: Math.max(0, Math.min(pos, dur)),
        });
      } catch {
        // Ignore browser-specific range errors
      }
    },
    []
  );

  const stopYouTubePoll = useCallback(() => {
    if (ytPollRef.current !== null) {
      window.clearInterval(ytPollRef.current);
      ytPollRef.current = null;
    }
  }, []);

  const stopHtmlAudio = useCallback(() => {
    isPrimingAudioRef.current = false;
    pendingHtmlSeekRef.current = null;
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      try {
        audio.currentTime = 0;
      } catch {
        // Ignore
      }
    }
  }, []);

  const stopYouTubeEngine = useCallback(() => {
    stopYouTubePoll();
    clearBgResumeTimers();
    const yt = ytPlayerRef.current;
    if (yt && ytReadyRef.current) {
      try {
        yt.pauseVideo();
      } catch {
        // Ignore
      }
    }
  }, [clearBgResumeTimers, stopYouTubePoll]);

  const startYouTubePoll = useCallback(() => {
    stopYouTubePoll();
    ytPollRef.current = window.setInterval(() => {
      const yt = ytPlayerRef.current;
      if (!yt || !ytReadyRef.current) return;
      try {
        const t = yt.getCurrentTime();
        const d = yt.getDuration();
        if (Number.isFinite(t)) setCurrentTime(t);
        if (Number.isFinite(d) && d > 0) setDuration(d);
        if (Number.isFinite(t) && Number.isFinite(d) && d > 0) {
          syncMediaSessionPosition(t, d, stateRef.current.playbackRate);
        }
      } catch {
        // Ignore
      }
    }, 250);
  }, [stopYouTubePoll, syncMediaSessionPosition]);

  const pushToHistory = useCallback((track: UnifiedTrack) => {
    setHistory((prev) => {
      const filtered = prev.filter((item) => item.id !== track.id);
      return [{ ...track, addedAt: Date.now() }, ...filtered].slice(0, 60);
    });
  }, []);

  const playHtmlAudioStream = useCallback(
    async (
      src: string,
      options?: { startSeconds?: number; autoplay?: boolean; seq?: number; durationHint?: number }
    ): Promise<boolean> => {
      const startSeconds = options?.startSeconds || 0;
      const autoplay = options?.autoplay !== false;
      const seq = options?.seq;

      stopYouTubeEngine();
      stopKeepAliveSession();
      isPrimingAudioRef.current = false;
      setActiveEngine('html5');
      stateRef.current.activeEngine = 'html5';

      const audio = audioRef.current;
      if (!audio) {
        setIsBuffering(false);
        return false;
      }

      const { volume: vol, isMuted: muted, playbackRate: rate } = stateRef.current;
      pendingHtmlSeekRef.current = startSeconds > 0 ? startSeconds : null;

      audio.src = src;
      audio.volume = muted ? 0 : vol;
      audio.muted = muted;
      audio.playbackRate = rate;
      audio.load();

      if (startSeconds > 0) {
        try {
          audio.currentTime = startSeconds;
        } catch {
          // Will apply on loadedmetadata via pendingHtmlSeekRef
        }
      }

      if (!autoplay) {
        setIsPlaying(false);
        setIsBuffering(false);
        return true;
      }

      try {
        await audio.play();
        if (seq !== undefined && seq !== loadSeqRef.current) return false;
        if (options?.durationHint && options.durationHint > 0) {
          setDuration(options.durationHint);
        }
        setIsPlaying(true);
        setIsBuffering(false);
        setPlaybackError(null);
        return true;
      } catch (err) {
        if (seq !== undefined && seq !== loadSeqRef.current) return false;
        throw err;
      }
    },
    [stopKeepAliveSession, stopYouTubeEngine]
  );

  const startYouTubeVideo = useCallback(
    (videoId: string, startSeconds = 0, autoplay = true) => {
      stopHtmlAudio();
      clearBgResumeTimers();
      bgResumeAttemptsRef.current = 0;
      setActiveEngine('youtube');
      stateRef.current.activeEngine = 'youtube';

      const { volume: vol, isMuted: muted, playbackRate: rate } = stateRef.current;
      const safeStart = Math.max(0, Math.floor(startSeconds));

      if (ytPlayerRef.current && ytReadyRef.current) {
        try {
          pendingYouTubeRef.current = null;
          if (autoplay) {
            ytPlayerRef.current.loadVideoById({ videoId, startSeconds: safeStart });
          } else {
            ytPlayerRef.current.cueVideoById({ videoId, startSeconds: safeStart });
          }
          if (muted) ytPlayerRef.current.mute();
          else {
            ytPlayerRef.current.unMute();
            ytPlayerRef.current.setVolume(Math.round(vol * 100));
          }
          try {
            ytPlayerRef.current.setPlaybackRate(rate);
          } catch {
            // Ignore
          }
          if (autoplay) {
            ytPlayerRef.current.playVideo();
            startKeepAliveSession();
            startYouTubePoll();
          } else {
            stopKeepAliveSession();
            setIsPlaying(false);
            setIsBuffering(false);
          }
        } catch {
          setIsBuffering(false);
          setIsPlaying(false);
          stopKeepAliveSession();
          setPlaybackError("YouTube pleyerini ishga tushirishda xatolik yuz berdi.");
        }
      } else {
        pendingYouTubeRef.current = { videoId, startSeconds: safeStart, autoplay };
      }
    },
    [
      clearBgResumeTimers,
      startKeepAliveSession,
      startYouTubePoll,
      stopHtmlAudio,
      stopKeepAliveSession,
    ]
  );

  // Pre-resolve the next track's native HTML5 audio in background so track changes while phone screen is locked stay instant
  const prefetchUpcomingTrack = useCallback((q: UnifiedTrack[], idx: number, rep: RepeatMode) => {
    if (q.length === 0 || idx < 0) return;
    const nextIdx = idx + 1 < q.length ? idx + 1 : rep === 'all' ? 0 : -1;
    if (nextIdx < 0 || nextIdx === idx) return;
    const upcoming = q[nextIdx];
    if (!upcoming || upcoming.source === 'local') return;
    if (upcoming.source === 'online' && upcoming.isFullLength !== false && upcoming.audioUrl) return;
    if (backgroundAudioCacheRef.current.has(upcoming.id)) return;

    resolveBackgroundAudio(upcoming.title, upcoming.artist, upcoming.duration, 4500)
      .then((res) => {
        backgroundAudioCacheRef.current.set(upcoming.id, res || 'none');
      })
      .catch(() => {});
  }, []);

  // Core engine loader: prioritizes lock-screen-safe native HTML5 audio in audio-only mode while supporting instant Video mode!
  const loadAndPlayTrack = useCallback(
    async (track: UnifiedTrack) => {
      const seq = ++loadSeqRef.current;
      userPausedRef.current = false;
      autoSwitchedToBgAudioRef.current = false;
      bgResumeAttemptsRef.current = 0;
      clearBgResumeTimers();

      setPlaybackError(null);
      setCurrentTime(0);
      setDuration(track.duration || 0);
      setIsBuffering(true);
      pushToHistory(track);

      // Kick off prefetch for the next track in queue
      const { queue: q, currentIndex: idx, repeatMode: rep, showYouTubeVideo: wantVideo } =
        stateRef.current;
      prefetchUpcomingTrack(q, idx, rep);

      // Case 1: Native YouTube track (or enriched track with youtubeId)
      if (track.source === 'youtube' || track.youtubeId) {
        const videoId = track.youtubeId;
        if (!videoId) {
          setIsBuffering(false);
          setIsPlaying(false);
          setPlaybackError("YouTube video identifikatori topilmadi.");
          return;
        }

        // If user explicitly wants Video mode visible right now -> play YouTube IFrame immediately
        // AND pre-resolve native HTML5 audio in background so locking the screen hands off smoothly!
        if (wantVideo) {
          startYouTubeVideo(videoId, 0, true);
          if (!backgroundAudioCacheRef.current.has(track.id)) {
            resolveBackgroundAudio(track.title, track.artist, track.duration, 4500)
              .then((res) => {
                backgroundAudioCacheRef.current.set(track.id, res || 'none');
              })
              .catch(() => {});
          }
          return;
        }

        // Audio-only mode (default): prefer full-length native HTML5 <audio> for 100% Android & iOS lock-screen playback!
        const cachedBg = backgroundAudioCacheRef.current.get(track.id);
        if (cachedBg && cachedBg !== 'none') {
          try {
            await playHtmlAudioStream(cachedBg.audioUrl, {
              seq,
              durationHint: cachedBg.duration || track.duration,
            });
            return;
          } catch {
            if (seq !== loadSeqRef.current) return;
            startYouTubeVideo(videoId, 0, true);
            return;
          }
        }

        if (cachedBg !== 'none') {
          // Unlock <audio> synchronously inside user tap gesture before awaiting fetch
          primeMainAudioGesture();
          const resolved = await resolveBackgroundAudio(
            track.title,
            track.artist,
            track.duration,
            2600
          );
          if (seq !== loadSeqRef.current) return;

          if (resolved?.audioUrl) {
            backgroundAudioCacheRef.current.set(track.id, resolved);
            try {
              await playHtmlAudioStream(resolved.audioUrl, {
                seq,
                durationHint: resolved.duration || track.duration,
              });
              return;
            } catch {
              if (seq !== loadSeqRef.current) return;
            }
          } else {
            backgroundAudioCacheRef.current.set(track.id, 'none');
          }
        }

        // Pure YouTube-only video (no separate audio stream found) -> play via YouTube IFrame + lock-screen protection
        startYouTubeVideo(videoId, 0, true);
        return;
      }

      // Case 2: Spotify/iTunes catalog track whose preview is 30s -> auto-upgrade to FULL-LENGTH song!
      if (track.source === 'online' && track.isFullLength === false) {
        // First try full-length lock-screen-safe HTML5 audio
        const cachedBg = backgroundAudioCacheRef.current.get(track.id);
        if (cachedBg && cachedBg !== 'none') {
          try {
            await playHtmlAudioStream(cachedBg.audioUrl, {
              seq,
              durationHint: cachedBg.duration || track.duration,
            });
            return;
          } catch {
            if (seq !== loadSeqRef.current) return;
          }
        }

        if (cachedBg !== 'none') {
          primeMainAudioGesture();
          const resolvedBg = await resolveBackgroundAudio(
            track.title,
            track.artist,
            track.duration,
            2600
          );
          if (seq !== loadSeqRef.current) return;
          if (resolvedBg?.audioUrl) {
            backgroundAudioCacheRef.current.set(track.id, resolvedBg);
            setQueue((prev) =>
              prev.map((item) =>
                item.id === track.id
                  ? {
                      ...item,
                      audioUrl: resolvedBg.audioUrl,
                      duration: resolvedBg.duration || item.duration,
                      isFullLength: true,
                    }
                  : item
              )
            );
            try {
              await playHtmlAudioStream(resolvedBg.audioUrl, {
                seq,
                durationHint: resolvedBg.duration || track.duration,
              });
              return;
            } catch {
              if (seq !== loadSeqRef.current) return;
            }
          } else {
            backgroundAudioCacheRef.current.set(track.id, 'none');
          }
        }

        // Next try full-length YouTube upgrade
        const cachedFull = fullLengthCacheRef.current.get(track.id);
        if (cachedFull) {
          if (cachedFull.duration > 0) setDuration(cachedFull.duration);
          startYouTubeVideo(cachedFull.youtubeId, 0, true);
          return;
        }

        const resolved = await resolveFullLengthVersion(track.title, track.artist);
        if (seq !== loadSeqRef.current) return;

        if (resolved?.youtubeId) {
          fullLengthCacheRef.current.set(track.id, resolved);
          if (resolved.duration > 0) setDuration(resolved.duration);
          setQueue((prev) =>
            prev.map((item) =>
              item.id === track.id
                ? {
                    ...item,
                    youtubeId: resolved.youtubeId,
                    duration: resolved.duration || item.duration,
                    isFullLength: true,
                  }
                : item
            )
          );
          startYouTubeVideo(resolved.youtubeId, 0, true);
          return;
        }
        // If full-length lookup couldn't match, gracefully play preview audioUrl below
      }

      // Case 3: Full-length Local IndexedDB audio OR Full-length Audius / JioSaavn / Online HTML5 audio stream
      try {
        let resolvedSrc = track.audioUrl || '';

        if (track.source === 'local') {
          const fileKey = track.localFileId || track.id;
          const cached = localUrlCacheRef.current.get(fileKey);
          if (cached) {
            resolvedSrc = cached;
          } else {
            primeMainAudioGesture();
            const blob = await getLocalAudioBlob(fileKey);
            if (seq !== loadSeqRef.current) return;
            if (!blob) {
              stopHtmlAudio();
              setIsBuffering(false);
              setIsPlaying(false);
              setPlaybackError("Mahalliy audio fayl qurilma xotirasida topilmadi.");
              showToast("Mahalliy fayl topilmadi — qayta yuklab ko‘ring", 'error');
              return;
            }
            const objUrl = URL.createObjectURL(blob);
            localUrlCacheRef.current.set(fileKey, objUrl);
            resolvedSrc = objUrl;
          }
        }

        if (!resolvedSrc) {
          stopHtmlAudio();
          setIsBuffering(false);
          setIsPlaying(false);
          setPlaybackError("Audio oqimi mavjud emas.");
          return;
        }

        await playHtmlAudioStream(resolvedSrc, { seq, durationHint: track.duration });
      } catch (err) {
        if (seq !== loadSeqRef.current) return;
        setIsBuffering(false);
        setIsPlaying(false);
        const msg =
          err instanceof Error && err.name === 'NotAllowedError'
            ? "Brauzer avtomatik ijroni chekladi. Ijro tugmasini bosing."
            : "Trekni ijro etishda xatolik yuz berdi.";
        setPlaybackError(msg);
      }
    },
    [
      clearBgResumeTimers,
      playHtmlAudioStream,
      prefetchUpcomingTrack,
      primeMainAudioGesture,
      pushToHistory,
      showToast,
      startYouTubeVideo,
      stopHtmlAudio,
    ]
  );

  // Seamless Video <-> Background-Safe Audio toggle without interrupting playback!
  const setShowYouTubeVideo = useCallback(
    (show: boolean) => {
      setShowYouTubeVideoState(show);
      autoSwitchedToBgAudioRef.current = false;

      const {
        currentTrack: ct,
        activeEngine: eng,
        isPlaying: playing,
        currentTime: curTime,
      } = stateRef.current;

      if (!ct?.youtubeId) return;

      if (show && eng === 'html5') {
        const pos = audioRef.current?.currentTime || curTime || 0;
        setIsBuffering(playing);
        startYouTubeVideo(ct.youtubeId, pos, playing);
      } else if (!show && eng === 'youtube') {
        const cachedBg = backgroundAudioCacheRef.current.get(ct.id);
        if (cachedBg && cachedBg !== 'none') {
          let pos = curTime || 0;
          try {
            if (ytPlayerRef.current && ytReadyRef.current) {
              const ytPos = ytPlayerRef.current.getCurrentTime();
              if (Number.isFinite(ytPos) && ytPos >= 0) pos = ytPos;
            }
          } catch {
            // Ignore
          }
          playHtmlAudioStream(cachedBg.audioUrl, {
            startSeconds: pos,
            autoplay: playing,
            durationHint: cachedBg.duration || ct.duration,
          }).catch(() => {
            // Stay cleanly on YouTube IFrame if HTML5 audio fails
            startYouTubeVideo(ct.youtubeId!, pos, playing);
          });
        }
      }
    },
    [playHtmlAudioStream, startYouTubeVideo]
  );

  const handleTrackEndedRef = useRef<() => void>(() => {});

  const handleTrackEnded = useCallback(() => {
    const {
      queue: q,
      currentIndex: idx,
      isShuffle: shuf,
      repeatMode: rep,
      activeEngine: eng,
    } = stateRef.current;
    if (q.length === 0 || idx < 0) {
      setIsPlaying(false);
      stopKeepAliveSession();
      return;
    }

    if (rep === 'one') {
      if (eng === 'youtube' && ytPlayerRef.current && ytReadyRef.current) {
        ytPlayerRef.current.seekTo(0, true);
        ytPlayerRef.current.playVideo();
      } else if (audioRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch(() => {});
      }
      return;
    }

    let nextIdx = -1;
    if (shuf && q.length > 1) {
      const candidates = q.map((_, i) => i).filter((i) => i !== idx);
      nextIdx = candidates[Math.floor(Math.random() * candidates.length)];
    } else if (idx + 1 < q.length) {
      nextIdx = idx + 1;
    } else if (rep === 'all') {
      nextIdx = 0;
    }

    if (nextIdx !== -1) {
      setCurrentIndex(nextIdx);
      loadAndPlayTrack(q[nextIdx]);
    } else {
      setIsPlaying(false);
      stopYouTubePoll();
      stopKeepAliveSession();
    }
  }, [loadAndPlayTrack, stopKeepAliveSession, stopYouTubePoll]);

  handleTrackEndedRef.current = handleTrackEnded;

  // Bind listeners to the DOM-attached persistent HTML5 <audio> element
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onPlay = () => {
      if (isPrimingAudioRef.current) return;
      if (ytPlayerRef.current && ytReadyRef.current) {
        try {
          ytPlayerRef.current.pauseVideo();
        } catch {
          // Ignore
        }
      }
      stopYouTubePoll();
      stopKeepAliveSession();
      setIsPlaying(true);
      setIsBuffering(false);
    };
    const onPause = () => {
      if (isPrimingAudioRef.current) return;
      if (stateRef.current.activeEngine === 'html5') {
        setIsPlaying(false);
      }
    };
    const onWaiting = () => {
      if (isPrimingAudioRef.current) return;
      if (stateRef.current.activeEngine === 'html5') {
        setIsBuffering(true);
      }
    };
    const onCanPlay = () => {
      if (isPrimingAudioRef.current) return;
      if (stateRef.current.activeEngine === 'html5') {
        setIsBuffering(false);
      }
    };
    const onTimeUpdate = () => {
      if (isPrimingAudioRef.current) return;
      if (stateRef.current.activeEngine === 'html5') {
        const pos = audio.currentTime || 0;
        setCurrentTime(pos);
        const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : stateRef.current.duration;
        if (dur > 0) {
          syncMediaSessionPosition(pos, dur, stateRef.current.playbackRate);
        }
      }
    };
    const onLoadedMetadata = () => {
      if (isPrimingAudioRef.current) return;
      if (stateRef.current.activeEngine === 'html5') {
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
          setDuration(audio.duration);
          syncMediaSessionPosition(
            pendingHtmlSeekRef.current ?? (audio.currentTime || 0),
            audio.duration,
            stateRef.current.playbackRate,
            true
          );
        }
        if (pendingHtmlSeekRef.current !== null && pendingHtmlSeekRef.current > 0) {
          const targetSeek = pendingHtmlSeekRef.current;
          pendingHtmlSeekRef.current = null;
          try {
            audio.currentTime = Math.min(targetSeek, audio.duration || targetSeek);
          } catch {
            // Ignore
          }
        }
      }
    };
    const onEnded = () => {
      if (isPrimingAudioRef.current) return;
      if (stateRef.current.activeEngine === 'html5') {
        handleTrackEndedRef.current();
      }
    };
    const onError = () => {
      if (isPrimingAudioRef.current) return;
      if (stateRef.current.activeEngine === 'html5' && audio.src) {
        const ct = stateRef.current.currentTrack;
        // If this track has a YouTube video ID, seamlessly fall back to YouTube IFrame instead of erroring!
        if (ct?.youtubeId) {
          backgroundAudioCacheRef.current.set(ct.id, 'none');
          startYouTubeVideo(ct.youtubeId, stateRef.current.currentTime || 0, true);
          return;
        }
        setIsBuffering(false);
        setIsPlaying(false);
        setPlaybackError("Audio oqimini yuklab bo'lmadi.");
      }
    };

    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('canplay', onCanPlay);
    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    return () => {
      audio.pause();
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('canplay', onCanPlay);
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
    };
  }, [startYouTubeVideo, stopKeepAliveSession, stopYouTubePoll, syncMediaSessionPosition]);

  // Initialize single persistent YouTube IFrame API player
  const initYouTubePlayer = useCallback(() => {
    if (!ytHostRef.current || !window.YT?.Player || ytPlayerRef.current) return;

    ytHostRef.current.innerHTML = '';
    const mountDiv = document.createElement('div');
    mountDiv.style.width = '100%';
    mountDiv.style.height = '100%';
    ytHostRef.current.appendChild(mountDiv);

    ytPlayerRef.current = new window.YT.Player(mountDiv, {
      width: '100%',
      height: '100%',
      playerVars: {
        autoplay: 0,
        controls: 1,
        modestbranding: 1,
        rel: 0,
        playsinline: 1,
        iv_load_policy: 3,
        origin: window.location.origin,
      },
      events: {
        onReady: (event) => {
          ytReadyRef.current = true;
          const { volume: vol, isMuted: muted, playbackRate: rate } = stateRef.current;
          if (muted) event.target.mute();
          else {
            event.target.unMute();
            event.target.setVolume(Math.round(vol * 100));
          }
          try {
            event.target.setPlaybackRate(rate);
          } catch {
            // Ignore
          }
          if (pendingYouTubeRef.current) {
            const { videoId, startSeconds, autoplay } = pendingYouTubeRef.current;
            pendingYouTubeRef.current = null;
            if (autoplay) {
              event.target.loadVideoById({ videoId, startSeconds });
              event.target.playVideo();
              startKeepAliveSession();
              startYouTubePoll();
            } else {
              event.target.cueVideoById({ videoId, startSeconds });
              setIsBuffering(false);
            }
          }
        },
        onStateChange: (event) => {
          const YTState = window.YT?.PlayerState;
          if (!YTState) return;
          if (event.data === YTState.PLAYING) {
            stopHtmlAudio();
            bgResumeAttemptsRef.current = 0;
            setIsPlaying(true);
            setIsBuffering(false);
            setPlaybackError(null);
            const d = event.target.getDuration();
            const t = event.target.getCurrentTime();
            if (Number.isFinite(d) && d > 0) {
              setDuration(d);
              syncMediaSessionPosition(Number.isFinite(t) ? t : 0, d, stateRef.current.playbackRate, true);
            }
            startKeepAliveSession();
            startYouTubePoll();
          } else if (event.data === YTState.PAUSED) {
            if (stateRef.current.activeEngine === 'youtube') {
              // If the screen was just locked and YouTube auto-paused involuntarily, try handing off to native HTML5 audio or auto-resuming!
              if (document.hidden && !userPausedRef.current) {
                const ct = stateRef.current.currentTrack;
                const cachedBg = ct ? backgroundAudioCacheRef.current.get(ct.id) : undefined;
                if (ct && cachedBg && cachedBg !== 'none') {
                  autoSwitchedToBgAudioRef.current = true;
                  const ytPos = event.target.getCurrentTime?.() || stateRef.current.currentTime || 0;
                  playHtmlAudioStream(cachedBg.audioUrl, {
                    startSeconds: ytPos,
                    autoplay: true,
                    durationHint: cachedBg.duration || ct.duration,
                  }).catch(() => {});
                  return;
                }
                if (bgResumeAttemptsRef.current < 4) {
                  bgResumeAttemptsRef.current += 1;
                  startKeepAliveSession();
                  const timerId = window.setTimeout(() => {
                    if (
                      document.hidden &&
                      !userPausedRef.current &&
                      stateRef.current.activeEngine === 'youtube' &&
                      ytPlayerRef.current &&
                      ytReadyRef.current
                    ) {
                      try {
                        ytPlayerRef.current.playVideo();
                      } catch {
                        // Ignore
                      }
                    }
                  }, 240 * bgResumeAttemptsRef.current);
                  bgResumeTimersRef.current.push(timerId);
                  return;
                }
              }
              stopKeepAliveSession();
              setIsPlaying(false);
              setIsBuffering(false);
            }
          } else if (event.data === YTState.BUFFERING) {
            if (stateRef.current.activeEngine === 'youtube') {
              setIsBuffering(true);
            }
          } else if (event.data === YTState.ENDED) {
            if (stateRef.current.activeEngine === 'youtube') {
              handleTrackEndedRef.current();
            }
          }
        },
        onError: (event) => {
          if (stateRef.current.activeEngine !== 'youtube') return;
          const activeTrack = stateRef.current.currentTrack;
          const code = event.data;
          const fallbackSeq = loadSeqRef.current;

          // If YouTube blocks embedding (101/150) or fails, automatically try full-length HTML5 audio fallback
          if (activeTrack && (activeTrack.title || activeTrack.artist)) {
            setIsBuffering(true);
            resolveBackgroundAudio(activeTrack.title, activeTrack.artist, activeTrack.duration, 4500)
              .then(async (data) => {
                if (fallbackSeq !== loadSeqRef.current) return;
                if (data?.audioUrl) {
                  backgroundAudioCacheRef.current.set(activeTrack.id, data);
                  await playHtmlAudioStream(data.audioUrl, {
                    seq: fallbackSeq,
                    durationHint: data.duration || activeTrack.duration,
                  });
                  showToast('Audio rejimda to‘liq ijro etilmoqda', 'info');
                  return;
                }
                throw new Error('no-fallback');
              })
              .catch(() => {
                if (fallbackSeq !== loadSeqRef.current) return;
                stopKeepAliveSession();
                setIsBuffering(false);
                setIsPlaying(false);
                const msg =
                  code === 101 || code === 150
                    ? "Ushbu videoni ichki pleyerda ijro etish muallif tomonidan cheklangan. Keyingi trekka o‘tishingiz mumkin."
                    : "YouTube videosini yuklab bo‘lmadi.";
                setPlaybackError(msg);
                showToast(msg, 'error');
              });
            return;
          }

          stopKeepAliveSession();
          setIsBuffering(false);
          setIsPlaying(false);
          const msg =
            code === 101 || code === 150
              ? "Ushbu videoni ichki pleyerda ijro etish muallif tomonidan cheklangan. Keyingi trekka o‘tishingiz mumkin."
              : "YouTube videosini yuklab bo‘lmadi.";
          setPlaybackError(msg);
          showToast(msg, 'error');
        },
      },
    });
  }, [
    playHtmlAudioStream,
    showToast,
    startKeepAliveSession,
    startYouTubePoll,
    stopHtmlAudio,
    stopKeepAliveSession,
    syncMediaSessionPosition,
  ]);

  // Lock-screen / background tab visibility handler: keeps both HTML5 and YouTube playback alive!
  useEffect(() => {
    const onVisibilityChange = () => {
      const {
        currentTrack: ct,
        activeEngine: eng,
        isPlaying: playing,
        showYouTubeVideo: wantVideo,
        currentTime: curTime,
      } = stateRef.current;

      if (document.hidden) {
        if (!playing || userPausedRef.current || !ct) return;

        if (eng === 'youtube') {
          // Priority 1: If we have a native HTML5 audio URL cached (e.g. user was watching Video mode), hand off seamlessly!
          const cachedBg = backgroundAudioCacheRef.current.get(ct.id);
          if (cachedBg && cachedBg !== 'none') {
            autoSwitchedToBgAudioRef.current = true;
            let ytPos = curTime || 0;
            try {
              if (ytPlayerRef.current && ytReadyRef.current) {
                const pos = ytPlayerRef.current.getCurrentTime();
                if (Number.isFinite(pos) && pos >= 0) ytPos = pos;
              }
            } catch {
              // Ignore
            }
            playHtmlAudioStream(cachedBg.audioUrl, {
              startSeconds: ytPos,
              autoplay: true,
              durationHint: cachedBg.duration || ct.duration,
            }).catch(() => {});
            return;
          }

          // Priority 2: Pure YouTube-only video -> keep OS Media Session alive & counter YouTube's automatic screen-lock pause
          startKeepAliveSession();
          clearBgResumeTimers();
          bgResumeAttemptsRef.current = 0;

          [220, 650, 1300].forEach((delay) => {
            const timerId = window.setTimeout(() => {
              if (
                !document.hidden ||
                userPausedRef.current ||
                stateRef.current.activeEngine !== 'youtube'
              ) {
                return;
              }
              const yt = ytPlayerRef.current;
              const YTState = window.YT?.PlayerState;
              if (yt && ytReadyRef.current && YTState) {
                try {
                  const st = yt.getPlayerState();
                  if (st !== YTState.PLAYING && st !== YTState.BUFFERING) {
                    yt.playVideo();
                  }
                } catch {
                  // Ignore
                }
              }
            }, delay);
            bgResumeTimersRef.current.push(timerId);
          });
        }
      } else {
        // Screen unlocked / tab returned to foreground
        clearBgResumeTimers();
        bgResumeAttemptsRef.current = 0;

        // If user had Video mode enabled before locking screen and we handed off to native HTML5 audio, seamlessly restore Video!
        if (
          autoSwitchedToBgAudioRef.current &&
          wantVideo &&
          ct?.youtubeId &&
          eng === 'html5'
        ) {
          autoSwitchedToBgAudioRef.current = false;
          const pos = audioRef.current?.currentTime || curTime || 0;
          startYouTubeVideo(ct.youtubeId, pos, playing);
        }
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [clearBgResumeTimers, playHtmlAudioStream, startKeepAliveSession, startYouTubeVideo]);

  const registerYouTubeHost = useCallback(
    (el: HTMLDivElement | null) => {
      ytHostRef.current = el;
      if (el && window.YT?.Player && !ytPlayerRef.current) {
        initYouTubePlayer();
      }
    },
    [initYouTubePlayer]
  );

  useEffect(() => {
    if (window.YT?.Player) {
      initYouTubePlayer();
      return;
    }

    const existingScript = document.querySelector(
      'script[src="https://www.youtube.com/iframe_api"]'
    );
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prevReady === 'function') prevReady();
      initYouTubePlayer();
    };

    if (!existingScript) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      document.head.appendChild(tag);
    }

    return () => {
      stopYouTubePoll();
    };
  }, [initYouTubePlayer, stopYouTubePoll]);

  const playTrack = useCallback(
    (track: UnifiedTrack, contextList?: UnifiedTrack[]) => {
      if (contextList && contextList.length > 0) {
        const idx = contextList.findIndex((t) => t.id === track.id);
        if (idx !== -1) {
          setQueue(contextList);
          setCurrentIndex(idx);
          stateRef.current.queue = contextList;
          stateRef.current.currentIndex = idx;
          loadAndPlayTrack(contextList[idx]);
          return;
        }
        const nextQueue = [track, ...contextList];
        setQueue(nextQueue);
        setCurrentIndex(0);
        stateRef.current.queue = nextQueue;
        stateRef.current.currentIndex = 0;
        loadAndPlayTrack(track);
        return;
      }

      const existingIdx = stateRef.current.queue.findIndex((t) => t.id === track.id);
      if (existingIdx !== -1) {
        setCurrentIndex(existingIdx);
        stateRef.current.currentIndex = existingIdx;
        loadAndPlayTrack(stateRef.current.queue[existingIdx]);
      } else {
        const nextQueue = [...stateRef.current.queue, track];
        const newIdx = nextQueue.length - 1;
        setQueue(nextQueue);
        setCurrentIndex(newIdx);
        stateRef.current.queue = nextQueue;
        stateRef.current.currentIndex = newIdx;
        loadAndPlayTrack(track);
      }
    },
    [loadAndPlayTrack]
  );

  const playQueue = useCallback(
    (tracks: UnifiedTrack[], startIndex = 0, shuffleStart = false) => {
      if (tracks.length === 0) return;
      const ordered = [...tracks];
      let targetIdx = Math.max(0, Math.min(startIndex, ordered.length - 1));
      if (shuffleStart) {
        setIsShuffle(true);
        for (let i = ordered.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [ordered[i], ordered[j]] = [ordered[j], ordered[i]];
        }
        targetIdx = 0;
      }
      setQueue(ordered);
      setCurrentIndex(targetIdx);
      stateRef.current.queue = ordered;
      stateRef.current.currentIndex = targetIdx;
      loadAndPlayTrack(ordered[targetIdx]);
    },
    [loadAndPlayTrack]
  );

  const resumeActiveEngine = useCallback(() => {
    const ct = stateRef.current.currentTrack;
    if (!ct) return;
    userPausedRef.current = false;

    if (stateRef.current.activeEngine === 'youtube') {
      const yt = ytPlayerRef.current;
      if (!yt || !ytReadyRef.current) {
        loadAndPlayTrack(ct);
        return;
      }
      stopHtmlAudio();
      yt.playVideo();
      startKeepAliveSession();
      setIsPlaying(true);
      startYouTubePoll();
      return;
    }

    const audio = audioRef.current;
    if (!audio || !audio.src) {
      loadAndPlayTrack(ct);
      return;
    }
    stopYouTubeEngine();
    stopKeepAliveSession();
    audio
      .play()
      .then(() => setIsPlaying(true))
      .catch(() => loadAndPlayTrack(ct));
  }, [
    loadAndPlayTrack,
    startKeepAliveSession,
    startYouTubePoll,
    stopHtmlAudio,
    stopKeepAliveSession,
    stopYouTubeEngine,
  ]);

  const pauseActiveEngine = useCallback(() => {
    userPausedRef.current = true;
    clearBgResumeTimers();
    stopKeepAliveSession();

    if (stateRef.current.activeEngine === 'youtube') {
      const yt = ytPlayerRef.current;
      if (yt && ytReadyRef.current) {
        try {
          yt.pauseVideo();
        } catch {
          // Ignore
        }
      }
      setIsPlaying(false);
      return;
    }

    const audio = audioRef.current;
    if (audio) {
      audio.pause();
    }
    setIsPlaying(false);
  }, [clearBgResumeTimers, stopKeepAliveSession]);

  const togglePlay = useCallback(() => {
    if (!stateRef.current.currentTrack) return;
    if (stateRef.current.isPlaying) {
      pauseActiveEngine();
    } else {
      resumeActiveEngine();
    }
  }, [pauseActiveEngine, resumeActiveEngine]);

  const stopPlayback = useCallback(() => {
    userPausedRef.current = true;
    autoSwitchedToBgAudioRef.current = false;
    stopHtmlAudio();
    stopYouTubeEngine();
    stopKeepAliveSession();
    setIsPlaying(false);
    setIsBuffering(false);
    setIsNowPlayingOpen(false);
    setCurrentIndex(-1);
    setCurrentTime(0);
    setDuration(0);
    setPlaybackError(null);
  }, [stopHtmlAudio, stopKeepAliveSession, stopYouTubeEngine]);

  const nextTrack = useCallback(() => {
    const { queue: q, currentIndex: idx, isShuffle: shuf } = stateRef.current;
    if (q.length === 0) return;
    let nextIdx = idx + 1;
    if (shuf && q.length > 1) {
      const candidates = q.map((_, i) => i).filter((i) => i !== idx);
      nextIdx = candidates[Math.floor(Math.random() * candidates.length)];
    } else if (nextIdx >= q.length) {
      nextIdx = 0;
    }
    setCurrentIndex(nextIdx);
    stateRef.current.currentIndex = nextIdx;
    loadAndPlayTrack(q[nextIdx]);
  }, [loadAndPlayTrack]);

  const prevTrack = useCallback(() => {
    const {
      queue: q,
      currentIndex: idx,
      currentTrack: ct,
      activeEngine: eng,
      currentTime: curTime,
    } = stateRef.current;
    if (q.length === 0 || !ct) return;

    if (curTime > 3) {
      if (eng === 'youtube' && ytPlayerRef.current && ytReadyRef.current) {
        ytPlayerRef.current.seekTo(0, true);
      } else if (audioRef.current) {
        audioRef.current.currentTime = 0;
      }
      setCurrentTime(0);
      syncMediaSessionPosition(0, stateRef.current.duration, stateRef.current.playbackRate, true);
      return;
    }

    const prevIdx = idx - 1 >= 0 ? idx - 1 : q.length - 1;
    setCurrentIndex(prevIdx);
    stateRef.current.currentIndex = prevIdx;
    loadAndPlayTrack(q[prevIdx]);
  }, [loadAndPlayTrack, syncMediaSessionPosition]);

  const seek = useCallback(
    (seconds: number) => {
      const ct = stateRef.current.currentTrack;
      if (!ct) return;
      const clamped = Math.max(0, seconds);
      setCurrentTime(clamped);

      if (stateRef.current.activeEngine === 'youtube') {
        if (ytPlayerRef.current && ytReadyRef.current) {
          ytPlayerRef.current.seekTo(clamped, true);
        }
      } else if (audioRef.current) {
        audioRef.current.currentTime = clamped;
      }
      syncMediaSessionPosition(
        clamped,
        stateRef.current.duration,
        stateRef.current.playbackRate,
        true
      );
    },
    [syncMediaSessionPosition]
  );

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setVolumeState(clamped);
    const shouldMute = clamped === 0;
    setIsMuted(shouldMute);

    if (audioRef.current) {
      audioRef.current.volume = clamped;
      audioRef.current.muted = shouldMute;
    }
    if (ytPlayerRef.current && ytReadyRef.current) {
      try {
        if (shouldMute) ytPlayerRef.current.mute();
        else {
          ytPlayerRef.current.unMute();
          ytPlayerRef.current.setVolume(Math.round(clamped * 100));
        }
      } catch {
        // Ignore
      }
    }
  }, []);

  const toggleMute = useCallback(() => {
    const nextMuted = !stateRef.current.isMuted;
    setIsMuted(nextMuted);
    if (audioRef.current) {
      audioRef.current.muted = nextMuted;
      if (!nextMuted) audioRef.current.volume = stateRef.current.volume || 0.7;
    }
    if (ytPlayerRef.current && ytReadyRef.current) {
      try {
        if (nextMuted) ytPlayerRef.current.mute();
        else {
          ytPlayerRef.current.unMute();
          ytPlayerRef.current.setVolume(Math.round((stateRef.current.volume || 0.7) * 100));
        }
      } catch {
        // Ignore
      }
    }
  }, []);

  const setPlaybackRate = useCallback(
    (rate: number) => {
      setPlaybackRateState(rate);
      if (audioRef.current) audioRef.current.playbackRate = rate;
      if (ytPlayerRef.current && ytReadyRef.current) {
        try {
          ytPlayerRef.current.setPlaybackRate(rate);
        } catch {
          // Ignore
        }
      }
      syncMediaSessionPosition(stateRef.current.currentTime, stateRef.current.duration, rate, true);
    },
    [syncMediaSessionPosition]
  );

  const toggleShuffle = useCallback(() => setIsShuffle((prev) => !prev), []);

  const cycleRepeatMode = useCallback(() => {
    setRepeatMode((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  }, []);

  // Full Media Session API sync for Android & iOS lock-screen widget, artwork, scrubber, and transport controls
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
      return;
    }
    if (!currentTrack) {
      try {
        navigator.mediaSession.playbackState = 'none';
      } catch {
        // Ignore
      }
      return;
    }
    try {
      const artSrc = currentTrack.artwork || '';
      const artType = artSrc.endsWith('.png')
        ? 'image/png'
        : artSrc.endsWith('.webp')
        ? 'image/webp'
        : 'image/jpeg';

      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist,
        album: currentTrack.album || 'Sado',
        artwork: artSrc
          ? [
              { src: artSrc, sizes: '96x96', type: artType },
              { src: artSrc, sizes: '192x192', type: artType },
              { src: artSrc, sizes: '256x256', type: artType },
              { src: artSrc, sizes: '512x512', type: artType },
            ]
          : [],
      });
      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
      navigator.mediaSession.setActionHandler('play', resumeActiveEngine);
      navigator.mediaSession.setActionHandler('pause', pauseActiveEngine);
      navigator.mediaSession.setActionHandler('stop', pauseActiveEngine);
      navigator.mediaSession.setActionHandler('nexttrack', nextTrack);
      navigator.mediaSession.setActionHandler('previoustrack', prevTrack);
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number' && Number.isFinite(details.seekTime)) {
          seek(details.seekTime);
        }
      });
      navigator.mediaSession.setActionHandler('seekbackward', (details) => {
        const offset = details.seekOffset || 10;
        seek(Math.max(0, stateRef.current.currentTime - offset));
      });
      navigator.mediaSession.setActionHandler('seekforward', (details) => {
        const offset = details.seekOffset || 10;
        const maxDur = stateRef.current.duration || stateRef.current.currentTrack?.duration || 0;
        const nextPos = stateRef.current.currentTime + offset;
        seek(maxDur > 0 ? Math.min(maxDur, nextPos) : nextPos);
      });
    } catch {
      // Ignore unsupported handlers on older browsers
    }
  }, [currentTrack, isPlaying, nextTrack, pauseActiveEngine, prevTrack, resumeActiveEngine, seek]);

  const addToQueue = useCallback(
    (track: UnifiedTrack) => {
      setQueue((prev) => {
        if (prev.length === 0) {
          setCurrentIndex(0);
          loadAndPlayTrack(track);
          return [track];
        }
        return [...prev, track];
      });
      showToast(`"${track.title}" navbatga qo‘shildi`, 'success');
    },
    [loadAndPlayTrack, showToast]
  );

  const playNext = useCallback(
    (track: UnifiedTrack) => {
      setQueue((prev) => {
        if (prev.length === 0) {
          setCurrentIndex(0);
          loadAndPlayTrack(track);
          return [track];
        }
        const insertAt = Math.max(0, stateRef.current.currentIndex + 1);
        const copy = [...prev];
        copy.splice(insertAt, 0, track);
        return copy;
      });
      showToast(`"${track.title}" keyingisi qilib belgilandi`, 'success');
    },
    [loadAndPlayTrack, showToast]
  );

  const removeFromQueue = useCallback(
    (index: number) => {
      setQueue((prev) => {
        if (index < 0 || index >= prev.length) return prev;
        const copy = prev.filter((_, i) => i !== index);
        const curIdx = stateRef.current.currentIndex;

        if (copy.length === 0) {
          userPausedRef.current = true;
          stopHtmlAudio();
          stopYouTubeEngine();
          stopKeepAliveSession();
          setIsPlaying(false);
          setCurrentIndex(-1);
          setCurrentTime(0);
          setDuration(0);
        } else if (index < curIdx) {
          setCurrentIndex(curIdx - 1);
        } else if (index === curIdx) {
          const nextIdx = Math.min(curIdx, copy.length - 1);
          setCurrentIndex(nextIdx);
          stateRef.current.currentIndex = nextIdx;
          loadAndPlayTrack(copy[nextIdx]);
        }
        return copy;
      });
    },
    [loadAndPlayTrack, stopHtmlAudio, stopKeepAliveSession, stopYouTubeEngine]
  );

  const reorderQueue = useCallback((fromIndex: number, toIndex: number) => {
    setQueue((prev) => {
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= prev.length ||
        toIndex >= prev.length ||
        fromIndex === toIndex
      ) {
        return prev;
      }
      const copy = [...prev];
      const [moved] = copy.splice(fromIndex, 1);
      copy.splice(toIndex, 0, moved);

      const curIdx = stateRef.current.currentIndex;
      if (curIdx === fromIndex) setCurrentIndex(toIndex);
      else if (fromIndex < curIdx && toIndex >= curIdx) setCurrentIndex(curIdx - 1);
      else if (fromIndex > curIdx && toIndex <= curIdx) setCurrentIndex(curIdx + 1);
      return copy;
    });
  }, []);

  const clearQueue = useCallback(() => {
    userPausedRef.current = true;
    stopHtmlAudio();
    stopYouTubeEngine();
    stopKeepAliveSession();
    setQueue([]);
    setCurrentIndex(-1);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    showToast('Ijro navbati tozalandi', 'info');
  }, [showToast, stopHtmlAudio, stopKeepAliveSession, stopYouTubeEngine]);

  const jumpToQueueIndex = useCallback(
    (index: number) => {
      const q = stateRef.current.queue;
      if (index < 0 || index >= q.length) return;
      setCurrentIndex(index);
      stateRef.current.currentIndex = index;
      loadAndPlayTrack(q[index]);
    },
    [loadAndPlayTrack]
  );

  const uploadLocalFiles = useCallback(
    async (files: FileList | File[]): Promise<UnifiedTrack[]> => {
      const fileArray = Array.from(files);
      if (fileArray.length === 0) return [];
      try {
        const saved = await saveLocalAudioFiles(fileArray);
        if (saved.length === 0) {
          showToast(
            'Faqat audio fayllar (.mp3, .wav, .m4a, .ogg) qo‘llab-quvvatlanadi',
            'error'
          );
          return [];
        }
        setLocalTracks((prev) => [...saved, ...prev]);
        showToast(
          saved.length === 1
            ? `"${saved[0].title}" kutubxonaga saqlandi`
            : `${saved.length} ta audio fayl qurilmadan saqlandi`,
          'success'
        );
        return saved;
      } catch {
        showToast('Audio fayllarni saqlashda xatolik yuz berdi', 'error');
        return [];
      }
    },
    [showToast]
  );

  const removeLocalTrack = useCallback(
    async (id: string) => {
      await deleteLocalTrack(id);
      const cached = localUrlCacheRef.current.get(id);
      if (cached) {
        URL.revokeObjectURL(cached);
        localUrlCacheRef.current.delete(id);
      }
      setLocalTracks((prev) => prev.filter((t) => t.id !== id));
      setLikedTracks((prev) => prev.filter((t) => t.id !== id));
      setPlaylists((prev) =>
        prev.map((pl) => ({
          ...pl,
          tracks: pl.tracks.filter((t) => t.id !== id),
        }))
      );
      showToast('Mahalliy trek o‘chirildi', 'info');
    },
    [showToast]
  );

  const isTrackLiked = useCallback(
    (trackId: string) => likedTracks.some((t) => t.id === trackId),
    [likedTracks]
  );

  const toggleLikeTrack = useCallback(
    (track: UnifiedTrack) => {
      const exists = likedTracks.some((t) => t.id === track.id);
      if (exists) {
        setLikedTracks((prev) => prev.filter((t) => t.id !== track.id));
        showToast('Sevimlilardan olib tashlandi', 'info');
      } else {
        setLikedTracks((prev) => [{ ...track, addedAt: Date.now() }, ...prev]);
        showToast('Sevimlilarga qo‘shildi', 'success');
      }
    },
    [likedTracks, showToast]
  );

  const clearHistory = useCallback(() => {
    setHistory([]);
    showToast('Tinglash tarixi tozalandi', 'info');
  }, [showToast]);

  const createPlaylist = useCallback(
    (name: string, description?: string, initialTrack?: UnifiedTrack): Playlist => {
      const now = Date.now();
      const newPlaylist: Playlist = {
        id: `pl-${now}-${Math.random().toString(36).slice(2, 6)}`,
        name: name.trim() || 'Yangi pleylist',
        description: description?.trim() || '',
        coverArt: initialTrack?.artwork || ASSETS.silkAcoustic,
        tracks: initialTrack ? [initialTrack] : [],
        createdAt: now,
        updatedAt: now,
      };
      setPlaylists((prev) => [newPlaylist, ...prev]);
      showToast(`"${newPlaylist.name}" pleylisti yaratildi`, 'success');
      return newPlaylist;
    },
    [showToast]
  );

  const renamePlaylist = useCallback(
    (playlistId: string, name: string, description?: string) => {
      setPlaylists((prev) =>
        prev.map((pl) =>
          pl.id === playlistId
            ? {
                ...pl,
                name: name.trim() || pl.name,
                description: description !== undefined ? description.trim() : pl.description,
                updatedAt: Date.now(),
              }
            : pl
        )
      );
      showToast("Pleylist ma'lumotlari yangilandi", 'success');
    },
    [showToast]
  );

  const deletePlaylist = useCallback(
    (playlistId: string) => {
      setPlaylists((prev) => prev.filter((pl) => pl.id !== playlistId));
      showToast('Pleylist o‘chirildi', 'info');
    },
    [showToast]
  );

  const addTrackToPlaylist = useCallback(
    (playlistId: string, track: UnifiedTrack) => {
      let added = false;
      let targetName = '';
      setPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          targetName = pl.name;
          if (pl.tracks.some((t) => t.id === track.id)) return pl;
          added = true;
          return {
            ...pl,
            coverArt: pl.tracks.length === 0 && track.artwork ? track.artwork : pl.coverArt,
            tracks: [...pl.tracks, track],
            updatedAt: Date.now(),
          };
        })
      );
      if (added) {
        showToast(`"${track.title}" "${targetName}" pleylistiga qo‘shildi`, 'success');
      } else {
        showToast('Bu trek allaqachon pleylistda mavjud', 'info');
      }
    },
    [showToast]
  );

  const removeTrackFromPlaylist = useCallback(
    (playlistId: string, trackId: string) => {
      setPlaylists((prev) =>
        prev.map((pl) =>
          pl.id === playlistId
            ? {
                ...pl,
                tracks: pl.tracks.filter((t) => t.id !== trackId),
                updatedAt: Date.now(),
              }
            : pl
        )
      );
      showToast('Trek pleylistdan olib tashlandi', 'info');
    },
    [showToast]
  );

  const downloadTrack = useCallback(
    async (track: UnifiedTrack) => {
      if (downloadingIds[track.id]) return;

      setDownloadingIds((prev) => ({ ...prev, [track.id]: true }));
      showToast(`"${track.title}" to‘liq MP3 formatda yuklanmoqda...`, 'info');
      try {
        const result = await downloadTrackFile(track);
        // Also persist downloaded full-length MP3 into offline IndexedDB "Yuklanganlar" library!
        if (!result.isFromLocal) {
          try {
            const savedOffline = await saveDownloadedBlobToLibrary(track, result.blob, result.ext);
            setLocalTracks((prev) => [
              savedOffline,
              ...prev.filter((item) => item.id !== savedOffline.id),
            ]);
          } catch {
            // File already downloaded to device even if IndexedDB quota is full
          }
        }
        showToast(
          result.isFromLocal
            ? `"${track.title}" qurilmaga saqlandi`
            : `"${track.title}" to‘liq ${result.ext.toUpperCase()} yuklandi va Yuklanganlar bo‘limiga saqlandi`,
          'success'
        );
      } catch (err) {
        showToast(
          err instanceof Error
            ? err.message
            : 'Yuklab olishda xatolik yuz berdi. Internet aloqasini tekshiring.',
          'error'
        );
      } finally {
        setDownloadingIds((prev) => {
          const next = { ...prev };
          delete next[track.id];
          return next;
        });
      }
    },
    [downloadingIds, showToast]
  );

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        if (patch.defaultPlaybackRate !== undefined) {
          setPlaybackRate(patch.defaultPlaybackRate);
        }
        if (patch.preferVideoMode !== undefined) {
          setShowYouTubeVideo(patch.preferVideoMode);
        }
        return next;
      });
      showToast('Sozlamalar saqlandi', 'success');
    },
    [setPlaybackRate, setShowYouTubeVideo, showToast]
  );

  const value = useMemo<UnifiedPlayerContextValue>(
    () => ({
      queue,
      currentIndex,
      currentTrack,
      activeEngine,
      isPlaying,
      isBuffering,
      currentTime,
      duration,
      volume,
      isMuted,
      playbackRate,
      isShuffle,
      repeatMode,
      playbackError,
      playTrack,
      playQueue,
      togglePlay,
      stopPlayback,
      nextTrack,
      prevTrack,
      seek,
      setVolume,
      toggleMute,
      setPlaybackRate,
      toggleShuffle,
      cycleRepeatMode,
      addToQueue,
      playNext,
      removeFromQueue,
      reorderQueue,
      clearQueue,
      jumpToQueueIndex,
      ytUser,
      ytToken,
      ytChannel,
      isYouTubeConnecting,
      ytAuthError,
      ytAuthErrorCode,
      clearYtAuthError,
      connectYouTubeAccount,
      disconnectYouTubeAccount,
      localTracks,
      isLoadingLocal,
      uploadLocalFiles,
      removeLocalTrack,
      likedTracks,
      isTrackLiked,
      toggleLikeTrack,
      history,
      clearHistory,
      playlists,
      createPlaylist,
      renamePlaylist,
      deletePlaylist,
      addTrackToPlaylist,
      removeTrackFromPlaylist,
      downloadingIds,
      downloadTrack,
      settings,
      updateSettings,
      isNowPlayingOpen,
      setIsNowPlayingOpen,
      isQueueOpen,
      setIsQueueOpen,
      showYouTubeVideo,
      setShowYouTubeVideo,
      playlistModalTrack,
      setPlaylistModalTrack,
      isSettingsOpen,
      setIsSettingsOpen,
      toasts,
      showToast,
      dismissToast,
      registerYouTubeHost,
      miniVideoSlotEl,
      fullVideoSlotEl,
      registerMiniVideoSlot,
      registerFullVideoSlot,
    }),
    [
      queue,
      currentIndex,
      currentTrack,
      activeEngine,
      isPlaying,
      isBuffering,
      currentTime,
      duration,
      volume,
      isMuted,
      playbackRate,
      isShuffle,
      repeatMode,
      playbackError,
      playTrack,
      playQueue,
      togglePlay,
      stopPlayback,
      nextTrack,
      prevTrack,
      seek,
      setVolume,
      toggleMute,
      setPlaybackRate,
      toggleShuffle,
      cycleRepeatMode,
      addToQueue,
      playNext,
      removeFromQueue,
      reorderQueue,
      clearQueue,
      jumpToQueueIndex,
      ytUser,
      ytToken,
      ytChannel,
      isYouTubeConnecting,
      ytAuthError,
      ytAuthErrorCode,
      clearYtAuthError,
      connectYouTubeAccount,
      disconnectYouTubeAccount,
      localTracks,
      isLoadingLocal,
      uploadLocalFiles,
      removeLocalTrack,
      likedTracks,
      isTrackLiked,
      toggleLikeTrack,
      history,
      clearHistory,
      playlists,
      createPlaylist,
      renamePlaylist,
      deletePlaylist,
      addTrackToPlaylist,
      removeTrackFromPlaylist,
      downloadingIds,
      downloadTrack,
      settings,
      updateSettings,
      isNowPlayingOpen,
      isQueueOpen,
      showYouTubeVideo,
      setShowYouTubeVideo,
      playlistModalTrack,
      isSettingsOpen,
      toasts,
      showToast,
      dismissToast,
      registerYouTubeHost,
      miniVideoSlotEl,
      fullVideoSlotEl,
      registerMiniVideoSlot,
      registerFullVideoSlot,
    ]
  );

  return (
    <UnifiedPlayerContext.Provider value={value}>
      {/* DOM-attached audio elements ensure uninterrupted iOS Safari & Android Chrome lock-screen playback */}
      <audio ref={audioRef} preload="auto" playsInline className="hidden" aria-hidden="true" />
      <audio
        ref={keepAliveAudioRef}
        loop
        preload="auto"
        playsInline
        className="hidden"
        aria-hidden="true"
      />
      {children}
    </UnifiedPlayerContext.Provider>
  );
};

export function useUnifiedPlayer(): UnifiedPlayerContextValue {
  const ctx = useContext(UnifiedPlayerContext);
  if (!ctx) {
    throw new Error('useUnifiedPlayer must be used inside UnifiedPlayerProvider');
  }
  return ctx;
}

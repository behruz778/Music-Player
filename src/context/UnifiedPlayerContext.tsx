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
  AppNotification,
  AppSettings,
  EqPresetId,
  EqualizerSettings,
  PipCorner,
  Playlist,
  RepeatMode,
  SleepTimerMode,
  ToastMessage,
  UnifiedTrack,
  VideoPlayerMode,
} from '../types/media';
import {
  DEFAULT_EQ_SETTINGS,
  EQ_PRESETS,
  equalizerEngine,
  getEqCompatibleStreamUrl,
  isEqualizerProcessingActive,
  loadEqualizerSettings,
  saveEqualizerSettings,
} from '../services/equalizerEngine';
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
  getVideoLoadedFraction?: () => number;
  destroy: () => void;
}

const STORAGE_KEYS = {
  PLAYLISTS: 'sado_playlists_v1',
  LIKED: 'sado_liked_v1',
  HISTORY: 'sado_history_v1',
  SETTINGS: 'sado_settings_v1',
  WATCH_PROGRESS: 'sado_watch_progress_v1',
  WATCH_LATER: 'sado_watch_later_v1',
  PIP_CORNER: 'sado_pip_corner_v1',
  NOTIFICATIONS: 'sado_notifications_v1',
};

const DEFAULT_SETTINGS: AppSettings = {
  youtubeApiKey: '',
  defaultPlaybackRate: 1,
  preferVideoMode: false,
  keepScreenAwake: false,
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

export interface PlayerTimeContextValue {
  currentTime: number;
  duration: number;
  buffered: number;
}

export interface PlayerStateContextValue {
  // Active playback state (stable — does NOT update on time ticks!)
  queue: UnifiedTrack[];
  currentIndex: number;
  currentTrack: UnifiedTrack | null;
  activeEngine: 'html5' | 'youtube';
  activeSource: 'html5' | 'youtube';
  isPlaying: boolean;
  isBuffering: boolean;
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

  // Settings & Screen Wake Lock
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => void;
  isWakeLockSupported: boolean;
  isWakeLockActive: boolean;

  // Smart Dual Mini-Player & Video PiP (Mutually Exclusive)
  videoPlayerMode: VideoPlayerMode;
  pipCorner: PipCorner;
  setPipCorner: (corner: PipCorner) => void;
  relatedVideos: UnifiedTrack[];
  openVideoPlayer: (track: UnifiedTrack, relatedList?: UnifiedTrack[]) => void;
  minimizeVideoToPiP: () => void;
  restoreVideoFromPiP: () => void;
  closeVideoPlayer: () => void;

  // Real Web Audio API 5-Band Graphic Equalizer (Closed by Default On-Demand Sheet)
  isEqOpen: boolean;
  setIsEqOpen: (open: boolean) => void;
  eqSettings: EqualizerSettings;
  updateEqSettings: (patch: Partial<EqualizerSettings>) => void;
  setEqBandGain: (bandIndex: number, gainDb: number) => void;
  applyEqPreset: (presetId: Exclude<EqPresetId, 'custom'>) => void;
  resetEq: () => void;

  // Sleep Timer
  sleepTimerMode: SleepTimerMode;
  sleepTimerRemainingSec: number;
  setSleepTimer: (mode: SleepTimerMode) => void;

  // Watch Progress, Watch Later & Notifications
  watchProgress: Record<string, number>;
  watchLater: UnifiedTrack[];
  isInWatchLater: (trackId: string) => boolean;
  toggleWatchLater: (track: UnifiedTrack) => void;
  notifications: AppNotification[];
  unreadNotificationCount: number;
  markNotificationsRead: () => void;
  clearNotifications: () => void;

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

export type UnifiedPlayerContextValue = PlayerStateContextValue;

export const PlayerStateContext = createContext<PlayerStateContextValue | null>(null);
export const PlayerTimeContext = createContext<PlayerTimeContextValue | null>(null);

export const UnifiedPlayerProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  // Persistent library state
  const [settings, setSettings] = useState<AppSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...readJsonStorage<Partial<AppSettings>>(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS),
  }));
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
  const [buffered, setBuffered] = useState(0);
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

  // Global overlays & Dual Mini-Player Video/PiP state
  const [isNowPlayingOpen, setIsNowPlayingOpen] = useState(false);
  const [isQueueOpen, setIsQueueOpen] = useState(false);
  const [showYouTubeVideo, setShowYouTubeVideoState] = useState(
    () => readJsonStorage<AppSettings>(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS).preferVideoMode
  );
  const [videoPlayerMode, setVideoPlayerMode] = useState<VideoPlayerMode>('none');
  const [pipCorner, setPipCornerState] = useState<PipCorner>(() =>
    readJsonStorage<PipCorner>(STORAGE_KEYS.PIP_CORNER, 'bottom-right')
  );
  const [relatedVideos, setRelatedVideos] = useState<UnifiedTrack[]>([]);

  // Real Web Audio API Graphic Equalizer state (STRICTLY CLOSED BY DEFAULT)
  const [isEqOpen, setIsEqOpen] = useState(false);
  const [eqSettings, setEqSettings] = useState<EqualizerSettings>(() => loadEqualizerSettings());
  const eqSettingsRef = useRef<EqualizerSettings>(eqSettings);
  eqSettingsRef.current = eqSettings;

  // Keep Screen Awake (navigator.wakeLock) strictly scoped to active playback
  const isWakeLockSupported = typeof navigator !== 'undefined' && 'wakeLock' in navigator;
  const [isWakeLockActive, setIsWakeLockActive] = useState(false);
  const wakeLockRef = useRef<{
    released?: boolean;
    release: () => Promise<void>;
    addEventListener?: (type: 'release', listener: () => void) => void;
  } | null>(null);
  const htmlBgResumeCountRef = useRef(0);

  // Sleep Timer state
  const [sleepTimerMode, setSleepTimerMode] = useState<SleepTimerMode>('off');
  const [sleepTimerRemainingSec, setSleepTimerRemainingSec] = useState(0);
  const sleepTimerModeRef = useRef<SleepTimerMode>('off');
  sleepTimerModeRef.current = sleepTimerMode;

  // Watch Progress, Watch Later & Notifications
  const [watchProgress, setWatchProgress] = useState<Record<string, number>>(() =>
    readJsonStorage<Record<string, number>>(STORAGE_KEYS.WATCH_PROGRESS, {})
  );
  const lastWatchSaveRef = useRef(0);
  const [watchLater, setWatchLater] = useState<UnifiedTrack[]>(() =>
    readJsonStorage<UnifiedTrack[]>(STORAGE_KEYS.WATCH_LATER, [])
  );
  const [notifications, setNotifications] = useState<AppNotification[]>(() => {
    const saved = readJsonStorage<AppNotification[]>(STORAGE_KEYS.NOTIFICATIONS, []);
    if (saved.length > 0) return saved;
    return [
      {
        id: 'notif-welcome',
        title: 'Sado Liquid Glass yangilandi',
        body: '5-polosali Web Audio Ekvalayzer, Uyqu taymeri va suzuvchi YouTube PiP endi tayyor.',
        time: Date.now(),
        read: false,
      },
    ];
  });

  const [playlistModalTrack, setPlaylistModalTrack] = useState<UnifiedTrack | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [miniVideoSlotEl, setMiniVideoSlotEl] = useState<HTMLDivElement | null>(null);
  const [fullVideoSlotEl, setFullVideoSlotEl] = useState<HTMLDivElement | null>(null);
  const rawHtmlAudioUrlRef = useRef<string | null>(null);
  const directFallbackTriedRef = useRef(false);

  const setPipCorner = useCallback((corner: PipCorner) => {
    setPipCornerState(corner);
    try {
      localStorage.setItem(STORAGE_KEYS.PIP_CORNER, JSON.stringify(corner));
    } catch {
      // ignore
    }
  }, []);

  const pushNotification = useCallback((title: string, body: string, track?: UnifiedTrack) => {
    const item: AppNotification = {
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      body,
      time: Date.now(),
      read: false,
      track,
    };
    setNotifications((prev) => [item, ...prev].slice(0, 25));
  }, []);

  const unreadNotificationCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const markNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => (n.read ? n : { ...n, read: true })));
  }, []);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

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
  const LOCAL_URL_LRU_LIMIT = 3;
  const fullLengthCacheRef = useRef<Map<string, { youtubeId: string; duration: number }>>(
    new Map()
  );
  const backgroundAudioCacheRef = useRef<
    Map<string, { audioUrl: string; duration: number } | 'none'>
  >(new Map());
  const playbackRequestIdRef = useRef(0);
  const ytPollRef = useRef<number | null>(null);
  const lastHtmlTimeUpdateRef = useRef(0);
  const userPausedRef = useRef(false);
  const autoSwitchedToBgAudioRef = useRef(false);
  const bgResumeAttemptsRef = useRef(0);
  const bgResumeTimersRef = useRef<number[]>([]);
  const lastMediaPosSyncRef = useRef(0);
  const syncMediaSessionRef = useRef<(track: UnifiedTrack | null, playing: boolean) => void>(() => {});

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

  useEffect(() => {
    saveEqualizerSettings(eqSettings);
    // Lazily attach Web Audio API ONLY when the user actively enables non-flat EQ processing.
    // Leaving <audio> unattached by default guarantees uninterrupted iOS Safari/PWA lock-screen playback.
    if (isEqualizerProcessingActive(eqSettings) && !equalizerEngine.isAttached()) {
      const audio = audioRef.current;
      const src = audio?.src || '';
      const canAttach =
        src.startsWith('blob:') ||
        src.startsWith('data:') ||
        src.startsWith('/') ||
        (typeof window !== 'undefined' && src.startsWith(window.location.origin));
      if (audio && canAttach) {
        equalizerEngine.attachToAudioElement(audio);
        equalizerEngine.resume().catch(() => {});
      }
    }
    equalizerEngine.applySettings(eqSettings);
  }, [eqSettings]);

  // Apply iOS Safari inline & AirPlay attributes directly on DOM <audio> elements
  useEffect(() => {
    const elements = [audioRef.current, keepAliveAudioRef.current];
    elements.forEach((el) => {
      if (!el) return;
      el.setAttribute('webkit-playsinline', 'true');
      el.setAttribute('playsinline', 'true');
      el.setAttribute('x-webkit-airplay', 'allow');
    });
  }, []);

  // Automatically resume suspended Web AudioContext on user interaction (mobile Safari / Chrome)
  useEffect(() => {
    const handleGestureResume = () => {
      if (equalizerEngine.isAttached()) {
        equalizerEngine.resume().catch(() => {});
      }
    };
    window.addEventListener('pointerdown', handleGestureResume, { passive: true });
    window.addEventListener('keydown', handleGestureResume, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleGestureResume);
      window.removeEventListener('keydown', handleGestureResume);
    };
  }, []);

  // Optional "Keep Screen Awake" (navigator.wakeLock) — ONLY held while audio/video is actively playing
  useEffect(() => {
    if (!isWakeLockSupported) return;
    let cancelled = false;

    const releaseWakeLock = async () => {
      const sentinel = wakeLockRef.current;
      wakeLockRef.current = null;
      if (sentinel && !sentinel.released) {
        try {
          await sentinel.release();
        } catch {
          // Ignore already-released sentinel
        }
      }
      if (!cancelled) {
        setIsWakeLockActive(false);
      }
    };

    const requestWakeLock = async () => {
      if (cancelled || document.hidden || !settings.keepScreenAwake || !isPlaying) {
        return;
      }
      if (wakeLockRef.current && !wakeLockRef.current.released) {
        setIsWakeLockActive(true);
        return;
      }
      try {
        const nav = navigator as Navigator & {
          wakeLock?: {
            request: (type: 'screen') => Promise<{
              released?: boolean;
              release: () => Promise<void>;
              addEventListener?: (type: 'release', listener: () => void) => void;
            }>;
          };
        };
        const sentinel = await nav.wakeLock?.request('screen');
        if (!sentinel) return;
        if (cancelled || document.hidden || !stateRef.current.isPlaying) {
          sentinel.release().catch(() => {});
          return;
        }
        wakeLockRef.current = sentinel;
        setIsWakeLockActive(true);
        sentinel.addEventListener?.('release', () => {
          if (wakeLockRef.current === sentinel) {
            wakeLockRef.current = null;
          }
          if (!cancelled) {
            setIsWakeLockActive(false);
          }
        });
      } catch {
        if (!cancelled) {
          setIsWakeLockActive(false);
        }
      }
    };

    if (settings.keepScreenAwake && isPlaying && !document.hidden) {
      requestWakeLock();
    } else {
      releaseWakeLock();
    }

    const handleWakeVisibility = () => {
      if (!document.hidden && settings.keepScreenAwake && stateRef.current.isPlaying) {
        requestWakeLock();
      }
    };

    document.addEventListener('visibilitychange', handleWakeVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleWakeVisibility);
      releaseWakeLock();
    };
  }, [isPlaying, isWakeLockSupported, settings.keepScreenAwake]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.WATCH_LATER, JSON.stringify(watchLater));
    } catch {
      // Ignore
    }
  }, [watchLater]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(notifications));
    } catch {
      // Ignore
    }
  }, [notifications]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.WATCH_PROGRESS, JSON.stringify(watchProgress));
    } catch {
      // Ignore
    }
  }, [watchProgress]);

  const recordWatchProgress = useCallback((trackId: string, pos: number, dur: number, force = false) => {
    if (!trackId || !Number.isFinite(dur) || dur < 10) return;
    const now = Date.now();
    if (!force && now - lastWatchSaveRef.current < 3000) return;
    lastWatchSaveRef.current = now;
    const ratio = Math.max(0, Math.min(1, pos / dur));
    if (ratio < 0.02) return;
    setWatchProgress((prev) => {
      if (Math.abs((prev[trackId] || 0) - ratio) < 0.02 && !force) return prev;
      const keys = Object.keys(prev);
      const next = { ...prev, [trackId]: ratio >= 0.96 ? 1 : Number(ratio.toFixed(3)) };
      if (keys.length > 150) {
        delete next[keys[0]];
      }
      return next;
    });
  }, []);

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
    pendingYouTubeRef.current = null;
    const yt = ytPlayerRef.current;
    if (yt && ytReadyRef.current) {
      try {
        yt.pauseVideo();
        yt.stopVideo();
      } catch {
        // Ignore
      }
    }
  }, [clearBgResumeTimers, stopYouTubePoll]);

  // Synchronous Single Audio Lock: immediately silences BOTH engines before any new track starts
  const stopAllPlayers = useCallback(() => {
    stopYouTubePoll();
    clearBgResumeTimers();
    stopKeepAliveSession();
    isPrimingAudioRef.current = false;
    pendingHtmlSeekRef.current = null;
    pendingYouTubeRef.current = null;

    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      try {
        audio.currentTime = 0;
      } catch {
        // Ignore
      }
    }

    const yt = ytPlayerRef.current;
    if (yt && ytReadyRef.current) {
      try {
        yt.pauseVideo();
        yt.stopVideo();
      } catch {
        // Ignore
      }
    }
  }, [clearBgResumeTimers, stopKeepAliveSession, stopYouTubePoll]);

  // Visible-only 500ms YouTube time polling (zero CPU wakeups when paused or tab hidden)
  const startYouTubePoll = useCallback(() => {
    stopYouTubePoll();
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
      return;
    }
    ytPollRef.current = window.setInterval(() => {
      if (
        (typeof document !== 'undefined' && document.visibilityState !== 'visible') ||
        !stateRef.current.isPlaying ||
        stateRef.current.activeEngine !== 'youtube'
      ) {
        stopYouTubePoll();
        return;
      }
      const yt = ytPlayerRef.current;
      if (!yt || !ytReadyRef.current) return;
      try {
        const t = yt.getCurrentTime();
        const d = yt.getDuration();
        if (Number.isFinite(t)) {
          stateRef.current.currentTime = t;
          setCurrentTime(t);
        }
        if (Number.isFinite(d) && d > 0) {
          stateRef.current.duration = d;
          setDuration(d);
          const frac = yt.getVideoLoadedFraction?.();
          if (typeof frac === 'number' && Number.isFinite(frac)) {
            setBuffered(Math.max(0, Math.min(d, frac * d)));
          }
        }
        if (Number.isFinite(t) && Number.isFinite(d) && d > 0) {
          syncMediaSessionPosition(t, d, stateRef.current.playbackRate);
          if (stateRef.current.currentTrack) {
            recordWatchProgress(stateRef.current.currentTrack.id, t, d);
          }
        }
      } catch {
        // Ignore
      }
    }, 500);
  }, [recordWatchProgress, stopYouTubePoll, syncMediaSessionPosition]);

  const pushToHistory = useCallback((track: UnifiedTrack) => {
    setHistory((prev) => {
      const filtered = prev.filter((item) => item.id !== track.id);
      return [{ ...track, addedAt: Date.now() }, ...filtered].slice(0, 60);
    });
  }, []);

  const playHtmlAudioStream = useCallback(
    async (
      src: string,
      options?: { startSeconds?: number; autoplay?: boolean; seq?: number; durationHint?: number; skipProxy?: boolean }
    ): Promise<boolean> => {
      const startSeconds = options?.startSeconds || 0;
      const autoplay = options?.autoplay !== false;
      const seq = options?.seq;

      if (seq !== undefined && seq !== playbackRequestIdRef.current) {
        return false;
      }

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

      rawHtmlAudioUrlRef.current = src;
      directFallbackTriedRef.current = Boolean(options?.skipProxy);
      const effectiveSrc = options?.skipProxy ? src : getEqCompatibleStreamUrl(src);

      // CRITICAL iOS Background Audio fix:
      // Only attach <audio> to Web Audio API AudioContext when the user actively enables non-flat EQ.
      // When EQ is OFF or Flat, native <audio> plays directly through OS hardware media pipelines
      // so iOS Safari / PWA never suspends playback on screen lock.
      const canAttachEq =
        effectiveSrc.startsWith('blob:') ||
        effectiveSrc.startsWith('data:') ||
        effectiveSrc.startsWith('/') ||
        effectiveSrc.startsWith(window.location.origin);

      if (canAttachEq && isEqualizerProcessingActive(eqSettingsRef.current)) {
        equalizerEngine.attachToAudioElement(audio);
        equalizerEngine.applySettings(eqSettingsRef.current);
      } else if (equalizerEngine.isAttached()) {
        equalizerEngine.applySettings(eqSettingsRef.current);
      }

      const { volume: vol, isMuted: muted, playbackRate: rate } = stateRef.current;
      pendingHtmlSeekRef.current = startSeconds > 0 ? startSeconds : null;

      audio.src = effectiveSrc;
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
        if (equalizerEngine.isAttached()) {
          await equalizerEngine.resume();
        }
        if (seq !== undefined && seq !== playbackRequestIdRef.current) {
          audio.pause();
          return false;
        }
        await audio.play();
        if (seq !== undefined && seq !== playbackRequestIdRef.current) {
          audio.pause();
          return false;
        }
        if (options?.durationHint && options.durationHint > 0) {
          stateRef.current.duration = options.durationHint;
          setDuration(options.durationHint);
        }
        setIsPlaying(true);
        setIsBuffering(false);
        setPlaybackError(null);
        return true;
      } catch (err) {
        if (seq !== undefined && seq !== playbackRequestIdRef.current) return false;
        throw err;
      }
    },
    [stopKeepAliveSession, stopYouTubeEngine]
  );

  const startYouTubeVideo = useCallback(
    (videoId: string, startSeconds = 0, autoplay = true, seq?: number) => {
      if (seq !== undefined && seq !== playbackRequestIdRef.current) {
        return;
      }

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
            if (document.visibilityState === 'visible') {
              startYouTubePoll();
            }
          } else {
            stopKeepAliveSession();
            stopYouTubePoll();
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
      stopYouTubePoll,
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

  // Core engine loader: Single Audio Lock (playbackRequestIdRef + stopAllPlayers) prevents any race condition or overlapping audio!
  const loadAndPlayTrack = useCallback(
    async (track: UnifiedTrack) => {
      const reqId = ++playbackRequestIdRef.current;
      userPausedRef.current = false;
      autoSwitchedToBgAudioRef.current = false;
      bgResumeAttemptsRef.current = 0;

      // Immediately silence BOTH HTML5 <audio> and YouTube IFrame synchronously before loading new source
      stopAllPlayers();

      setPlaybackError(null);
      stateRef.current.currentTime = 0;
      stateRef.current.duration = track.duration || 0;
      setCurrentTime(0);
      setDuration(track.duration || 0);
      setBuffered(0);
      setIsBuffering(true);
      pushToHistory(track);

      // Force-refresh OS Lock-Screen Media Session metadata & action handlers immediately on track start
      syncMediaSessionRef.current(track, true);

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
          if (reqId !== playbackRequestIdRef.current) return;
          startYouTubeVideo(videoId, 0, true, reqId);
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
            if (reqId !== playbackRequestIdRef.current) return;
            await playHtmlAudioStream(cachedBg.audioUrl, {
              seq: reqId,
              durationHint: cachedBg.duration || track.duration,
            });
            return;
          } catch {
            if (reqId !== playbackRequestIdRef.current) return;
            startYouTubeVideo(videoId, 0, true, reqId);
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
          if (reqId !== playbackRequestIdRef.current) return;

          if (resolved?.audioUrl) {
            backgroundAudioCacheRef.current.set(track.id, resolved);
            try {
              await playHtmlAudioStream(resolved.audioUrl, {
                seq: reqId,
                durationHint: resolved.duration || track.duration,
              });
              return;
            } catch {
              if (reqId !== playbackRequestIdRef.current) return;
            }
          } else {
            backgroundAudioCacheRef.current.set(track.id, 'none');
          }
        }

        if (reqId !== playbackRequestIdRef.current) return;
        // Pure YouTube-only video (no separate audio stream found) -> play via YouTube IFrame + lock-screen protection
        startYouTubeVideo(videoId, 0, true, reqId);
        return;
      }

      // Case 2: Spotify/iTunes catalog track whose preview is 30s -> auto-upgrade to FULL-LENGTH song!
      if (track.source === 'online' && track.isFullLength === false) {
        const cachedBg = backgroundAudioCacheRef.current.get(track.id);
        if (cachedBg && cachedBg !== 'none') {
          try {
            if (reqId !== playbackRequestIdRef.current) return;
            await playHtmlAudioStream(cachedBg.audioUrl, {
              seq: reqId,
              durationHint: cachedBg.duration || track.duration,
            });
            return;
          } catch {
            if (reqId !== playbackRequestIdRef.current) return;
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
          if (reqId !== playbackRequestIdRef.current) return;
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
                seq: reqId,
                durationHint: resolvedBg.duration || track.duration,
              });
              return;
            } catch {
              if (reqId !== playbackRequestIdRef.current) return;
            }
          } else {
            backgroundAudioCacheRef.current.set(track.id, 'none');
          }
        }

        // Next try full-length YouTube upgrade
        const cachedFull = fullLengthCacheRef.current.get(track.id);
        if (cachedFull) {
          if (reqId !== playbackRequestIdRef.current) return;
          if (cachedFull.duration > 0) setDuration(cachedFull.duration);
          startYouTubeVideo(cachedFull.youtubeId, 0, true, reqId);
          return;
        }

        const resolved = await resolveFullLengthVersion(track.title, track.artist);
        if (reqId !== playbackRequestIdRef.current) return;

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
          startYouTubeVideo(resolved.youtubeId, 0, true, reqId);
          return;
        }
        // If full-length lookup couldn't match, gracefully play preview audioUrl below
      }

      // Case 3: Full-length Local IndexedDB audio OR Full-length Audius / JioSaavn / Online HTML5 audio stream
      try {
        let resolvedSrc = track.audioUrl || '';

        if (track.source === 'local') {
          const fileKey = track.localFileId || track.id;
          const cache = localUrlCacheRef.current;
          const cached = cache.get(fileKey);
          if (cached) {
            // Refresh LRU recency so the last 3 played local tracks remain warm
            cache.delete(fileKey);
            cache.set(fileKey, cached);
            resolvedSrc = cached;
          } else {
            primeMainAudioGesture();
            const blob = await getLocalAudioBlob(fileKey);
            if (reqId !== playbackRequestIdRef.current) return;
            if (!blob) {
              stopHtmlAudio();
              setIsBuffering(false);
              setIsPlaying(false);
              setPlaybackError("Mahalliy audio fayl qurilma xotirasida topilmadi.");
              showToast("Mahalliy fayl topilmadi — qayta yuklab ko‘ring", 'error');
              return;
            }
            const objUrl = URL.createObjectURL(blob);
            cache.set(fileKey, objUrl);
            // Bounded 3-track LRU eviction: revoke older Blob URLs immediately to prevent iOS Safari RAM pressure
            while (cache.size > LOCAL_URL_LRU_LIMIT) {
              const oldestKey = cache.keys().next().value as string | undefined;
              if (!oldestKey || oldestKey === fileKey) break;
              const oldestUrl = cache.get(oldestKey);
              cache.delete(oldestKey);
              if (oldestUrl) {
                URL.revokeObjectURL(oldestUrl);
              }
            }
            resolvedSrc = objUrl;
          }
        }

        if (reqId !== playbackRequestIdRef.current) return;
        if (!resolvedSrc) {
          stopHtmlAudio();
          setIsBuffering(false);
          setIsPlaying(false);
          setPlaybackError("Audio oqimi mavjud emas.");
          return;
        }

        await playHtmlAudioStream(resolvedSrc, { seq: reqId, durationHint: track.duration });
      } catch (err) {
        if (reqId !== playbackRequestIdRef.current) return;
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
      playHtmlAudioStream,
      prefetchUpcomingTrack,
      primeMainAudioGesture,
      pushToHistory,
      showToast,
      startYouTubeVideo,
      stopAllPlayers,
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
        const reqId = ++playbackRequestIdRef.current;
        const pos = audioRef.current?.currentTime || curTime || 0;
        setIsBuffering(playing);
        startYouTubeVideo(ct.youtubeId, pos, playing, reqId);
      } else if (!show && eng === 'youtube') {
        const cachedBg = backgroundAudioCacheRef.current.get(ct.id);
        if (cachedBg && cachedBg !== 'none') {
          const reqId = ++playbackRequestIdRef.current;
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
            seq: reqId,
          }).catch(() => {
            // Stay cleanly on YouTube IFrame if HTML5 audio fails and request is still current
            if (reqId === playbackRequestIdRef.current) {
              startYouTubeVideo(ct.youtubeId!, pos, playing, reqId);
            }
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

    // Sleep timer: stop cleanly at End of Track
    if (sleepTimerModeRef.current === 'end_of_track') {
      userPausedRef.current = true;
      setSleepTimerMode('off');
      setSleepTimerRemainingSec(0);
      stopHtmlAudio();
      stopYouTubeEngine();
      stopKeepAliveSession();
      setIsPlaying(false);
      showToast('Uyqu taymeri tugadi — ijro to‘xtatildi', 'info');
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
  }, [loadAndPlayTrack, showToast, stopHtmlAudio, stopKeepAliveSession, stopYouTubeEngine, stopYouTubePoll]);

  handleTrackEndedRef.current = handleTrackEnded;

  // Bind listeners to the DOM-attached persistent HTML5 <audio> element
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onPlay = () => {
      if (isPrimingAudioRef.current) return;
      // Strict Single Audio Lock: if YouTube is now the active source, silence rogue <audio> immediately
      if (stateRef.current.activeEngine !== 'html5') {
        audio.pause();
        return;
      }
      htmlBgResumeCountRef.current = 0;
      if (ytPlayerRef.current && ytReadyRef.current) {
        try {
          ytPlayerRef.current.pauseVideo();
        } catch {
          // Ignore
        }
      }
      stopYouTubePoll();
      stopKeepAliveSession();
      if (equalizerEngine.isAttached()) {
        equalizerEngine.resume().catch(() => {});
      }
      setIsPlaying(true);
      setIsBuffering(false);
    };
    const onPause = () => {
      if (isPrimingAudioRef.current) return;
      if (stateRef.current.activeEngine === 'html5') {
        // Resist involuntary mobile OS suspension right after screen lock unless user explicitly paused
        if (
          document.hidden &&
          !userPausedRef.current &&
          audio.src &&
          !audio.ended &&
          htmlBgResumeCountRef.current < 2
        ) {
          htmlBgResumeCountRef.current += 1;
          const retryDelay = 240 * htmlBgResumeCountRef.current;
          const timerId = window.setTimeout(() => {
            if (
              document.hidden &&
              !userPausedRef.current &&
              stateRef.current.activeEngine === 'html5' &&
              audio.paused &&
              !audio.ended
            ) {
              if (equalizerEngine.isAttached()) {
                equalizerEngine.resume().catch(() => {});
              }
              audio.play().catch(() => {});
            }
          }, retryDelay);
          bgResumeTimersRef.current.push(timerId);
          return;
        }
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
    const updateHtmlBuffered = () => {
      if (isPrimingAudioRef.current || stateRef.current.activeEngine !== 'html5') return;
      try {
        if (audio.buffered && audio.buffered.length > 0) {
          const end = audio.buffered.end(audio.buffered.length - 1);
          if (Number.isFinite(end)) setBuffered(end);
        }
      } catch {
        // Ignore
      }
    };
    const onTimeUpdate = () => {
      if (isPrimingAudioRef.current) return;
      if (stateRef.current.activeEngine === 'html5') {
        const pos = audio.currentTime || 0;
        stateRef.current.currentTime = pos;
        const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
        if (pos > 0 && now - lastHtmlTimeUpdateRef.current < 250) {
          return;
        }
        lastHtmlTimeUpdateRef.current = now;
        setCurrentTime(pos);
        updateHtmlBuffered();
        const dur =
          Number.isFinite(audio.duration) && audio.duration > 0
            ? audio.duration
            : stateRef.current.duration;
        if (dur > 0) {
          syncMediaSessionPosition(pos, dur, stateRef.current.playbackRate);
          if (stateRef.current.currentTrack) {
            recordWatchProgress(stateRef.current.currentTrack.id, pos, dur);
          }
        }
      }
    };
    const onLoadedMetadata = () => {
      if (isPrimingAudioRef.current) return;
      if (stateRef.current.activeEngine === 'html5') {
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
          stateRef.current.duration = audio.duration;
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
        const activeReqId = playbackRequestIdRef.current;
        // If same-origin /api/music/stream proxy failed, retry once with direct external URL
        if (
          !directFallbackTriedRef.current &&
          rawHtmlAudioUrlRef.current &&
          audio.src.includes('/api/music/stream')
        ) {
          directFallbackTriedRef.current = true;
          const fallbackUrl = rawHtmlAudioUrlRef.current;
          audio.src = fallbackUrl;
          audio.load();
          audio.play().catch(() => {});
          return;
        }
        const ct = stateRef.current.currentTrack;
        // If this track has a YouTube video ID, seamlessly fall back to YouTube IFrame instead of erroring!
        if (ct?.youtubeId) {
          backgroundAudioCacheRef.current.set(ct.id, 'none');
          startYouTubeVideo(ct.youtubeId, stateRef.current.currentTime || 0, true, activeReqId);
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
    audio.addEventListener('progress', updateHtmlBuffered);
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
      audio.removeEventListener('progress', updateHtmlBuffered);
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
    };
  }, [recordWatchProgress, startYouTubeVideo, stopKeepAliveSession, stopYouTubePoll, syncMediaSessionPosition]);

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
        enablejsapi: 1,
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
            // Strict Single Audio Lock: if HTML5 <audio> is active, immediately silence late-loading YouTube iframe
            if (stateRef.current.activeEngine !== 'youtube') {
              try {
                event.target.pauseVideo();
              } catch {
                // Ignore
              }
              return;
            }
            stopHtmlAudio();
            bgResumeAttemptsRef.current = 0;
            stateRef.current.isPlaying = true;
            setIsPlaying(true);
            setIsBuffering(false);
            setPlaybackError(null);
            const d = event.target.getDuration();
            const t = event.target.getCurrentTime();
            if (Number.isFinite(d) && d > 0) {
              stateRef.current.duration = d;
              setDuration(d);
              syncMediaSessionPosition(Number.isFinite(t) ? t : 0, d, stateRef.current.playbackRate, true);
            }
            startKeepAliveSession();
            if (document.visibilityState === 'visible') {
              startYouTubePoll();
            }
          } else if (event.data === YTState.PAUSED) {
            if (stateRef.current.activeEngine === 'youtube') {
              stopYouTubePoll();
              // If the screen was just locked and YouTube auto-paused involuntarily, hand off to native HTML5 audio or auto-resume!
              if (document.hidden && !userPausedRef.current) {
                const ct = stateRef.current.currentTrack;
                const activeReqId = playbackRequestIdRef.current;
                const cachedBg = ct ? backgroundAudioCacheRef.current.get(ct.id) : undefined;
                if (ct && cachedBg && cachedBg !== 'none') {
                  autoSwitchedToBgAudioRef.current = true;
                  const ytPos = event.target.getCurrentTime?.() || stateRef.current.currentTime || 0;
                  playHtmlAudioStream(cachedBg.audioUrl, {
                    seq: activeReqId,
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
              stateRef.current.isPlaying = false;
              setIsPlaying(false);
              setIsBuffering(false);
            }
          } else if (event.data === YTState.BUFFERING) {
            if (stateRef.current.activeEngine === 'youtube') {
              setIsBuffering(true);
            }
          } else if (event.data === YTState.ENDED) {
            if (stateRef.current.activeEngine === 'youtube') {
              stopYouTubePoll();
              handleTrackEndedRef.current();
            }
          }
        },
        onError: (event) => {
          if (stateRef.current.activeEngine !== 'youtube') return;
          const activeTrack = stateRef.current.currentTrack;
          const code = event.data;
          const fallbackSeq = playbackRequestIdRef.current;

          // If YouTube blocks embedding (101/150) or fails, automatically try full-length HTML5 audio fallback
          if (activeTrack && (activeTrack.title || activeTrack.artist)) {
            setIsBuffering(true);
            resolveBackgroundAudio(activeTrack.title, activeTrack.artist, activeTrack.duration, 4500)
              .then(async (data) => {
                if (fallbackSeq !== playbackRequestIdRef.current) return;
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
                if (fallbackSeq !== playbackRequestIdRef.current) return;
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
    stopYouTubePoll,
    syncMediaSessionPosition,
  ]);

  // Lock-screen / background tab visibility handler: keeps both HTML5 and YouTube playback alive while halting UI polling when hidden!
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
        // Stop YouTube UI polling timer while screen is locked / tab is hidden
        stopYouTubePoll();

        if (!playing || userPausedRef.current || !ct) return;

        // Keep Web AudioContext awake if EQ was attached
        if (equalizerEngine.isAttached()) {
          equalizerEngine.resume().catch(() => {});
        }

        if (eng === 'html5') {
          const audio = audioRef.current;
          if (audio && audio.paused && !audio.ended && audio.src) {
            audio.play().catch(() => {});
          }
          return;
        }

        if (eng === 'youtube') {
          const activeReqId = playbackRequestIdRef.current;
          // Priority 1 (Confirmed): Auto-switch to native HTML5 <audio> stream on screen lock so iOS/Android never stops sound!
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
              seq: activeReqId,
              startSeconds: ytPos,
              autoplay: true,
              durationHint: cachedBg.duration || ct.duration,
            }).catch(() => {});
            return;
          }

          // Priority 2: Pure YouTube-only video -> NEVER call pauseVideo(); keep OS Media Session alive & run staggered auto-resume checks
          startKeepAliveSession();
          clearBgResumeTimers();
          bgResumeAttemptsRef.current = 0;

          [100, 400, 1000].forEach((delay) => {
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

        if (equalizerEngine.isAttached() && playing) {
          equalizerEngine.resume().catch(() => {});
        }

        // If user had Video mode enabled before locking screen and we handed off to native HTML5 audio, seamlessly restore Video!
        if (
          autoSwitchedToBgAudioRef.current &&
          wantVideo &&
          ct?.youtubeId &&
          eng === 'html5'
        ) {
          autoSwitchedToBgAudioRef.current = false;
          const pos = audioRef.current?.currentTime || curTime || 0;
          startYouTubeVideo(ct.youtubeId, pos, playing, playbackRequestIdRef.current);
          return;
        }

        // Restart visible-only 500ms YouTube polling if YouTube is actively playing
        if (eng === 'youtube' && playing) {
          startYouTubePoll();
        }
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [
    clearBgResumeTimers,
    playHtmlAudioStream,
    startKeepAliveSession,
    startYouTubePoll,
    startYouTubeVideo,
    stopYouTubePoll,
  ]);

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
      // Mutual exclusivity: starting a Music track closes YouTube Video/PiP mode cleanly
      setVideoPlayerMode('none');
      setShowYouTubeVideoState(false);
      stateRef.current.showYouTubeVideo = false;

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

  // Open YouTube video in Full Video Player View (mutually exclusive with Music Mini-Player)
  const openVideoPlayer = useCallback(
    (track: UnifiedTrack, relatedList?: UnifiedTrack[]) => {
      if (!track.youtubeId) {
        playTrack(track, relatedList);
        return;
      }

      setIsNowPlayingOpen(false);
      setShowYouTubeVideoState(true);
      stateRef.current.showYouTubeVideo = true;
      setVideoPlayerMode('full');

      if (relatedList && relatedList.length > 0) {
        setRelatedVideos(relatedList.filter((item) => item.id !== track.id));
        const idx = relatedList.findIndex((t) => t.id === track.id);
        if (idx !== -1) {
          setQueue(relatedList);
          setCurrentIndex(idx);
          stateRef.current.queue = relatedList;
          stateRef.current.currentIndex = idx;
        } else {
          const nextQueue = [track, ...relatedList];
          setQueue(nextQueue);
          setCurrentIndex(0);
          stateRef.current.queue = nextQueue;
          stateRef.current.currentIndex = 0;
        }
      } else {
        const existingIdx = stateRef.current.queue.findIndex((t) => t.id === track.id);
        if (existingIdx !== -1) {
          setCurrentIndex(existingIdx);
          stateRef.current.currentIndex = existingIdx;
        } else {
          const nextQueue = [...stateRef.current.queue, track];
          const newIdx = nextQueue.length - 1;
          setQueue(nextQueue);
          setCurrentIndex(newIdx);
          stateRef.current.queue = nextQueue;
          stateRef.current.currentIndex = newIdx;
        }
      }

      // If this exact YouTube video is already playing via YouTube engine, just expand smoothly with 0ms reload
      if (
        stateRef.current.currentTrack?.id === track.id &&
        stateRef.current.activeEngine === 'youtube'
      ) {
        return;
      }

      // If it's currently playing via HTML5 audio, hand off timestamp seamlessly into YouTube IFrame!
      if (
        stateRef.current.currentTrack?.id === track.id &&
        stateRef.current.activeEngine === 'html5'
      ) {
        const reqId = ++playbackRequestIdRef.current;
        const pos = audioRef.current?.currentTime || stateRef.current.currentTime || 0;
        stopHtmlAudio();
        startYouTubeVideo(track.youtubeId, pos, true, reqId);
        return;
      }

      loadAndPlayTrack(track);
    },
    [loadAndPlayTrack, playTrack, startYouTubeVideo, stopHtmlAudio]
  );

  const minimizeVideoToPiP = useCallback(() => {
    setVideoPlayerMode('pip');
  }, []);

  const restoreVideoFromPiP = useCallback(() => {
    setIsNowPlayingOpen(false);
    setShowYouTubeVideoState(true);
    stateRef.current.showYouTubeVideo = true;
    setVideoPlayerMode('full');
  }, []);

  const closeVideoPlayer = useCallback(() => {
    ++playbackRequestIdRef.current;
    userPausedRef.current = true;
    stopAllPlayers();
    stopKeepAliveSession();
    setIsPlaying(false);
    setShowYouTubeVideoState(false);
    stateRef.current.showYouTubeVideo = false;
    setVideoPlayerMode('none');
  }, [stopAllPlayers, stopKeepAliveSession]);

  const playQueue = useCallback(
    (tracks: UnifiedTrack[], startIndex = 0, shuffleStart = false) => {
      if (tracks.length === 0) return;
      setVideoPlayerMode('none');
      setShowYouTubeVideoState(false);
      stateRef.current.showYouTubeVideo = false;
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
    equalizerEngine.resume().catch(() => {});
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
    ++playbackRequestIdRef.current;
    userPausedRef.current = true;
    autoSwitchedToBgAudioRef.current = false;
    stopAllPlayers();
    stopKeepAliveSession();
    setIsPlaying(false);
    setIsBuffering(false);
    setIsNowPlayingOpen(false);
    setVideoPlayerMode('none');
    setShowYouTubeVideoState(false);
    stateRef.current.showYouTubeVideo = false;
    setCurrentIndex(-1);
    setCurrentTime(0);
    setDuration(0);
    setBuffered(0);
    setPlaybackError(null);
  }, [stopAllPlayers, stopKeepAliveSession]);

  // Equalizer actions
  const updateEqSettings = useCallback((patch: Partial<EqualizerSettings>) => {
    equalizerEngine.resume().catch(() => {});
    setEqSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const setEqBandGain = useCallback((bandIndex: number, gainDb: number) => {
    equalizerEngine.resume().catch(() => {});
    const clamped = Math.max(-12, Math.min(12, Math.round(gainDb * 2) / 2));
    setEqSettings((prev) => {
      const nextBands: [number, number, number, number, number] = [...prev.bands] as [
        number,
        number,
        number,
        number,
        number,
      ];
      if (bandIndex >= 0 && bandIndex < 5) {
        nextBands[bandIndex] = clamped;
      }
      return { ...prev, enabled: true, preset: 'custom', bands: nextBands };
    });
  }, []);

  const applyEqPreset = useCallback(
    (presetId: Exclude<EqPresetId, 'custom'>) => {
      equalizerEngine.resume().catch(() => {});
      const found = EQ_PRESETS.find((p) => p.id === presetId);
      if (!found) return;
      setEqSettings({
        enabled: true,
        preset: found.id,
        bands: [...found.bands] as [number, number, number, number, number],
        reverb: found.reverb,
        bassBoost: found.bassBoost,
        preamp: found.preamp,
      });
      showToast(
        found.spatial
          ? `Ekvalayzer: ${found.label} (Konsert zali akustikasi yoqildi)`
          : `Ekvalayzer: ${found.label}`,
        'info'
      );
    },
    [showToast]
  );

  const resetEq = useCallback(() => {
    setEqSettings({ ...DEFAULT_EQ_SETTINGS, enabled: eqSettingsRef.current.enabled });
    showToast('Ekvalayzer standart holatga qaytarildi', 'info');
  }, [showToast]);

  // Sleep Timer logic & countdown
  const setSleepTimer = useCallback(
    (mode: SleepTimerMode) => {
      setSleepTimerMode(mode);
      if (mode === 'off') {
        setSleepTimerRemainingSec(0);
        showToast('Uyqu taymeri o‘chirildi', 'info');
        return;
      }
      if (mode === 'end_of_track') {
        setSleepTimerRemainingSec(0);
        showToast('Joriy trek tugagach ijro to‘xtaydi', 'success');
        return;
      }
      const mins = Number(mode);
      setSleepTimerRemainingSec(mins * 60);
      showToast(`Uyqu taymeri: ${mins} daqiqa`, 'success');
    },
    [showToast]
  );

  useEffect(() => {
    if (sleepTimerMode === 'off' || sleepTimerMode === 'end_of_track') return;
    const timer = window.setInterval(() => {
      setSleepTimerRemainingSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          pauseActiveEngine();
          setSleepTimerMode('off');
          showToast('Uyqu taymeri tugadi — ijro to‘xtatildi', 'info');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [pauseActiveEngine, showToast, sleepTimerMode]);

  // Watch Later helpers
  const isInWatchLater = useCallback(
    (trackId: string) => watchLater.some((t) => t.id === trackId),
    [watchLater]
  );

  const toggleWatchLater = useCallback(
    (track: UnifiedTrack) => {
      const exists = watchLater.some((t) => t.id === track.id);
      if (exists) {
        setWatchLater((prev) => prev.filter((t) => t.id !== track.id));
        showToast('Keyinroq ko‘rish ro‘yxatidan olib tashlandi', 'info');
      } else {
        setWatchLater((prev) => [{ ...track, addedAt: Date.now() }, ...prev]);
        showToast('Keyinroq ko‘rish ro‘yxatiga saqlandi', 'success');
        pushNotification('Keyinroq ko‘rishga saqlandi', `${track.title} — ${track.artist}`, track);
      }
    },
    [pushNotification, showToast, watchLater]
  );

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
      lastHtmlTimeUpdateRef.current = 0;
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
  const syncMediaSession = useCallback(
    (track: UnifiedTrack | null, playing: boolean) => {
      if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
        return;
      }
      if (!track) {
        try {
          navigator.mediaSession.playbackState = 'none';
        } catch {
          // Ignore
        }
        return;
      }
      try {
        const fallbackArt =
          typeof window !== 'undefined'
            ? `${window.location.origin}/pwa-512x512.png`
            : '/pwa-512x512.png';
        const artSrc = track.artwork || fallbackArt;
        const artType = artSrc.endsWith('.png')
          ? 'image/png'
          : artSrc.endsWith('.webp')
          ? 'image/webp'
          : 'image/jpeg';

        navigator.mediaSession.metadata = new MediaMetadata({
          title: track.title,
          artist: track.artist,
          album: track.album || 'Sado',
          artwork: [
            { src: artSrc, sizes: '96x96', type: artType },
            { src: artSrc, sizes: '192x192', type: artType },
            { src: artSrc, sizes: '256x256', type: artType },
            { src: artSrc, sizes: '512x512', type: artType },
          ],
        });
        navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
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
    },
    [nextTrack, pauseActiveEngine, prevTrack, resumeActiveEngine, seek]
  );

  syncMediaSessionRef.current = syncMediaSession;

  useEffect(() => {
    syncMediaSession(currentTrack, isPlaying);
  }, [currentTrack, isPlaying, syncMediaSession]);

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
        const msg =
          saved.length === 1
            ? `"${saved[0].title}" kutubxonaga saqlandi`
            : `${saved.length} ta audio fayl qurilmadan saqlandi`;
        showToast(msg, 'success');
        pushNotification('Mahalliy audio qo‘shildi', msg, saved[0]);
        return saved;
      } catch {
        showToast('Audio fayllarni saqlashda xatolik yuz berdi', 'error');
        return [];
      }
    },
    [pushNotification, showToast]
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

  const stateValue = useMemo<PlayerStateContextValue>(
    () => ({
      queue,
      currentIndex,
      currentTrack,
      activeEngine,
      activeSource: activeEngine,
      isPlaying,
      isBuffering,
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
      isWakeLockSupported,
      isWakeLockActive,
      videoPlayerMode,
      pipCorner,
      setPipCorner,
      relatedVideos,
      openVideoPlayer,
      minimizeVideoToPiP,
      restoreVideoFromPiP,
      closeVideoPlayer,
      isEqOpen,
      setIsEqOpen,
      eqSettings,
      updateEqSettings,
      setEqBandGain,
      applyEqPreset,
      resetEq,
      sleepTimerMode,
      sleepTimerRemainingSec,
      setSleepTimer,
      watchProgress,
      watchLater,
      isInWatchLater,
      toggleWatchLater,
      notifications,
      unreadNotificationCount,
      markNotificationsRead,
      clearNotifications,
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
      isWakeLockSupported,
      isWakeLockActive,
      videoPlayerMode,
      pipCorner,
      setPipCorner,
      relatedVideos,
      openVideoPlayer,
      minimizeVideoToPiP,
      restoreVideoFromPiP,
      closeVideoPlayer,
      isEqOpen,
      eqSettings,
      updateEqSettings,
      setEqBandGain,
      applyEqPreset,
      resetEq,
      sleepTimerMode,
      sleepTimerRemainingSec,
      setSleepTimer,
      watchProgress,
      watchLater,
      isInWatchLater,
      toggleWatchLater,
      notifications,
      unreadNotificationCount,
      markNotificationsRead,
      clearNotifications,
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

  const timeValue = useMemo<PlayerTimeContextValue>(
    () => ({
      currentTime,
      duration,
      buffered,
    }),
    [currentTime, duration, buffered]
  );

  return (
    <PlayerStateContext.Provider value={stateValue}>
      <PlayerTimeContext.Provider value={timeValue}>
        {/* DOM-attached audio elements ensure uninterrupted iOS Safari & Android Chrome lock-screen playback */}
        <audio
          ref={audioRef}
          preload="metadata"
          playsInline
          className="hidden"
          aria-hidden="true"
        />
        <audio
          ref={keepAliveAudioRef}
          loop
          preload="metadata"
          playsInline
          className="hidden"
          aria-hidden="true"
        />
        {children}
      </PlayerTimeContext.Provider>
    </PlayerStateContext.Provider>
  );
};

export function usePlayerState(): PlayerStateContextValue {
  const ctx = useContext(PlayerStateContext);
  if (!ctx) {
    throw new Error('usePlayerState must be used inside UnifiedPlayerProvider');
  }
  return ctx;
}

export function usePlayerTime(): PlayerTimeContextValue {
  const ctx = useContext(PlayerTimeContext);
  if (!ctx) {
    throw new Error('usePlayerTime must be used inside UnifiedPlayerProvider');
  }
  return ctx;
}

export function useUnifiedPlayer(): PlayerStateContextValue {
  return usePlayerState();
}

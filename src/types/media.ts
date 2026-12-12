export type TrackSource = 'local' | 'online' | 'youtube';
export type MediaSource = TrackSource;

export type TrackCatalog = 'local' | 'uzbek' | 'audius' | 'spotify' | 'deezer' | 'youtube';

export interface UnifiedTrack {
  id: string;
  source: TrackSource;
  catalog?: TrackCatalog;
  title: string;
  artist: string;
  album?: string;
  duration: number; // in seconds
  artwork?: string;
  audioUrl?: string; // stream URL for online tracks or object URL for local
  localFileId?: string; // IndexedDB key for local files
  youtubeId?: string; // 11-character YouTube video ID
  genre?: string;
  viewsText?: string;
  fileSize?: number;
  fileType?: string;
  isFullLength?: boolean; // true for full-length tracks
  isDownloadable?: boolean;
  addedAt: number;
}

export interface Playlist {
  id: string;
  name: string;
  description?: string;
  coverArt?: string;
  tracks: UnifiedTrack[];
  createdAt: number;
  updatedAt: number;
}

export type RepeatMode = 'off' | 'all' | 'one';

export type NavTab =
  | 'youtube'
  | 'library'
  | 'playlists'
  | 'settings'
  | 'playlist';

export type LibrarySubTab = 'playlists' | 'songs' | 'recent' | 'albums';

export type YouTubeCategory =
  | 'all'
  | 'uzbek'
  | 'music'
  | 'hits'
  | 'live'
  | 'gaming'
  | 'podcasts'
  | 'rap'
  | 'lofi'
  | 'electronic'
  | 'acoustic'
  | 'retro';

export type EqPresetId =
  | 'flat'
  | 'bass_boost'
  | 'hall'
  | 'pop'
  | 'rock'
  | 'jazz'
  | 'hip_hop'
  | 'electronic_club'
  | 'vocal'
  | 'classical'
  | 'custom';

export interface EqualizerSettings {
  enabled: boolean;
  preset: EqPresetId;
  bands: [number, number, number, number, number]; // 60Hz, 230Hz, 910Hz, 3.6kHz, 14kHz (-12 to +12 dB)
  reverb: number; // 0 to 1 spatial hall reverb/echo wet mix
  bassBoost: number; // 0 to 12 dB
  preamp: number; // 0.5 to 1.5 gain multiplier
}

export type SleepTimerMode = 'off' | '5' | '15' | '30' | '60' | 'end_of_track';

export type VideoPlayerMode = 'none' | 'full' | 'pip';

export type PipCorner = 'bottom-right' | 'bottom-left';

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  time: number;
  read: boolean;
  track?: UnifiedTrack;
}

export interface LocalAudioRecord {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  fileName: string;
  mimeType: string;
  size: number;
  artwork?: string;
  blob: Blob;
  addedAt: number;
}

export interface AppSettings {
  youtubeApiKey: string;
  defaultPlaybackRate: number;
  preferVideoMode: boolean;
  keepScreenAwake: boolean;
}

export interface ToastMessage {
  id: string;
  text: string;
  type: 'info' | 'success' | 'error';
}

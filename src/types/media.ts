export type MediaSource = 'local' | 'online' | 'youtube';

export type CatalogOrigin = 'local' | 'youtube' | 'audius' | 'spotify' | 'deezer' | 'itunes' | 'uzbek';

export interface UnifiedTrack {
  id: string;
  source: MediaSource;
  catalog?: CatalogOrigin;
  title: string;
  artist: string;
  album?: string;
  duration: number; // in seconds
  artwork?: string;
  audioUrl?: string;
  localFileId?: string;
  youtubeId?: string;
  fileSize?: number;
  fileType?: string;
  addedAt: number;
  genre?: string;
  viewsText?: string;
  publishedText?: string;
  isFullLength?: boolean;
  isDownloadable?: boolean;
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

export type NavTab = 'home' | 'search' | 'youtube' | 'library' | 'playlist';

export type LibrarySubTab = 'playlists' | 'liked' | 'local' | 'history';

export interface AppSettings {
  youtubeApiKey: string;
  defaultPlaybackRate: number;
  preferVideoMode: boolean;
}

export interface ToastMessage {
  id: string;
  text: string;
  type?: 'success' | 'info' | 'error';
}

export type YouTubeCategory =
  | 'uzbek'
  | 'hits'
  | 'rap'
  | 'lofi'
  | 'electronic'
  | 'acoustic'
  | 'retro';

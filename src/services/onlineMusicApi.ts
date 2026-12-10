import { UnifiedTrack } from '../types/media';
import { getLocalAudioBlob } from './localDb';
import { getYouTubeAccessToken } from './youtubeAuth';
import { MAIN_YOUTUBE_TRACKS } from './youtubeApi';
import { sanitizeFilename } from '../utils/format';

export interface UnifiedHomeCharts {
  uzbekFullHits: UnifiedTrack[];
  audiusFullTracks: UnifiedTrack[];
  spotifyStyleCharts: UnifiedTrack[];
  uzbekClassics: UnifiedTrack[];
}

export interface UnifiedMultiSearchResult {
  youtube: UnifiedTrack[];
  audius: UnifiedTrack[];
  spotifyCatalog: UnifiedTrack[];
}

// Direct browser-side CORS fallbacks (guarantees music works even if /api/* is unavailable)
let browserAudiusHost: string | null = null;

async function getBrowserAudiusHost(): Promise<string> {
  if (browserAudiusHost) return browserAudiusHost;
  try {
    const res = await fetch('https://api.audius.co');
    if (res.ok) {
      const json = (await res.json()) as { data?: string[] };
      const host = (json.data || []).find((h) => typeof h === 'string' && h.startsWith('https://'));
      if (host) {
        browserAudiusHost = host;
        return host;
      }
    }
  } catch {
    // fallback below
  }
  return 'https://discoveryprovider.audius.co';
}

async function fetchAudiusDirect(path: string, limit = 16): Promise<UnifiedTrack[]> {
  try {
    const host = await getBrowserAudiusHost();
    const sep = path.includes('?') ? '&' : '?';
    const res = await fetch(`${host}${path}${sep}app_name=SadoMusic&limit=${limit}`);
    if (!res.ok) return [];
    const json = (await res.json()) as {
      data?: {
        id: string;
        title?: string;
        duration?: number;
        genre?: string;
        user?: { name?: string };
        artwork?: { '480x480'?: string; '150x150'?: string };
      }[];
    };
    return (json.data || [])
      .filter((i) => Boolean(i.id && i.title))
      .map((item) => ({
        id: `audius-${item.id}`,
        source: 'online' as const,
        catalog: 'audius' as const,
        title: item.title || 'Nomsiz trek',
        artist: item.user?.name || 'Audius ijrochi',
        album: item.genre || 'Audius Full',
        duration: Number(item.duration || 0),
        artwork: item.artwork?.['480x480'] || item.artwork?.['150x150'],
        audioUrl: `${host}/v1/tracks/${encodeURIComponent(item.id)}/stream?app_name=SadoMusic`,
        genre: item.genre,
        isFullLength: true,
        isDownloadable: true,
        addedAt: Date.now(),
      }));
  } catch {
    return [];
  }
}

async function searchITunesDirect(query: string, limit = 16): Promise<UnifiedTrack[]> {
  try {
    const res = await fetch(
      `https://itunes.apple.com/search?term=${encodeURIComponent(
        query
      )}&media=music&entity=song&limit=${limit}`
    );
    if (!res.ok) return [];
    const json = (await res.json()) as {
      results?: {
        trackId: number;
        trackName?: string;
        artistName?: string;
        collectionName?: string;
        previewUrl?: string;
        artworkUrl100?: string;
        trackTimeMillis?: number;
        primaryGenreName?: string;
      }[];
    };
    return (json.results || [])
      .filter((item) => Boolean(item.trackName && item.artistName))
      .map((item) => ({
        id: `spotify-it-${item.trackId}`,
        source: 'online' as const,
        catalog: 'spotify' as const,
        title: item.trackName || 'Nomsiz trek',
        artist: item.artistName || 'Ijrochi',
        album: item.collectionName || 'Singl',
        duration: item.trackTimeMillis ? Math.round(item.trackTimeMillis / 1000) : 200,
        artwork: item.artworkUrl100
          ? item.artworkUrl100.replace('100x100bb', '600x600bb')
          : undefined,
        audioUrl: item.previewUrl,
        genre: item.primaryGenreName,
        isFullLength: false,
        isDownloadable: Boolean(item.previewUrl),
        addedAt: Date.now(),
      }));
  } catch {
    return [];
  }
}

export async function fetchUnifiedHomeCharts(): Promise<UnifiedHomeCharts> {
  try {
    const res = await fetch('/api/catalog/charts');
    if (res.ok) {
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = (await res.json()) as UnifiedHomeCharts;
        if (
          data.uzbekFullHits?.length > 0 ||
          data.audiusFullTracks?.length > 0 ||
          data.spotifyStyleCharts?.length > 0
        ) {
          return data;
        }
      }
    }
  } catch {
    // Fall back to direct CORS catalog sources below
  }

  const [audius, globalITunes] = await Promise.all([
    fetchAudiusDirect('/v1/tracks/trending', 16),
    searchITunesDirect('The Weeknd Billie Eilish Bruno Mars', 16),
  ]);

  const uzbekMain = MAIN_YOUTUBE_TRACKS.filter(
    (t) => t.category === 'uzbek' || t.category === 'rap'
  );
  const globalMain = MAIN_YOUTUBE_TRACKS.filter(
    (t) => t.category === 'hits' || t.category === 'electronic'
  );
  const classicMain = MAIN_YOUTUBE_TRACKS.filter(
    (t) => t.category === 'retro' || t.category === 'acoustic'
  );

  return {
    uzbekFullHits: uzbekMain,
    audiusFullTracks: audius,
    spotifyStyleCharts: [...globalMain, ...globalITunes].slice(0, 20),
    uzbekClassics: classicMain,
  };
}

export async function searchAllMusicDatabases(query: string): Promise<UnifiedMultiSearchResult> {
  const trimmed = query.trim();
  if (!trimmed) {
    return { youtube: [], audius: [], spotifyCatalog: [] };
  }

  try {
    const token = getYouTubeAccessToken();
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(`/api/catalog/search?q=${encodeURIComponent(trimmed)}`, { headers });
    if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
      return (await res.json()) as UnifiedMultiSearchResult;
    }
  } catch {
    // Fall back to direct browser search below
  }

  const [ytRes, audius, spotifyCatalog] = await Promise.all([
    import('./youtubeApi').then((m) => m.searchYouTubeTracks(trimmed)).catch(() => ({ tracks: [] })),
    fetchAudiusDirect(`/v1/tracks/search?query=${encodeURIComponent(trimmed)}`, 15),
    searchITunesDirect(trimmed, 18),
  ]);

  return { youtube: ytRes.tracks, audius, spotifyCatalog };
}

export async function fetchAudiusTrending(genre = ''): Promise<UnifiedTrack[]> {
  try {
    const qs = genre ? `?genre=${encodeURIComponent(genre)}&limit=24` : '?limit=24';
    const res = await fetch(`/api/audius/trending${qs}`);
    if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
      const data = (await res.json()) as { tracks?: UnifiedTrack[] };
      if (data.tracks && data.tracks.length > 0) return data.tracks;
    }
  } catch {
    // Direct fallback below
  }
  const path = genre
    ? `/v1/tracks/trending?genre=${encodeURIComponent(genre)}`
    : '/v1/tracks/trending';
  return fetchAudiusDirect(path, 24);
}

export async function resolveFullLengthVersion(
  title: string,
  artist: string
): Promise<{ youtubeId: string; duration: number } | null> {
  try {
    const res = await fetch(
      `/api/catalog/resolve-full?title=${encodeURIComponent(title)}&artist=${encodeURIComponent(
        artist
      )}`
    );
    if (!res.ok || !(res.headers.get('content-type') || '').includes('application/json')) {
      return null;
    }
    const data = (await res.json()) as { youtubeId?: string; duration?: number };
    if (!data.youtubeId) return null;
    return { youtubeId: data.youtubeId, duration: data.duration || 0 };
  } catch {
    return null;
  }
}

export async function resolveBackgroundAudio(
  title: string,
  artist: string,
  expectedDuration?: number,
  timeoutMs = 3200
): Promise<{ audioUrl: string; duration: number } | null> {
  if (!title && !artist) return null;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const params = new URLSearchParams({ title, artist });
    if (expectedDuration && expectedDuration > 0) {
      params.set('duration', String(Math.round(expectedDuration)));
    }
    const res = await fetch(`/api/music/resolve-audio?${params.toString()}`, {
      signal: controller.signal,
    });
    if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
      const data = (await res.json()) as { audioUrl?: string; duration?: number };
      if (data.audioUrl) {
        return { audioUrl: data.audioUrl, duration: data.duration || 0 };
      }
    }
    return null;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

export interface DownloadedAudioResult {
  blob: Blob;
  ext: string;
  filename: string;
  isFromLocal: boolean;
}

export async function downloadTrackFile(track: UnifiedTrack): Promise<DownloadedAudioResult> {
  const baseName = sanitizeFilename(`${track.artist} - ${track.title}`);

  // 1. Local file download from IndexedDB Blob
  if (track.source === 'local' && track.localFileId) {
    const blob = await getLocalAudioBlob(track.localFileId);
    if (!blob) throw new Error('Mahalliy fayl topilmadi');
    const ext = blob.type.includes('wav')
      ? 'wav'
      : blob.type.includes('ogg')
      ? 'ogg'
      : blob.type.includes('mp4') || blob.type.includes('m4a')
      ? 'm4a'
      : 'mp3';
    const filename = `${baseName}.${ext}`;
    triggerBlobDownload(blob, filename);
    return { blob, ext, filename, isFromLocal: true };
  }

  // 2. Full-length MP3 download via serverless / Express backend
  const params = new URLSearchParams({
    title: track.title,
    artist: track.artist,
    filename: baseName,
    format: 'mp3',
  });
  if (track.audioUrl && track.isFullLength !== false) {
    params.set('url', track.audioUrl);
  }

  try {
    const res = await fetch(`/api/music/download-full?${params.toString()}`);
    if (res.ok && !(res.headers.get('content-type') || '').includes('text/html')) {
      const blob = await res.blob();
      const headerExt = res.headers.get('X-Sado-Audio-Ext');
      const ext =
        headerExt === 'm4a' ||
        (!headerExt && (blob.type.includes('mp4') || blob.type.includes('m4a')))
          ? 'm4a'
          : 'mp3';
      const filename = `${baseName}.${ext}`;
      triggerBlobDownload(blob, filename);
      return { blob, ext, filename, isFromLocal: false };
    }

    if (!res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
      const errJson = (await res.json()) as { error?: string };
      if (errJson.error && !track.audioUrl) {
        throw new Error(errJson.error);
      }
    }
  } catch (err) {
    if (!track.audioUrl) {
      throw err instanceof Error ? err : new Error("To'liq MP3 faylni yuklab bo'lmadi");
    }
  }

  // 3. Direct browser fallback for CORS-enabled full audio streams (e.g. Audius)
  if (track.audioUrl) {
    const directRes = await fetch(track.audioUrl);
    if (directRes.ok) {
      const blob = await directRes.blob();
      const ext = blob.type.includes('mp4') || blob.type.includes('m4a') ? 'm4a' : 'mp3';
      const filename = `${baseName}.${ext}`;
      triggerBlobDownload(blob, filename);
      return { blob, ext, filename, isFromLocal: false };
    }
  }

  throw new Error("To'liq MP3 faylni yuklab bo'lmadi");
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
}

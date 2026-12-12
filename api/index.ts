import { spawn } from 'child_process';
import express, { type Request, type Response } from 'express';

// Cached Audius discovery host for full-length MP3 streaming & downloads
let cachedAudiusHost: { host: string; expiresAt: number } | null = null;
const allowedAudiusHosts = new Set<string>([
  'discoveryprovider.audius.co',
  'discoveryprovider2.audius.co',
  'discoveryprovider3.audius.co',
  'audius-discovery-1.cultur3stake.com',
  'audius-discovery-2.cultur3stake.com',
]);

// Simple in-memory TTL cache to keep API responses snappy and avoid rate limits
const responseCache = new Map<string, { data: unknown; expiresAt: number }>();

function getCached<T>(key: string): T | null {
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    responseCache.delete(key);
    return null;
  }
  return entry.data as T;
}

function setCached(key: string, data: unknown, ttlMs = 180_000): void {
  if (responseCache.size > 200) {
    const firstKey = responseCache.keys().next().value;
    if (firstKey) responseCache.delete(firstKey);
  }
  responseCache.set(key, { data, expiresAt: Date.now() + ttlMs });
}

async function getAudiusHost(): Promise<string> {
  if (cachedAudiusHost && Date.now() < cachedAudiusHost.expiresAt) {
    return cachedAudiusHost.host;
  }
  try {
    const res = await fetch('https://api.audius.co', {
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) {
      const json = (await res.json()) as { data?: string[] };
      const hosts = (json.data || []).filter(
        (h) => typeof h === 'string' && h.startsWith('https://')
      );
      for (const h of hosts) {
        try {
          allowedAudiusHosts.add(new URL(h).hostname);
        } catch {
          // ignore malformed host
        }
      }
      if (hosts.length > 0) {
        const chosen = hosts[Math.floor(Math.random() * Math.min(hosts.length, 6))];
        cachedAudiusHost = { host: chosen, expiresAt: Date.now() + 10 * 60_000 };
        return chosen;
      }
    }
  } catch {
    // fallback below
  }
  return 'https://discoveryprovider.audius.co';
}

function parseDurationText(text?: string): number {
  if (!text) return 0;
  const parts = text
    .trim()
    .split(':')
    .map((n) => Number(n));
  if (parts.some((n) => !Number.isFinite(n))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}

function parseIsoDuration(iso?: string): number {
  if (!iso) return 0;
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  const h = Number(match[1] || 0);
  const m = Number(match[2] || 0);
  const s = Number(match[3] || 0);
  return h * 3600 + m * 60 + s;
}

interface ServerTrack {
  id: string;
  source: 'online' | 'youtube';
  catalog?: 'youtube' | 'audius' | 'spotify' | 'deezer' | 'itunes' | 'uzbek';
  title: string;
  artist: string;
  album?: string;
  duration: number;
  artwork?: string;
  audioUrl?: string;
  youtubeId?: string;
  genre?: string;
  viewsText?: string;
  publishedText?: string;
  isFullLength: boolean;
  isDownloadable?: boolean;
  addedAt: number;
}

function extractYouTubeVideoRenderers(node: unknown, out: ServerTrack[], limit: number): void {
  if (!node || typeof node !== 'object' || out.length >= limit) return;

  if (Array.isArray(node)) {
    for (const item of node) {
      if (out.length >= limit) break;
      extractYouTubeVideoRenderers(item, out, limit);
    }
    return;
  }

  const record = node as Record<string, unknown>;
  if (record.videoRenderer && typeof record.videoRenderer === 'object') {
    const v = record.videoRenderer as Record<string, unknown>;
    const videoId = typeof v.videoId === 'string' ? v.videoId : '';
    if (videoId && !out.some((t) => t.youtubeId === videoId)) {
      const titleObj = v.title as { runs?: { text?: string }[]; simpleText?: string } | undefined;
      const title =
        titleObj?.runs?.map((r) => r.text || '').join('') || titleObj?.simpleText || '';

      const ownerObj = (v.ownerText || v.longBylineText || v.shortBylineText) as
        | { runs?: { text?: string }[]; simpleText?: string }
        | undefined;
      const artist =
        ownerObj?.runs?.map((r) => r.text || '').join('') || ownerObj?.simpleText || 'YouTube';

      const lenObj = v.lengthText as { simpleText?: string; runs?: { text?: string }[] } | undefined;
      const lenStr = lenObj?.simpleText || lenObj?.runs?.map((r) => r.text || '').join('') || '';
      const duration = parseDurationText(lenStr);

      const viewObj = (v.shortViewCountText || v.viewCountText) as
        | { simpleText?: string; runs?: { text?: string }[] }
        | undefined;
      const viewsText =
        viewObj?.simpleText || viewObj?.runs?.map((r) => r.text || '').join('') || undefined;

      const pubObj = v.publishedTimeText as { simpleText?: string } | undefined;
      const publishedText = pubObj?.simpleText || undefined;

      const thumbs = (v.thumbnail as { thumbnails?: { url?: string }[] } | undefined)?.thumbnails;
      const artwork =
        thumbs?.[thumbs.length - 1]?.url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

      if (title) {
        out.push({
          id: `yt-${videoId}`,
          source: 'youtube',
          catalog: 'youtube',
          title,
          artist,
          album: 'YouTube',
          duration,
          artwork,
          youtubeId: videoId,
          viewsText,
          publishedText,
          isFullLength: true,
          isDownloadable: false,
          addedAt: Date.now(),
        });
      }
    }
    return;
  }

  for (const val of Object.values(record)) {
    if (out.length >= limit) break;
    if (val && typeof val === 'object') {
      extractYouTubeVideoRenderers(val, out, limit);
    }
  }
}

async function searchYouTubeViaPipedFallback(query: string, limit = 18): Promise<ServerTrack[]> {
  const pipedInstances = [
    'https://pipedapi.kavin.rocks',
    'https://pipedapi.adminforge.de',
    'https://api.piped.private.coffee',
  ];

  for (const base of pipedInstances) {
    try {
      const res = await fetch(
        `${base}/search?q=${encodeURIComponent(query)}&filter=videos`,
        { signal: AbortSignal.timeout(5500) }
      );
      if (!res.ok) continue;
      const json = (await res.json()) as {
        items?: {
          url?: string;
          title?: string;
          uploaderName?: string;
          thumbnail?: string;
          duration?: number;
          views?: number;
          uploadedDate?: string;
        }[];
      };
      const tracks: ServerTrack[] = [];
      for (const item of json.items || []) {
        const match = item.url?.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
        const vid = match?.[1];
        if (!vid || !item.title || tracks.some((t) => t.youtubeId === vid)) continue;
        const viewsNum = Number(item.views || 0);
        const viewsText =
          viewsNum >= 1_000_000
            ? `${(viewsNum / 1_000_000).toFixed(1)}M ko‘rish`
            : viewsNum >= 1_000
            ? `${Math.round(viewsNum / 1_000)}K ko‘rish`
            : undefined;
        tracks.push({
          id: `yt-${vid}`,
          source: 'youtube',
          catalog: 'youtube',
          title: item.title,
          artist: item.uploaderName || 'YouTube',
          album: 'YouTube',
          duration: Number(item.duration || 0) > 0 ? Number(item.duration) : 0,
          artwork: item.thumbnail || `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
          youtubeId: vid,
          viewsText,
          publishedText: item.uploadedDate || undefined,
          isFullLength: true,
          isDownloadable: false,
          addedAt: Date.now(),
        });
        if (tracks.length >= limit) break;
      }
      if (tracks.length > 0) return tracks;
    } catch {
      // Try next instance
    }
  }
  return [];
}

async function searchYouTubeViaInnertube(query: string, limit = 20): Promise<ServerTrack[]> {
  const cacheKey = `yt-live:${query.toLowerCase()}:${limit}`;
  const cached = getCached<ServerTrack[]>(cacheKey);
  if (cached) return cached;

  // Attempt 1: YouTube web search with consent cookies (bypasses EU/datacenter consent wall on Vercel)
  try {
    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&hl=en&gl=US`;
    const res = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9,uz;q=0.8',
        Cookie: 'CONSENT=YES+cb.20210328-17-p0.en+FX+667; SOCS=CAESEwgDEgk0ODE3Nzk3MjQaAmVuIAEaBgiA_LyaBg',
      },
      signal: AbortSignal.timeout(8500),
    });

    if (res.ok) {
      const html = await res.text();
      const markers = ['var ytInitialData = ', 'window["ytInitialData"] = '];
      for (const marker of markers) {
        const startIdx = html.indexOf(marker);
        if (startIdx === -1) continue;
        const jsonStart = startIdx + marker.length;
        const endIdx = html.indexOf(';</script>', jsonStart);
        if (endIdx === -1) continue;
        const parsed = JSON.parse(html.slice(jsonStart, endIdx));
        const tracks: ServerTrack[] = [];
        extractYouTubeVideoRenderers(parsed, tracks, limit);
        if (tracks.length > 0) {
          setCached(cacheKey, tracks, 300_000);
          return tracks;
        }
      }
    }
  } catch {
    // Fall through to Piped fallback
  }

  // Attempt 2: Piped API fallback (reliable even if Vercel/AWS IP is rate-limited by youtube.com)
  const pipedTracks = await searchYouTubeViaPipedFallback(query, limit);
  if (pipedTracks.length > 0) {
    setCached(cacheKey, pipedTracks, 300_000);
    return pipedTracks;
  }

  throw new Error('YouTube qidiruv natijalari olinmadi');
}

async function searchYouTubeViaOfficialApi(
  query: string,
  limit: number,
  authHeader?: string,
  apiKey?: string
): Promise<ServerTrack[]> {
  const url = new URL('https://www.googleapis.com/youtube/v3/search');
  url.searchParams.set('part', 'snippet');
  url.searchParams.set('type', 'video');
  url.searchParams.set('videoEmbeddable', 'true');
  url.searchParams.set('maxResults', String(Math.min(25, Math.max(1, limit))));
  url.searchParams.set('q', query);
  if (apiKey && !authHeader) {
    url.searchParams.set('key', apiKey);
  }

  const headers: Record<string, string> = {};
  if (authHeader) headers.Authorization = authHeader;

  const searchRes = await fetch(url.toString(), {
    headers,
    signal: AbortSignal.timeout(8000),
  });
  if (!searchRes.ok) {
    throw new Error(`YouTube Data API error ${searchRes.status}`);
  }

  const searchData = (await searchRes.json()) as {
    items?: {
      id?: { videoId?: string };
      snippet?: {
        title?: string;
        channelTitle?: string;
        publishedAt?: string;
        thumbnails?: { high?: { url?: string }; medium?: { url?: string } };
      };
    }[];
  };

  const items = (searchData.items || []).filter((i) => i.id?.videoId);
  const videoIds = items.map((i) => i.id!.videoId!).join(',');

  const durationMap = new Map<string, { duration: number; views?: string }>();
  if (videoIds) {
    const vUrl = new URL('https://www.googleapis.com/youtube/v3/videos');
    vUrl.searchParams.set('part', 'contentDetails,statistics');
    vUrl.searchParams.set('id', videoIds);
    if (apiKey && !authHeader) vUrl.searchParams.set('key', apiKey);
    try {
      const vRes = await fetch(vUrl.toString(), { headers, signal: AbortSignal.timeout(6000) });
      if (vRes.ok) {
        const vJson = (await vRes.json()) as {
          items?: {
            id: string;
            contentDetails?: { duration?: string };
            statistics?: { viewCount?: string };
          }[];
        };
        for (const vi of vJson.items || []) {
          const viewsNum = Number(vi.statistics?.viewCount || 0);
          const viewsFormatted =
            viewsNum >= 1_000_000
              ? `${(viewsNum / 1_000_000).toFixed(1)}M ko‘rish`
              : viewsNum >= 1_000
              ? `${Math.round(viewsNum / 1_000)}K ko‘rish`
              : viewsNum > 0
              ? `${viewsNum} ko‘rish`
              : undefined;
          durationMap.set(vi.id, {
            duration: parseIsoDuration(vi.contentDetails?.duration),
            views: viewsFormatted,
          });
        }
      }
    } catch {
      // Optional duration enrichment
    }
  }

  return items.map((item) => {
    const vid = item.id!.videoId!;
    const meta = durationMap.get(vid);
    return {
      id: `yt-${vid}`,
      source: 'youtube',
      catalog: 'youtube',
      title: item.snippet?.title || 'YouTube video',
      artist: item.snippet?.channelTitle || 'YouTube',
      album: 'YouTube',
      duration: meta?.duration || 0,
      artwork:
        item.snippet?.thumbnails?.high?.url ||
        item.snippet?.thumbnails?.medium?.url ||
        `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
      youtubeId: vid,
      viewsText: meta?.views,
      isFullLength: true,
      isDownloadable: false,
      addedAt: Date.now(),
    };
  });
}

async function fetchAudiusTracks(endpointPath: string, limit = 20): Promise<ServerTrack[]> {
  const cacheKey = `audius:${endpointPath}:${limit}`;
  const cached = getCached<ServerTrack[]>(cacheKey);
  if (cached) return cached;

  const host = await getAudiusHost();
  const sep = endpointPath.includes('?') ? '&' : '?';
  const url = `${host}${endpointPath}${sep}app_name=SadoMusic&limit=${limit}`;

  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`Audius status ${res.status}`);

  const json = (await res.json()) as {
    data?: {
      id: string;
      title?: string;
      duration?: number;
      genre?: string;
      play_count?: number;
      user?: { name?: string };
      artwork?: { '480x480'?: string; '1000x1000'?: string; '150x150'?: string };
    }[];
  };

  const tracks: ServerTrack[] = (json.data || [])
    .filter((item) => Boolean(item.id && item.title))
    .map((item) => ({
      id: `audius-${item.id}`,
      source: 'online',
      catalog: 'audius',
      title: item.title || 'Nomsiz trek',
      artist: item.user?.name || 'Audius ijrochi',
      album: item.genre || 'Audius Full',
      duration: Number(item.duration || 0),
      artwork:
        item.artwork?.['480x480'] ||
        item.artwork?.['1000x1000'] ||
        item.artwork?.['150x150'] ||
        undefined,
      audioUrl: `${host}/v1/tracks/${encodeURIComponent(item.id)}/stream?app_name=SadoMusic`,
      genre: item.genre,
      viewsText:
        item.play_count && item.play_count > 1000
          ? `${Math.round(item.play_count / 1000)}K tinglash`
          : undefined,
      isFullLength: true,
      isDownloadable: true,
      addedAt: Date.now(),
    }));

  setCached(cacheKey, tracks, 300_000);
  return tracks;
}

interface ITunesTrackItem {
  trackId: number;
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  previewUrl?: string;
  artworkUrl100?: string;
  trackTimeMillis?: number;
  primaryGenreName?: string;
}

async function searchITunesCatalog(query: string, limit = 20): Promise<ServerTrack[]> {
  const res = await fetch(
    `https://itunes.apple.com/search?term=${encodeURIComponent(
      query
    )}&media=music&entity=song&limit=${limit}`,
    { signal: AbortSignal.timeout(7000) }
  );
  if (!res.ok) throw new Error(`iTunes status ${res.status}`);
  const json = (await res.json()) as { results?: ITunesTrackItem[] };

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
}

interface JioSaavnSongItem {
  id?: string;
  name?: string;
  primaryArtists?: string;
  album?: { name?: string };
  duration?: string | number;
  language?: string;
  image?: { quality?: string; link?: string }[];
  downloadUrl?: { quality?: string; link?: string }[];
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

const CYRILLIC_TO_LATIN_MAP: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z',
  и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r',
  с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sh',
  ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya', ў: 'o', қ: 'q', ғ: 'g', ҳ: 'h',
};

function cyrillicToLatin(text: string): string {
  let out = '';
  for (const ch of text.toLowerCase()) {
    out += CYRILLIC_TO_LATIN_MAP[ch] ?? ch;
  }
  return out;
}

function cleanTrackSearchMeta(
  title: string,
  artist: string
): {
  cleanTitle: string;
  cleanArtist: string;
  query: string;
} {
  let rawTitle = decodeHtmlEntities(title || '')
    .replace(
      /\((?:official|music|lyric|audio|video|hd|4k|clip|full|live|premiere|premyera|new|yangi|remix|cover|concert|konsert)[^)]*\)/gi,
      ' '
    )
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\|.*$/g, ' ')
    .replace(
      /\b(?:official\s*music\s*video|official\s*video|official\s*audio|lyric\s*video|music\s*video|hd\s*video|4k|mp3|klip|premyera|yangi\s*klip|202\d)\b/gi,
      ' '
    )
    .replace(/\s+/g, ' ')
    .trim();

  let rawArtist = decodeHtmlEntities(artist || '')
    .replace(
      /\b(?:official|vevo|music|records|channel|topic|tv|media|studio|rizanova|nevomusic|navo|uz|hd)\b/gi,
      ' '
    )
    .replace(/\s+/g, ' ')
    .trim();

  const dashSplit = rawTitle.split(/\s+[-–—]\s+/);
  if (dashSplit.length >= 2) {
    const possibleArtist = dashSplit[0].trim();
    const possibleSong = dashSplit.slice(1).join(' ').trim();
    if (possibleArtist.length >= 2 && possibleSong.length >= 2) {
      rawArtist = possibleArtist;
      rawTitle = possibleSong;
    }
  }

  // Convert Cyrillic Uzbek/Russian titles to Latin for broader catalog matching
  const hasCyrillic = /[\u0400-\u04FF]/.test(`${rawTitle} ${rawArtist}`);
  const latinTitle = hasCyrillic ? cyrillicToLatin(rawTitle) : rawTitle;
  const latinArtist = hasCyrillic ? cyrillicToLatin(rawArtist) : rawArtist;

  const query =
    latinArtist && !latinTitle.toLowerCase().includes(latinArtist.toLowerCase())
      ? `${latinArtist} ${latinTitle}`.trim()
      : latinTitle || latinArtist;

  return { cleanTitle: latinTitle, cleanArtist: latinArtist, query };
}

function tokenizeNormalized(text: string): string[] {
  return cyrillicToLatin(decodeHtmlEntities(text || ''))
    .replace(/['’`ʼʻ]/g, '')
    .replace(/kh/g, 'x')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

function tokenMatchesSet(tok: string, pool: string[]): boolean {
  if (pool.includes(tok)) return true;
  if (tok.length >= 4) {
    const stem = tok.slice(0, Math.min(tok.length, 5));
    return pool.some((p) => p.startsWith(stem) || (p.length >= 4 && tok.startsWith(p.slice(0, 5))));
  }
  return false;
}

function computeTrackSimilarity(
  targetTitle: string,
  targetArtist: string,
  candTitle: string,
  candArtist: string,
  expectedDuration?: number,
  candDuration?: number
): number {
  const tTitleTokens = tokenizeNormalized(targetTitle);
  const tArtistTokens = tokenizeNormalized(targetArtist);
  const cTitleTokens = tokenizeNormalized(candTitle);
  const cAllTokens = [...cTitleTokens, ...tokenizeNormalized(candArtist)];

  if (tTitleTokens.length === 0) return 0;

  let titleHits = 0;
  for (const tok of tTitleTokens) {
    if (tokenMatchesSet(tok, cTitleTokens)) {
      titleHits += 1;
    } else if (tokenMatchesSet(tok, cAllTokens)) {
      titleHits += 0.7;
    }
  }
  const titleRatio = Math.min(1, titleHits / tTitleTokens.length);

  let artistRatio = 0.5;
  if (tArtistTokens.length > 0) {
    let artistHits = 0;
    for (const tok of tArtistTokens) {
      if (tokenMatchesSet(tok, cAllTokens)) artistHits++;
    }
    artistRatio = artistHits / tArtistTokens.length;
  }

  let score = titleRatio * 0.65 + artistRatio * 0.35;

  // Avoid matching instrumental, karaoke, cover, slowed, or ringtone versions unless explicitly requested
  const lowerTarget = `${targetTitle} ${targetArtist}`.toLowerCase();
  const lowerCand = `${candTitle} ${candArtist}`.toLowerCase();
  const unwantedVariants = [
    'instrumental',
    'karaoke',
    'cover',
    'ringtone',
    '8d',
    'slowed',
    'sped up',
    'lullaby',
    'tribute',
  ];
  for (const tag of unwantedVariants) {
    if (lowerCand.includes(tag) && !lowerTarget.includes(tag)) {
      score -= 0.35;
      break;
    }
  }

  // Prefer candidates whose duration is close to the original YouTube video
  if (expectedDuration && expectedDuration >= 60 && candDuration && candDuration >= 60) {
    const diff = Math.abs(expectedDuration - candDuration);
    if (diff <= 20) score += 0.1;
    else if (diff <= 45) score += 0.04;
    else if (diff > 150) score -= 0.18;
  }

  return score;
}

async function searchJioSaavnFullAudio(query: string, limit = 16): Promise<ServerTrack[]> {
  const cacheKey = `jiosaavn-q:${query.toLowerCase()}:${limit}`;
  const cached = getCached<ServerTrack[]>(cacheKey);
  if (cached) return cached;

  const res = await fetch(
    `https://jiosaavn-api-privatecvc2.vercel.app/search/songs?query=${encodeURIComponent(
      query
    )}&limit=${limit}`,
    { signal: AbortSignal.timeout(5500) }
  );
  if (!res.ok) throw new Error(`JioSaavn status ${res.status}`);
  const json = (await res.json()) as {
    status?: string;
    data?: { results?: JioSaavnSongItem[] };
  };

  const tracks: ServerTrack[] = [];
  for (const item of json.data?.results || []) {
    const downloads = item.downloadUrl || [];
    const bestAudio = downloads[downloads.length - 1]?.link;
    if (!item.id || !item.name || !bestAudio) continue;

    const images = item.image || [];
    const bestImg = images[images.length - 1]?.link;
    const dur = Number(item.duration || 0);

    tracks.push({
      id: `saavn-${item.id}`,
      source: 'online',
      catalog: 'spotify',
      title: decodeHtmlEntities(item.name),
      artist: decodeHtmlEntities(item.primaryArtists || 'Ijrochi'),
      album: decodeHtmlEntities(item.album?.name || 'Singl'),
      duration: Number.isFinite(dur) ? dur : 0,
      artwork: bestImg,
      audioUrl: bestAudio,
      genre: item.language || 'Pop',
      isFullLength: true,
      isDownloadable: true,
      addedAt: Date.now(),
    });
  }

  if (tracks.length > 0) {
    setCached(cacheKey, tracks, 300_000);
  }
  return tracks;
}

function isFullLengthStreamUrl(rawUrl: string): boolean {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    if (host.endsWith('.apple.com') || host.endsWith('.mzstatic.com')) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function resolveBestFullAudioUrl(
  title: string,
  artist: string,
  expectedDuration?: number
): Promise<{ url: string; matchedTitle: string; duration: number } | null> {
  const { cleanTitle, cleanArtist, query } = cleanTrackSearchMeta(title, artist);
  if (!query) return null;

  const cacheKey = `full-dl-v2:${query.toLowerCase()}:${expectedDuration ? Math.round(expectedDuration / 10) : 0}`;
  const cached = getCached<{ url: string; matchedTitle: string; duration: number } | 'miss'>(
    cacheKey
  );
  if (cached === 'miss') return null;
  if (cached) return cached;

  const queriesToTry = [query];
  if (cleanTitle && cleanTitle.toLowerCase() !== query.toLowerCase()) {
    queriesToTry.push(cleanTitle);
  }

  let bestCandidate: { url: string; matchedTitle: string; duration: number; score: number } | null =
    null;

  for (const q of queriesToTry) {
    const [saavnRes, audiusRes] = await Promise.allSettled([
      searchJioSaavnFullAudio(q, 10),
      fetchAudiusTracks(`/v1/tracks/search?query=${encodeURIComponent(q)}`, 6),
    ]);

    const pool: ServerTrack[] = [
      ...(saavnRes.status === 'fulfilled' ? saavnRes.value : []),
      ...(audiusRes.status === 'fulfilled' ? audiusRes.value : []),
    ];

    for (const cand of pool) {
      if (!cand.audioUrl || cand.duration < 75) continue;
      const score = computeTrackSimilarity(
        cleanTitle || title,
        cleanArtist || artist,
        cand.title,
        cand.artist,
        expectedDuration,
        cand.duration
      );
      if (score >= 0.56 && (!bestCandidate || score > bestCandidate.score)) {
        bestCandidate = {
          url: cand.audioUrl,
          matchedTitle: `${cand.artist} - ${cand.title}`,
          duration: cand.duration,
          score,
        };
      }
    }

    if (bestCandidate && bestCandidate.score >= 0.74) break;
  }

  if (bestCandidate) {
    const result = {
      url: bestCandidate.url,
      matchedTitle: bestCandidate.matchedTitle,
      duration: bestCandidate.duration,
    };
    setCached(cacheKey, result, 1_800_000);
    return result;
  }
  setCached(cacheKey, 'miss', 300_000);
  return null;
}

function transcodeAudioBufferToMp3(inputBuffer: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const proc = spawn(
      '/usr/bin/ffmpeg',
      [
        '-hide_banner',
        '-loglevel',
        'error',
        '-i',
        'pipe:0',
        '-vn',
        '-c:a',
        'libmp3lame',
        '-b:a',
        '192k',
        '-f',
        'mp3',
        'pipe:1',
      ],
      { stdio: ['pipe', 'pipe', 'pipe'] }
    );

    const chunks: Buffer[] = [];
    let totalBytes = 0;
    const MAX_OUT_BYTES = 40 * 1024 * 1024;
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        proc.kill('SIGKILL');
        reject(new Error('FFmpeg transcode timeout'));
      }
    }, 35_000);

    proc.stdout.on('data', (chunk: Buffer) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_OUT_BYTES) {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          proc.kill('SIGKILL');
          reject(new Error('Output audio exceeds max size'));
        }
        return;
      }
      chunks.push(chunk);
    });

    proc.on('error', (err) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(err);
      }
    });

    proc.on('close', (code) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        if (code === 0 && chunks.length > 0) {
          resolve(Buffer.concat(chunks));
        } else {
          reject(new Error(`FFmpeg exited with code ${code}`));
        }
      }
    });

    proc.stdin.on('error', () => {
      // Ignore EPIPE if ffmpeg exits early
    });
    proc.stdin.end(inputBuffer);
  });
}

async function fetchGlobalChart(limit = 20): Promise<ServerTrack[]> {
  const cacheKey = `global-chart-full-v2:${limit}`;
  const cached = getCached<ServerTrack[]>(cacheKey);
  if (cached) return cached;

  const queries = [
    'The Weeknd Blinding Lights',
    'Billie Eilish Birds of a Feather',
    'Bruno Mars Die With A Smile',
    'Dua Lipa Levitating',
    'Coldplay Viva La Vida',
    'Eminem Lose Yourself',
    'Shohruhxon',
    'Munisa Rizayeva',
    'Ozodbek Nazarbekov',
    'Jaloliddin Ahmadaliyev',
  ];

  const settled = await Promise.allSettled(queries.map((q) => searchJioSaavnFullAudio(q, 3)));
  const seen = new Set<string>();
  const combined: ServerTrack[] = [];

  for (const res of settled) {
    if (res.status === 'fulfilled') {
      for (const track of res.value) {
        const dedupeKey = `${track.title.toLowerCase()}::${track.artist.toLowerCase()}`;
        if (!seen.has(dedupeKey) && track.duration >= 90) {
          seen.add(dedupeKey);
          combined.push(track);
        }
      }
    }
  }

  if (combined.length < 10) {
    const itunesFallback = await Promise.allSettled([
      searchITunesCatalog('The Weeknd', 6),
      searchITunesCatalog('Billie Eilish', 6),
    ]);
    for (const res of itunesFallback) {
      if (res.status === 'fulfilled') {
        for (const t of res.value) {
          const k = `${t.title.toLowerCase()}::${t.artist.toLowerCase()}`;
          if (!seen.has(k)) {
            seen.add(k);
            combined.push(t);
          }
        }
      }
    }
  }

  const finalTracks = combined.slice(0, limit);
  if (finalTracks.length > 0) {
    setCached(cacheKey, finalTracks, 300_000);
  }
  return finalTracks;
}

async function searchGlobalCatalog(query: string, limit = 20): Promise<ServerTrack[]> {
  const cacheKey = `global-q-full-v2:${query.toLowerCase()}:${limit}`;
  const cached = getCached<ServerTrack[]>(cacheKey);
  if (cached) return cached;

  const [saavnRes, itunesRes] = await Promise.allSettled([
    searchJioSaavnFullAudio(query, Math.ceil(limit * 0.7)),
    searchITunesCatalog(query, Math.ceil(limit * 0.7)),
  ]);

  const seen = new Set<string>();
  const combined: ServerTrack[] = [];

  if (saavnRes.status === 'fulfilled') {
    for (const track of saavnRes.value) {
      const k = `${track.title.toLowerCase()}::${track.artist.toLowerCase()}`;
      if (!seen.has(k)) {
        seen.add(k);
        combined.push(track);
      }
    }
  }

  if (itunesRes.status === 'fulfilled') {
    for (const track of itunesRes.value) {
      const k = `${track.title.toLowerCase()}::${track.artist.toLowerCase()}`;
      if (!seen.has(k)) {
        seen.add(k);
        combined.push(track);
      }
    }
  }

  const finalTracks = combined.slice(0, limit);
  if (finalTracks.length > 0) {
    setCached(cacheKey, finalTracks, 300_000);
  }
  return finalTracks;
}

function isAllowedDownloadUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();

    if (
      host === 'localhost' ||
      host.startsWith('127.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      host === '::1'
    ) {
      return null;
    }

    const staticAllowedSuffixes = [
      '.audius.co',
      '.audius.org',
      '.saavncdn.com',
      '.mzstatic.com',
      '.itunes.apple.com',
      '.dzcdn.net',
      '.jamendo.com',
      '.archive.org',
    ];

    const isAllowed =
      allowedAudiusHosts.has(host) ||
      staticAllowedSuffixes.some((suffix) => host === suffix.slice(1) || host.endsWith(suffix));

    return isAllowed ? parsed : null;
  } catch {
    return null;
  }
}

export function createApiApp() {
  const app = express();
  app.use(express.json());

  const router = express.Router();

  router.get('/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      hasServerYouTubeKey: Boolean(process.env.YOUTUBE_API_KEY),
      hasGeminiKey: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  router.get('/youtube/search', async (req: Request, res: Response) => {
    const q = String(req.query.q || '').trim();
    const limit = Math.min(25, Math.max(1, Number(req.query.limit || 20)));
    if (!q) {
      res.json({ tracks: [], mode: 'empty' });
      return;
    }

    const authHeader =
      typeof req.headers.authorization === 'string' &&
      req.headers.authorization.startsWith('Bearer ')
        ? req.headers.authorization
        : undefined;
    const serverKey = process.env.YOUTUBE_API_KEY?.trim() || undefined;

    try {
      if (authHeader || serverKey) {
        try {
          const tracks = await searchYouTubeViaOfficialApi(q, limit, authHeader, serverKey);
          if (tracks.length > 0) {
            res.json({ tracks, mode: authHeader ? 'account' : 'api' });
            return;
          }
        } catch {
          // Fall back seamlessly to live Innertube search
        }
      }

      const tracks = await searchYouTubeViaInnertube(q, limit);
      res.json({ tracks, mode: 'live' });
    } catch (err) {
      res.status(502).json({
        tracks: [],
        error: err instanceof Error ? err.message : 'YouTube qidiruv xatosi',
      });
    }
  });

  router.get('/youtube/trending', async (req: Request, res: Response) => {
    const category = String(req.query.category || 'all').toLowerCase();
    const queryMap: Record<string, string> = {
      all: "o'zbekcha yangi qo'shiqlar 2025 2026 official music video",
      uzbek: "o'zbekcha yangi qo'shiqlar 2025 2026 official music video",
      music: 'top official music videos 2025 2026 global uzbek',
      hits: 'global top music hits 2025 2026 official audio',
      live: 'live concert acoustic performance music session',
      gaming: 'gaming soundtrack epic music mix highlights',
      podcasts: "o'zbekcha podkast suhbat intervyu youtube",
      rap: "konsta o'zbek rep yangi treklar",
      lofi: 'lofi hip hop chill beats mix study',
      electronic: 'electronic house melodic bass mix official',
      acoustic: "o'zbek akustik jonli ijro gitara",
      retro: "yulduz usmonova ozodbek nazarbekov sevara nazarkhan qo'shiqlari",
    };

    const q = queryMap[category] || queryMap.all;
    try {
      const tracks = await searchYouTubeViaInnertube(q, 18);
      res.json({ tracks, category });
    } catch {
      res.status(502).json({ tracks: [], error: "YouTube trendlarini yuklab bo'lmadi" });
    }
  });

  router.get('/audius/trending', async (req: Request, res: Response) => {
    const genre = String(req.query.genre || '').trim();
    const limit = Math.min(30, Math.max(1, Number(req.query.limit || 20)));
    const endpoint = genre
      ? `/v1/tracks/trending?genre=${encodeURIComponent(genre)}`
      : '/v1/tracks/trending';
    try {
      const tracks = await fetchAudiusTracks(endpoint, limit);
      res.json({ tracks });
    } catch {
      res.status(502).json({ tracks: [], error: "Audius bazasini yuklab bo'lmadi" });
    }
  });

  router.get('/audius/search', async (req: Request, res: Response) => {
    const q = String(req.query.q || '').trim();
    const limit = Math.min(25, Math.max(1, Number(req.query.limit || 18)));
    if (!q) {
      res.json({ tracks: [] });
      return;
    }
    try {
      const tracks = await fetchAudiusTracks(
        `/v1/tracks/search?query=${encodeURIComponent(q)}`,
        limit
      );
      res.json({ tracks });
    } catch {
      res.status(502).json({ tracks: [], error: 'Audius qidiruv xatosi' });
    }
  });

  router.get('/catalog/charts', async (_req: Request, res: Response) => {
    const cacheKey = 'unified-home-charts-v1';
    const cached = getCached<unknown>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    const [uzbekHitsRes, uzbekTopArtistsRes, audiusRes, globalChartRes, uzbekClassicRes] =
      await Promise.allSettled([
        searchYouTubeViaInnertube("o'zbekcha yangi qo'shiqlar 2025 2026 official music video", 12),
        searchYouTubeViaInnertube('hamdam sobirov official music video', 8),
        fetchAudiusTracks('/v1/tracks/trending', 16),
        fetchGlobalChart(20),
        searchYouTubeViaInnertube('sevara nazarkhan yulduz usmonova ozodbek nazarbekov', 14),
      ]);

    const seenUzbek = new Set<string>();
    const uzbekCombined: ServerTrack[] = [];
    for (const batch of [
      uzbekHitsRes.status === 'fulfilled' ? uzbekHitsRes.value : [],
      uzbekTopArtistsRes.status === 'fulfilled' ? uzbekTopArtistsRes.value : [],
    ]) {
      for (const track of batch) {
        if (!seenUzbek.has(track.id)) {
          seenUzbek.add(track.id);
          uzbekCombined.push(track);
        }
      }
    }

    const payload = {
      uzbekFullHits: uzbekCombined.slice(0, 18),
      audiusFullTracks: audiusRes.status === 'fulfilled' ? audiusRes.value : [],
      spotifyStyleCharts: globalChartRes.status === 'fulfilled' ? globalChartRes.value : [],
      uzbekClassics: uzbekClassicRes.status === 'fulfilled' ? uzbekClassicRes.value : [],
    };

    if (payload.uzbekFullHits.length > 0 && payload.spotifyStyleCharts.length > 0) {
      setCached(cacheKey, payload, 240_000);
    }
    res.json(payload);
  });

  router.get('/catalog/search', async (req: Request, res: Response) => {
    const q = String(req.query.q || '').trim();
    if (!q) {
      res.json({ youtube: [], audius: [], spotifyCatalog: [] });
      return;
    }

    const authHeader =
      typeof req.headers.authorization === 'string' &&
      req.headers.authorization.startsWith('Bearer ')
        ? req.headers.authorization
        : undefined;
    const serverKey = process.env.YOUTUBE_API_KEY?.trim() || undefined;

    const [ytRes, audiusRes, globalRes] = await Promise.allSettled([
      authHeader || serverKey
        ? searchYouTubeViaOfficialApi(q, 18, authHeader, serverKey).catch(() =>
            searchYouTubeViaInnertube(q, 18)
          )
        : searchYouTubeViaInnertube(q, 18),
      fetchAudiusTracks(`/v1/tracks/search?query=${encodeURIComponent(q)}`, 15),
      searchGlobalCatalog(q, 18),
    ]);

    res.json({
      youtube: ytRes.status === 'fulfilled' ? ytRes.value : [],
      audius: audiusRes.status === 'fulfilled' ? audiusRes.value : [],
      spotifyCatalog: globalRes.status === 'fulfilled' ? globalRes.value : [],
    });
  });

  router.get('/catalog/resolve-full', async (req: Request, res: Response) => {
    const title = String(req.query.title || '').trim();
    const artist = String(req.query.artist || '').trim();
    if (!title) {
      res.status(400).json({ error: 'title required' });
      return;
    }

    const cacheKey = `resolve-full:${artist.toLowerCase()}::${title.toLowerCase()}`;
    const cached = getCached<{ youtubeId: string; duration: number }>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    try {
      const searchQ = `${artist} ${title} official audio`.trim();
      const ytResults = await searchYouTubeViaInnertube(searchQ, 5);
      const best = ytResults.find((t) => t.duration >= 75 && t.duration <= 720) || ytResults[0];

      if (best?.youtubeId) {
        const result = { youtubeId: best.youtubeId, duration: best.duration };
        setCached(cacheKey, result, 3_600_000);
        res.json(result);
        return;
      }
      res.status(404).json({ error: "To'liq versiya topilmadi" });
    } catch {
      res.status(502).json({ error: "To'liq versiyani izlashda xatolik" });
    }
  });

  // Background-safe full-length HTML5 audio resolver (enables lock-screen playback for YouTube & fallback for embed errors)
  router.get('/music/resolve-audio', async (req: Request, res: Response) => {
    const title = String(req.query.title || '').trim();
    const artist = String(req.query.artist || '').trim();
    const expectedDuration = Number(req.query.duration || 0) || undefined;
    if (!title && !artist) {
      res.status(400).json({ error: 'title or artist required' });
      return;
    }
    try {
      const matched = await resolveBestFullAudioUrl(title, artist, expectedDuration);
      if (matched?.url) {
        res.json({ audioUrl: matched.url, duration: matched.duration, title: matched.matchedTitle });
        return;
      }
      res.status(404).json({ error: 'Audio oqimi topilmadi' });
    } catch {
      res.status(502).json({ error: 'Audio qidirishda xatolik' });
    }
  });

  // Same-origin audio stream proxy with Range support so Web Audio API Equalizer works cleanly without CORS silence
  router.get('/music/stream', async (req: Request, res: Response) => {
    const rawUrl = String(req.query.url || '').trim();
    const safeUrl = isAllowedDownloadUrl(rawUrl);
    if (!safeUrl) {
      res.status(400).json({ error: 'Ruxsat etilmagan audio manzili' });
      return;
    }

    try {
      const upstreamHeaders: Record<string, string> = {
        'User-Agent': 'Mozilla/5.0 (compatible; SadoAudio/1.0)',
      };
      if (typeof req.headers.range === 'string' && req.headers.range.startsWith('bytes=')) {
        upstreamHeaders.Range = req.headers.range;
      }

      const upstream = await fetch(safeUrl.toString(), {
        headers: upstreamHeaders,
        redirect: 'follow',
        signal: AbortSignal.timeout(25_000),
      });

      if (!upstream.ok && upstream.status !== 206) {
        res.status(502).json({ error: 'Audio oqimini ochib bo‘lmadi' });
        return;
      }

      if (upstream.url && !isAllowedDownloadUrl(upstream.url)) {
        res.status(403).json({ error: "Yo'naltirilgan manzil ruxsat etilmagan" });
        return;
      }

      res.status(upstream.status);
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Content-Type', upstream.headers.get('content-type') || 'audio/mpeg');
      res.setHeader('Accept-Ranges', upstream.headers.get('accept-ranges') || 'bytes');
      const contentLen = upstream.headers.get('content-length');
      if (contentLen) res.setHeader('Content-Length', contentLen);
      const contentRange = upstream.headers.get('content-range');
      if (contentRange) res.setHeader('Content-Range', contentRange);
      res.setHeader('Cache-Control', 'public, max-age=3600');

      if (!upstream.body) {
        res.end();
        return;
      }

      const reader = upstream.body.getReader();
      let closed = false;
      req.on('close', () => {
        closed = true;
        reader.cancel().catch(() => {});
      });

      while (!closed) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value && !closed) {
          const canContinue = res.write(Buffer.from(value));
          if (!canContinue) {
            await new Promise<void>((resolve) => res.once('drain', resolve));
          }
        }
      }
      if (!closed) res.end();
    } catch {
      if (!res.headersSent) {
        res.status(502).json({ error: 'Audio oqimi vaqti tugadi' });
      } else {
        res.end();
      }
    }
  });

  router.get('/music/download-full', async (req: Request, res: Response) => {
    const rawUrl = String(req.query.url || '').trim();
    const title = String(req.query.title || '').trim().slice(0, 180);
    const artist = String(req.query.artist || '').trim().slice(0, 120);
    const format = String(req.query.format || 'mp3').toLowerCase() === 'm4a' ? 'm4a' : 'mp3';
    const rawName =
      String(req.query.filename || `${artist ? `${artist} - ` : ''}${title}` || 'sado-trek')
        .replace(/[^a-zA-Z0-9\u0400-\u04FF\s._-]/g, '')
        .trim()
        .slice(0, 120) || 'sado-trek';

    let targetUrl: URL | null = null;

    if (rawUrl && isFullLengthStreamUrl(rawUrl)) {
      targetUrl = isAllowedDownloadUrl(rawUrl);
    }

    if (!targetUrl && (title || artist)) {
      try {
        const matched = await resolveBestFullAudioUrl(title, artist);
        if (matched?.url) {
          targetUrl = isAllowedDownloadUrl(matched.url);
        }
      } catch {
        // Handled below
      }
    }

    if (!targetUrl) {
      res.status(404).json({
        error:
          "Bu trek uchun to'liq MP3 manbasi topilmadi. Uni ilova ichida to'liq formatda onlayn tinglashingiz mumkin.",
      });
      return;
    }

    try {
      const upstream = await fetch(targetUrl.toString(), {
        redirect: 'follow',
        signal: AbortSignal.timeout(30_000),
      });
      if (!upstream.ok || !upstream.body) {
        res.status(502).json({ error: "To'liq audio faylni yuklab bo'lmadi" });
        return;
      }

      if (upstream.url && !isAllowedDownloadUrl(upstream.url)) {
        res.status(403).json({ error: "Yo'naltirilgan manzil ruxsat etilmagan" });
        return;
      }

      const contentLen = Number(upstream.headers.get('content-length') || 0);
      if (contentLen > 35 * 1024 * 1024) {
        res.status(413).json({ error: 'Audio fayl hajmi juda katta' });
        return;
      }

      const rawBuffer = Buffer.from(await upstream.arrayBuffer());
      if (rawBuffer.length === 0 || rawBuffer.length > 35 * 1024 * 1024) {
        res.status(502).json({ error: "Audio oqimi bo'sh yoki ruxsat etilgan hajmdan oshdi" });
        return;
      }

      const upstreamType = (upstream.headers.get('content-type') || 'audio/mpeg').toLowerCase();
      const isAlreadyMp3 = upstreamType.includes('mpeg') || upstreamType.includes('mp3');

      let finalBuffer: Buffer = rawBuffer;
      let finalType = upstreamType;
      let finalExt = isAlreadyMp3 ? 'mp3' : 'm4a';

      if (!isAlreadyMp3 && format === 'mp3') {
        try {
          finalBuffer = await transcodeAudioBufferToMp3(rawBuffer);
          finalType = 'audio/mpeg';
          finalExt = 'mp3';
        } catch {
          finalBuffer = rawBuffer;
          finalType = 'audio/mp4';
          finalExt = 'm4a';
        }
      }

      const safeFile = rawName.endsWith(`.${finalExt}`) ? rawName : `${rawName}.${finalExt}`;
      res.setHeader('Content-Type', finalType);
      res.setHeader('Content-Length', String(finalBuffer.length));
      res.setHeader('X-Sado-Audio-Ext', finalExt);
      res.setHeader(
        'Content-Disposition',
        `attachment; filename*=UTF-8''${encodeURIComponent(safeFile)}`
      );
      res.send(finalBuffer);
    } catch {
      res.status(502).json({ error: 'Yuklab olish vaqti tugadi. Qayta urinib ko‘ring.' });
    }
  });

  router.get('/music/download', async (req: Request, res: Response) => {
    const rawUrl = String(req.query.url || '').trim();
    const rawName =
      String(req.query.filename || 'sado-trek')
        .replace(/[^a-zA-Z0-9\u0400-\u04FF\s._-]/g, '')
        .trim()
        .slice(0, 120) || 'sado-trek';

    const safeUrl = isAllowedDownloadUrl(rawUrl);
    if (!safeUrl) {
      res.status(400).json({ error: 'Ruxsat etilmagan yuklab olish manzili' });
      return;
    }

    try {
      const upstream = await fetch(safeUrl.toString(), {
        redirect: 'follow',
        signal: AbortSignal.timeout(25_000),
      });
      if (!upstream.ok || !upstream.body) {
        res.status(502).json({ error: "Audio faylni yuklab bo'lmadi" });
        return;
      }

      if (upstream.url && !isAllowedDownloadUrl(upstream.url)) {
        res.status(403).json({ error: "Yo'naltirilgan manzil ruxsat etilmagan" });
        return;
      }

      const contentType = upstream.headers.get('content-type') || 'audio/mpeg';
      const ext = contentType.includes('mp4') || contentType.includes('m4a') ? 'm4a' : 'mp3';
      const safeFile = rawName.endsWith(`.${ext}`) ? rawName : `${rawName}.${ext}`;

      res.setHeader('Content-Type', contentType);
      res.setHeader(
        'Content-Disposition',
        `attachment; filename*=UTF-8''${encodeURIComponent(safeFile)}`
      );

      const arrayBuf = await upstream.arrayBuffer();
      res.send(Buffer.from(arrayBuf));
    } catch {
      res.status(502).json({ error: 'Yuklab olish vaqti tugadi' });
    }
  });

  // Mount on both /api and / so routes resolve cleanly on Express and Vercel serverless functions
  app.use('/api', router);
  app.use('/', router);

  return app;
}

const vercelApp = createApiApp();
export default vercelApp;

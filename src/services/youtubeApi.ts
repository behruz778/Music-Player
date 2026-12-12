import { UnifiedTrack, YouTubeCategory } from '../types/media';
import { extractYouTubeId } from '../utils/format';
import { getYouTubeAccessToken } from './youtubeAuth';

export interface CuratedYouTubeTrack extends UnifiedTrack {
  category: YouTubeCategory;
}

// Verified full-length MAIN catalog tracks (Uzbek top hits, Uzbek rap, Global hits, Classics, Acoustic)
export const MAIN_YOUTUBE_TRACKS: CuratedYouTubeTrack[] = [
  // O'zbekcha asosiy xitlar
  {
    id: 'yt-WdJF9NY5YpA',
    source: 'youtube',
    catalog: 'uzbek',
    youtubeId: 'WdJF9NY5YpA',
    title: 'Yurakda Sevgi',
    artist: 'Mirjalol Nematov & Dilnoz',
    album: 'O‘zbekcha Top Xitlar',
    duration: 180,
    artwork: 'https://i.ytimg.com/vi/WdJF9NY5YpA/hqdefault.jpg',
    genre: 'O‘zbek Pop',
    category: 'uzbek',
    isFullLength: true,
    addedAt: 1700000001000,
  },
  {
    id: 'yt-lcaqeadPvOc',
    source: 'youtube',
    catalog: 'uzbek',
    youtubeId: 'lcaqeadPvOc',
    title: 'Chupa Chupsim',
    artist: 'Hamdam Sobirov',
    album: 'O‘zbekcha Top Xitlar',
    duration: 164,
    artwork: 'https://i.ytimg.com/vi/lcaqeadPvOc/hqdefault.jpg',
    genre: 'O‘zbek Pop',
    category: 'uzbek',
    isFullLength: true,
    addedAt: 1700000002000,
  },
  {
    id: 'yt-HUJpeEZuhbc',
    source: 'youtube',
    catalog: 'uzbek',
    youtubeId: 'HUJpeEZuhbc',
    title: 'Ikkimizni sevgimiz',
    artist: 'Gulasal Abdullayeva',
    album: 'O‘zbekcha Top Xitlar',
    duration: 244,
    artwork: 'https://i.ytimg.com/vi/HUJpeEZuhbc/hqdefault.jpg',
    genre: 'O‘zbek Pop',
    category: 'uzbek',
    isFullLength: true,
    addedAt: 1700000003000,
  },
  {
    id: 'yt-ybUmr9MI8hs',
    source: 'youtube',
    catalog: 'uzbek',
    youtubeId: 'ybUmr9MI8hs',
    title: 'Adolar etma',
    artist: 'Munisa Rizayeva',
    album: 'O‘zbekcha Top Xitlar',
    duration: 222,
    artwork: 'https://i.ytimg.com/vi/ybUmr9MI8hs/hqdefault.jpg',
    genre: 'O‘zbek Pop',
    category: 'uzbek',
    isFullLength: true,
    addedAt: 1700000004000,
  },
  {
    id: 'yt-j4hTIRyRnnw',
    source: 'youtube',
    catalog: 'uzbek',
    youtubeId: 'j4hTIRyRnnw',
    title: 'Xatlar',
    artist: 'Shohruhxon & Umidaxon',
    album: 'O‘zbekcha Top Xitlar',
    duration: 253,
    artwork: 'https://i.ytimg.com/vi/j4hTIRyRnnw/hqdefault.jpg',
    genre: 'O‘zbek Pop',
    category: 'uzbek',
    isFullLength: true,
    addedAt: 1700000005000,
  },
  {
    id: 'yt-fO1VL7c6N3o',
    source: 'youtube',
    catalog: 'uzbek',
    youtubeId: 'fO1VL7c6N3o',
    title: 'Hayot',
    artist: 'Ulug‘bek Rahmatullayev',
    album: 'O‘zbekcha Top Xitlar',
    duration: 235,
    artwork: 'https://i.ytimg.com/vi/fO1VL7c6N3o/hqdefault.jpg',
    genre: 'O‘zbek Pop',
    category: 'uzbek',
    isFullLength: true,
    addedAt: 1700000006000,
  },
  {
    id: 'yt-FytgT-Mhkjc',
    source: 'youtube',
    catalog: 'uzbek',
    youtubeId: 'FytgT-Mhkjc',
    title: 'Hayot',
    artist: 'Lola',
    album: 'O‘zbekcha Top Xitlar',
    duration: 263,
    artwork: 'https://i.ytimg.com/vi/FytgT-Mhkjc/hqdefault.jpg',
    genre: 'O‘zbek Pop',
    category: 'uzbek',
    isFullLength: true,
    addedAt: 1700000007000,
  },
  {
    id: 'yt-DXcOGVOHcuM',
    source: 'youtube',
    catalog: 'uzbek',
    youtubeId: 'DXcOGVOHcuM',
    title: 'Kuydirma jonim mani',
    artist: 'Jaloliddin Ahmadaliyev',
    album: 'O‘zbekcha Top Xitlar',
    duration: 217,
    artwork: 'https://i.ytimg.com/vi/DXcOGVOHcuM/hqdefault.jpg',
    genre: 'O‘zbek Pop',
    category: 'uzbek',
    isFullLength: true,
    addedAt: 1700000008000,
  },
  {
    id: 'yt-vSA7yMrTETg',
    source: 'youtube',
    catalog: 'uzbek',
    youtubeId: 'vSA7yMrTETg',
    title: 'Peshta',
    artist: 'Hamdam Sobirov',
    album: 'O‘zbekcha Top Xitlar',
    duration: 181,
    artwork: 'https://i.ytimg.com/vi/vSA7yMrTETg/hqdefault.jpg',
    genre: 'O‘zbek Pop',
    category: 'uzbek',
    isFullLength: true,
    addedAt: 1700000009000,
  },
  {
    id: 'yt-4UnTYPb4Hgs',
    source: 'youtube',
    catalog: 'uzbek',
    youtubeId: '4UnTYPb4Hgs',
    title: 'Menda bor bittasi',
    artist: 'Bobur Ikromov',
    album: 'O‘zbekcha Top Xitlar',
    duration: 211,
    artwork: 'https://i.ytimg.com/vi/4UnTYPb4Hgs/hqdefault.jpg',
    genre: 'O‘zbek Pop',
    category: 'uzbek',
    isFullLength: true,
    addedAt: 1700000010000,
  },
  {
    id: 'yt-4-akM2sSKDs',
    source: 'youtube',
    catalog: 'uzbek',
    youtubeId: '4-akM2sSKDs',
    title: 'Toshkanli',
    artist: 'Omar',
    album: 'O‘zbekcha Top Xitlar',
    duration: 141,
    artwork: 'https://i.ytimg.com/vi/4-akM2sSKDs/hqdefault.jpg',
    genre: 'O‘zbek Pop',
    category: 'uzbek',
    isFullLength: true,
    addedAt: 1700000011000,
  },

  // O'zbek Rep
  {
    id: 'yt-PZUr2YyYmFY',
    source: 'youtube',
    catalog: 'uzbek',
    youtubeId: 'PZUr2YyYmFY',
    title: 'Insonlar',
    artist: 'Konsta',
    album: 'O‘zbek Rep',
    duration: 152,
    artwork: 'https://i.ytimg.com/vi/PZUr2YyYmFY/hqdefault.jpg',
    genre: 'O‘zbek Rep',
    category: 'rap',
    isFullLength: true,
    addedAt: 1700000012000,
  },
  {
    id: 'yt-o-QWTtNtgII',
    source: 'youtube',
    catalog: 'uzbek',
    youtubeId: 'o-QWTtNtgII',
    title: 'Negadir',
    artist: 'Sahar & Konsta',
    album: 'O‘zbek Rep',
    duration: 224,
    artwork: 'https://i.ytimg.com/vi/o-QWTtNtgII/hqdefault.jpg',
    genre: 'O‘zbek Rep',
    category: 'rap',
    isFullLength: true,
    addedAt: 1700000013000,
  },
  {
    id: 'yt-ejQBfnyHShs',
    source: 'youtube',
    catalog: 'uzbek',
    youtubeId: 'ejQBfnyHShs',
    title: '34',
    artist: 'Konsta',
    album: 'O‘zbek Rep',
    duration: 183,
    artwork: 'https://i.ytimg.com/vi/ejQBfnyHShs/hqdefault.jpg',
    genre: 'O‘zbek Rep',
    category: 'rap',
    isFullLength: true,
    addedAt: 1700000014000,
  },
  {
    id: 'yt-Nb2Z4UqBZg8',
    source: 'youtube',
    catalog: 'uzbek',
    youtubeId: 'Nb2Z4UqBZg8',
    title: 'Hech kim yo‘q',
    artist: 'Konsta',
    album: 'O‘zbek Rep',
    duration: 168,
    artwork: 'https://i.ytimg.com/vi/Nb2Z4UqBZg8/hqdefault.jpg',
    genre: 'O‘zbek Rep',
    category: 'rap',
    isFullLength: true,
    addedAt: 1700000015000,
  },
  {
    id: 'yt-Vmo5nZPFMIM',
    source: 'youtube',
    catalog: 'uzbek',
    youtubeId: 'Vmo5nZPFMIM',
    title: 'Moneytalk',
    artist: 'Bofa, Konsta, Morf, Alinur',
    album: 'O‘zbek Rep',
    duration: 276,
    artwork: 'https://i.ytimg.com/vi/Vmo5nZPFMIM/hqdefault.jpg',
    genre: 'O‘zbek Rep',
    category: 'rap',
    isFullLength: true,
    addedAt: 1700000016000,
  },

  // Jahon asosiy xitlari
  {
    id: 'yt-fHI8X4OXluQ',
    source: 'youtube',
    catalog: 'spotify',
    youtubeId: 'fHI8X4OXluQ',
    title: 'Blinding Lights',
    artist: 'The Weeknd',
    album: 'After Hours',
    duration: 204,
    artwork: 'https://i.ytimg.com/vi/fHI8X4OXluQ/hqdefault.jpg',
    genre: 'Jahon xitlari',
    category: 'hits',
    isFullLength: true,
    addedAt: 1700000017000,
  },
  {
    id: 'yt-V9PVRfjEBTI',
    source: 'youtube',
    catalog: 'spotify',
    youtubeId: 'V9PVRfjEBTI',
    title: 'BIRDS OF A FEATHER',
    artist: 'Billie Eilish',
    album: 'HIT ME HARD AND SOFT',
    duration: 231,
    artwork: 'https://i.ytimg.com/vi/V9PVRfjEBTI/hqdefault.jpg',
    genre: 'Jahon xitlari',
    category: 'hits',
    isFullLength: true,
    addedAt: 1700000018000,
  },
  {
    id: 'yt-kPa7bsKwL-c',
    source: 'youtube',
    catalog: 'spotify',
    youtubeId: 'kPa7bsKwL-c',
    title: 'Die With A Smile',
    artist: 'Lady Gaga & Bruno Mars',
    album: 'Global Top Hits',
    duration: 253,
    artwork: 'https://i.ytimg.com/vi/kPa7bsKwL-c/hqdefault.jpg',
    genre: 'Jahon xitlari',
    category: 'hits',
    isFullLength: true,
    addedAt: 1700000019000,
  },
  {
    id: 'yt-WHuBW3qKm9g',
    source: 'youtube',
    catalog: 'spotify',
    youtubeId: 'WHuBW3qKm9g',
    title: 'Levitating',
    artist: 'Dua Lipa',
    album: 'Future Nostalgia',
    duration: 221,
    artwork: 'https://i.ytimg.com/vi/WHuBW3qKm9g/hqdefault.jpg',
    genre: 'Jahon xitlari',
    category: 'hits',
    isFullLength: true,
    addedAt: 1700000020000,
  },
  {
    id: 'yt-S9bCLPwzSC0',
    source: 'youtube',
    catalog: 'spotify',
    youtubeId: 'S9bCLPwzSC0',
    title: 'Mockingbird',
    artist: 'Eminem',
    album: 'Encore',
    duration: 258,
    artwork: 'https://i.ytimg.com/vi/S9bCLPwzSC0/hqdefault.jpg',
    genre: 'Jahon xitlari',
    category: 'hits',
    isFullLength: true,
    addedAt: 1700000021000,
  },
  {
    id: 'yt-nkRyAVQdqAA',
    source: 'youtube',
    catalog: 'spotify',
    youtubeId: 'nkRyAVQdqAA',
    title: 'Let It Talk To Me',
    artist: 'Sean Paul x INNA',
    album: 'Global Top Hits',
    duration: 155,
    artwork: 'https://i.ytimg.com/vi/nkRyAVQdqAA/hqdefault.jpg',
    genre: 'Elektron',
    category: 'electronic',
    isFullLength: true,
    addedAt: 1700000022000,
  },

  // O'zbek oltin klassikasi
  {
    id: 'yt-vMQ27rHN5Yc',
    source: 'youtube',
    catalog: 'uzbek',
    youtubeId: 'vMQ27rHN5Yc',
    title: 'Ulug‘imsan Vatanim',
    artist: 'Sevara Nazarkhan',
    album: 'Oltin Klassika',
    duration: 294,
    artwork: 'https://i.ytimg.com/vi/vMQ27rHN5Yc/hqdefault.jpg',
    genre: 'Klassika',
    category: 'retro',
    isFullLength: true,
    addedAt: 1700000023000,
  },
  {
    id: 'yt-MzfmSikmxfY',
    source: 'youtube',
    catalog: 'uzbek',
    youtubeId: 'MzfmSikmxfY',
    title: 'Sanamgina',
    artist: 'Yulduz Usmonova',
    album: 'Oltin Klassika',
    duration: 277,
    artwork: 'https://i.ytimg.com/vi/MzfmSikmxfY/hqdefault.jpg',
    genre: 'Klassika',
    category: 'retro',
    isFullLength: true,
    addedAt: 1700000024000,
  },
  {
    id: 'yt-w48ws_UwLn8',
    source: 'youtube',
    catalog: 'uzbek',
    youtubeId: 'w48ws_UwLn8',
    title: 'Tut qo‘limdan',
    artist: 'Yulduz Usmonova',
    album: 'Oltin Klassika',
    duration: 223,
    artwork: 'https://i.ytimg.com/vi/w48ws_UwLn8/hqdefault.jpg',
    genre: 'Klassika',
    category: 'retro',
    isFullLength: true,
    addedAt: 1700000025000,
  },
  {
    id: 'yt-EQx6hniiI8s',
    source: 'youtube',
    catalog: 'uzbek',
    youtubeId: 'EQx6hniiI8s',
    title: 'Dilfuza',
    artist: 'Ozodbek Nazarbekov & Yulduz Usmonova',
    album: 'Oltin Klassika',
    duration: 196,
    artwork: 'https://i.ytimg.com/vi/EQx6hniiI8s/hqdefault.jpg',
    genre: 'Klassika',
    category: 'retro',
    isFullLength: true,
    addedAt: 1700000026000,
  },
  {
    id: 'yt-NOQMBl5qxoM',
    source: 'youtube',
    catalog: 'uzbek',
    youtubeId: 'NOQMBl5qxoM',
    title: 'Hech kimga bermaymiz seni O‘zbekiston',
    artist: 'Yulduz Usmonova',
    album: 'Oltin Klassika',
    duration: 243,
    artwork: 'https://i.ytimg.com/vi/NOQMBl5qxoM/hqdefault.jpg',
    genre: 'Klassika',
    category: 'retro',
    isFullLength: true,
    addedAt: 1700000027000,
  },

  // Akustik va jonli ijrolar
  {
    id: 'yt-hfDyUjtDO54',
    source: 'youtube',
    catalog: 'uzbek',
    youtubeId: 'hfDyUjtDO54',
    title: 'Gilos (Acoustic Live)',
    artist: 'Oasis Group',
    album: 'Jonli Akustik',
    duration: 203,
    artwork: 'https://i.ytimg.com/vi/hfDyUjtDO54/hqdefault.jpg',
    genre: 'Akustik',
    category: 'acoustic',
    isFullLength: true,
    addedAt: 1700000028000,
  },
  {
    id: 'yt-e5QvFV3qhZ4',
    source: 'youtube',
    catalog: 'uzbek',
    youtubeId: 'e5QvFV3qhZ4',
    title: 'Alamjon (Gitara Cover)',
    artist: 'Abdulazizxon',
    album: 'Jonli Akustik',
    duration: 222,
    artwork: 'https://i.ytimg.com/vi/e5QvFV3qhZ4/hqdefault.jpg',
    genre: 'Akustik',
    category: 'acoustic',
    isFullLength: true,
    addedAt: 1700000029000,
  },
  {
    id: 'yt-ksRC4hPAczc',
    source: 'youtube',
    catalog: 'uzbek',
    youtubeId: 'ksRC4hPAczc',
    title: 'Yuragim Seni Izlaydi (Jonli Akustik)',
    artist: 'Sog‘inch Music',
    album: 'Jonli Akustik',
    duration: 206,
    artwork: 'https://i.ytimg.com/vi/ksRC4hPAczc/hqdefault.jpg',
    genre: 'Akustik',
    category: 'acoustic',
    isFullLength: true,
    addedAt: 1700000030000,
  },
];

// Keep alias for backwards compatibility across modules
export const CURATED_YOUTUBE_TRACKS = MAIN_YOUTUBE_TRACKS;

export async function resolveDirectYouTubeUrl(input: string): Promise<UnifiedTrack | null> {
  const videoId = extractYouTubeId(input);
  if (!videoId) return null;

  let title = `YouTube Trek (${videoId})`;
  let artist = 'YouTube Kanal';

  try {
    const res = await fetch(
      `https://noembed.com/embed?url=${encodeURIComponent(
        `https://www.youtube.com/watch?v=${videoId}`
      )}`
    );
    if (res.ok) {
      const meta = (await res.json()) as { title?: string; author_name?: string };
      if (meta.title) title = meta.title;
      if (meta.author_name) artist = meta.author_name;
    }
  } catch {
    // fallback title
  }

  return {
    id: `yt-${videoId}`,
    source: 'youtube',
    catalog: 'youtube',
    youtubeId: videoId,
    title,
    artist,
    album: 'YouTube Havola',
    duration: 0,
    artwork: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    isFullLength: true,
    addedAt: Date.now(),
  };
}

function parseYouTubeIsoDuration(iso?: string): number {
  if (!iso) return 0;
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  return Number(match[1] || 0) * 3600 + Number(match[2] || 0) * 60 + Number(match[3] || 0);
}

async function searchYouTubeDirectWithApi(
  query: string,
  options: { token?: string; apiKey?: string; maxResults?: number }
): Promise<UnifiedTrack[]> {
  const maxResults = options.maxResults || 22;
  const url = new URL('https://www.googleapis.com/youtube/v3/search');
  url.searchParams.set('part', 'snippet');
  url.searchParams.set('type', 'video');
  url.searchParams.set('videoEmbeddable', 'true');
  url.searchParams.set('maxResults', String(maxResults));
  url.searchParams.set('q', query);
  if (options.apiKey && !options.token) {
    url.searchParams.set('key', options.apiKey);
  }

  const headers: Record<string, string> = {};
  if (options.token) headers.Authorization = `Bearer ${options.token}`;

  const res = await fetch(url.toString(), { headers });
  if (!res.ok) return [];

  const data = (await res.json()) as {
    items?: {
      id?: { videoId?: string };
      snippet?: {
        title?: string;
        channelTitle?: string;
        thumbnails?: { high?: { url?: string }; medium?: { url?: string } };
      };
    }[];
  };

  const items = (data.items || []).filter((i) => Boolean(i.id?.videoId));
  if (items.length === 0) return [];

  // Enrich with real durations & view counts in one batch call
  const durationMap = new Map<string, { duration: number; viewsText?: string }>();
  try {
    const ids = items.map((i) => i.id!.videoId!).join(',');
    const vUrl = new URL('https://www.googleapis.com/youtube/v3/videos');
    vUrl.searchParams.set('part', 'contentDetails,statistics');
    vUrl.searchParams.set('id', ids);
    if (options.apiKey && !options.token) vUrl.searchParams.set('key', options.apiKey);
    const vRes = await fetch(vUrl.toString(), { headers });
    if (vRes.ok) {
      const vData = (await vRes.json()) as {
        items?: {
          id: string;
          contentDetails?: { duration?: string };
          statistics?: { viewCount?: string };
        }[];
      };
      for (const vi of vData.items || []) {
        const viewsNum = Number(vi.statistics?.viewCount || 0);
        const viewsText =
          viewsNum >= 1_000_000
            ? `${(viewsNum / 1_000_000).toFixed(1)}M ko‘rish`
            : viewsNum >= 1_000
            ? `${Math.round(viewsNum / 1_000)}K ko‘rish`
            : undefined;
        durationMap.set(vi.id, {
          duration: parseYouTubeIsoDuration(vi.contentDetails?.duration),
          viewsText,
        });
      }
    }
  } catch {
    // optional enrichment
  }

  return items.map((i) => {
    const vid = i.id!.videoId!;
    const meta = durationMap.get(vid);
    return {
      id: `yt-${vid}`,
      source: 'youtube' as const,
      catalog: 'youtube' as const,
      youtubeId: vid,
      title: i.snippet?.title || 'YouTube Video',
      artist: i.snippet?.channelTitle || 'YouTube',
      album: 'YouTube',
      duration: meta?.duration || 0,
      viewsText: meta?.viewsText,
      artwork:
        i.snippet?.thumbnails?.high?.url ||
        i.snippet?.thumbnails?.medium?.url ||
        `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
      isFullLength: true,
      addedAt: Date.now(),
    };
  });
}

const YT_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const ytMemoryCache = new Map<string, { expiresAt: number; value: unknown }>();

function readYtCache<T>(key: string): T | null {
  const mem = ytMemoryCache.get(key);
  if (mem && mem.expiresAt > Date.now()) {
    return mem.value as T;
  }
  try {
    const raw = sessionStorage.getItem(`sado_yt_cache:${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { expiresAt: number; value: T };
    if (parsed.expiresAt > Date.now()) {
      ytMemoryCache.set(key, parsed);
      return parsed.value;
    }
    sessionStorage.removeItem(`sado_yt_cache:${key}`);
  } catch {
    // ignore storage limits
  }
  return null;
}

function writeYtCache<T>(key: string, value: T, ttlMs = YT_CACHE_TTL_MS): void {
  const entry = { expiresAt: Date.now() + ttlMs, value };
  ytMemoryCache.set(key, entry);
  try {
    sessionStorage.setItem(`sado_yt_cache:${key}`, JSON.stringify(entry));
  } catch {
    // ignore quota exceeded
  }
}

export async function fetchLiveYouTubeTrending(
  category: YouTubeCategory,
  forceRefresh = false
): Promise<UnifiedTrack[]> {
  const cacheKey = `trending:${category}`;
  if (!forceRefresh) {
    const cached = readYtCache<UnifiedTrack[]>(cacheKey);
    if (cached && cached.length > 0) return cached;
  }

  try {
    const cacheBust = forceRefresh ? `&_t=${Date.now()}` : '';
    const res = await fetch(
      `/api/youtube/trending?category=${encodeURIComponent(category)}${cacheBust}`,
      forceRefresh ? { cache: 'no-store' } : undefined
    );
    if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
      const data = (await res.json()) as { tracks?: UnifiedTrack[] };
      if (data.tracks && data.tracks.length > 0) {
        writeYtCache(cacheKey, data.tracks);
        return data.tracks;
      }
    }
  } catch {
    // fallback below
  }

  // If user is signed into YouTube account, load live trending directly via YouTube API
  const token = getYouTubeAccessToken();
  if (token) {
    const queryMap: Record<YouTubeCategory, string> = {
      all: "o'zbekcha yangi qo'shiqlar official music video",
      uzbek: "o'zbekcha yangi qo'shiqlar official music video",
      music: 'top official music videos global uzbek',
      hits: 'global top music hits official audio',
      live: 'live concert acoustic session music',
      gaming: 'gaming soundtrack epic music mix',
      podcasts: "o'zbekcha podkast suhbat intervyu",
      rap: "konsta o'zbek rep treklar",
      lofi: 'lofi hip hop chill beats mix',
      electronic: 'electronic house melodic bass official',
      acoustic: "o'zbek akustik jonli ijro gitara",
      retro: 'yulduz usmonova ozodbek nazarbekov sevara nazarkhan',
    };
    try {
      const direct = await searchYouTubeDirectWithApi(queryMap[category] || queryMap.all, {
        token,
        maxResults: 18,
      });
      if (direct.length > 0) {
        writeYtCache(cacheKey, direct);
        return direct;
      }
    } catch {
      // fall through to curated
    }
  }

  if (category === 'all' || category === 'music') {
    return CURATED_YOUTUBE_TRACKS;
  }
  const filtered = CURATED_YOUTUBE_TRACKS.filter((t) => t.category === category);
  return filtered.length > 0 ? filtered : CURATED_YOUTUBE_TRACKS;
}

export async function searchYouTubeTracks(
  query: string,
  userApiKey?: string
): Promise<{
  tracks: UnifiedTrack[];
  mode: 'account' | 'api' | 'live' | 'direct' | 'curated';
  error?: string;
}> {
  const trimmed = query.trim();

  // Direct URL or 11-char video ID
  const directId = extractYouTubeId(trimmed);
  if (directId) {
    const resolved = await resolveDirectYouTubeUrl(trimmed);
    if (resolved) {
      return { tracks: [resolved], mode: 'direct' };
    }
  }

  if (!trimmed) {
    const trending = await fetchLiveYouTubeTrending('all');
    return { tracks: trending, mode: 'live' };
  }

  const cacheKey = `search:${trimmed.toLowerCase()}`;
  const cached = readYtCache<{
    tracks: UnifiedTrack[];
    mode: 'account' | 'api' | 'live' | 'direct' | 'curated';
  }>(cacheKey);
  if (cached && cached.tracks.length > 0) {
    return cached;
  }

  // 1. If user is signed into their YouTube account, search YouTube Data API v3 directly (instant & CORS-native!)
  const token = getYouTubeAccessToken();
  if (token) {
    try {
      const accountTracks = await searchYouTubeDirectWithApi(trimmed, { token, maxResults: 24 });
      if (accountTracks.length > 0) {
        const result = { tracks: accountTracks, mode: 'account' as const };
        writeYtCache(cacheKey, result);
        return result;
      }
    } catch {
      // Fall through seamlessly
    }
  }

  // 2. User-supplied API key in Settings OR optional VITE_YOUTUBE_API_KEY
  const effectiveClientApiKey =
    (userApiKey && userApiKey.trim()) || (import.meta.env.VITE_YOUTUBE_API_KEY?.trim() ?? '');

  if (effectiveClientApiKey.length > 10) {
    try {
      const apiTracks = await searchYouTubeDirectWithApi(trimmed, {
        apiKey: effectiveClientApiKey,
        maxResults: 22,
      });
      if (apiTracks.length > 0) {
        const result = { tracks: apiTracks, mode: 'api' as const };
        writeYtCache(cacheKey, result);
        return result;
      }
    } catch {
      // Fall through seamlessly to backend search
    }
  }

  // 3. Backend YouTube search (/api/youtube/search -> official server key OR live Innertube/Piped)
  try {
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(`/api/youtube/search?q=${encodeURIComponent(trimmed)}&limit=24`, {
      headers,
    });
    if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
      const data = (await res.json()) as {
        tracks?: UnifiedTrack[];
        mode?: 'account' | 'api' | 'live';
      };
      if (data.tracks && data.tracks.length > 0) {
        const result = { tracks: data.tracks, mode: data.mode || ('live' as const) };
        writeYtCache(cacheKey, result);
        return result;
      }
    }
  } catch {
    // Fallback to offline curated matches
  }

  const q = trimmed.toLowerCase();
  const matched = CURATED_YOUTUBE_TRACKS.filter(
    (item) =>
      item.title.toLowerCase().includes(q) || item.artist.toLowerCase().includes(q)
  );
  return { tracks: matched, mode: 'curated' };
}

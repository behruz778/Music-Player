import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { UnifiedTrack } from '../types/media';

const YOUTUBE_SCOPES = ['https://www.googleapis.com/auth/youtube.readonly'];

const resolvedFirebaseConfig = {
  ...firebaseConfig,
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || firebaseConfig.apiKey,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || firebaseConfig.authDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || firebaseConfig.projectId,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || firebaseConfig.storageBucket,
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || firebaseConfig.messagingSenderId,
  appId: import.meta.env.VITE_FIREBASE_APP_ID || firebaseConfig.appId,
};

const app = getApps().length > 0 ? getApps()[0] : initializeApp(resolvedFirebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of YOUTUBE_SCOPES) {
  provider.addScope(scope);
}
provider.setCustomParameters({ prompt: 'select_account' });

// Strictly in-memory token cache (never stored in localStorage/sessionStorage)
let cachedAccessToken: string | null = null;
let isSigningIn = false;

export interface YouTubeChannelProfile {
  id: string;
  title: string;
  customUrl?: string;
  avatar?: string;
  subscriberCount?: string;
}

export interface YouTubeUserPlaylist {
  id: string;
  title: string;
  description?: string;
  thumbnail?: string;
  itemCount: number;
}

export interface YouTubeSubscription {
  channelId: string;
  title: string;
  thumbnail?: string;
  description?: string;
}

export function formatYouTubeAuthError(err: unknown): { message: string; code: string } {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const rawMsg = err instanceof Error ? err.message : String(err || '');

  if (code === 'auth/unauthorized-domain' || rawMsg.includes('unauthorized-domain')) {
    const host = typeof window !== 'undefined' ? window.location.hostname : '';
    return {
      code: 'auth/unauthorized-domain',
      message: `Ushbu domen (${host}) Firebase’da ruxsat etilmagan. Firebase Console → Authentication → Settings → Authorized domains bo‘limiga "${host}" domenini qo‘shing.`,
    };
  }
  if (code === 'auth/popup-closed-by-user' || rawMsg.includes('popup-closed')) {
    return {
      code: 'auth/popup-closed-by-user',
      message: 'Google kirish oynasi yopildi. Qayta urinib ko‘ring.',
    };
  }
  if (code === 'auth/popup-blocked' || rawMsg.includes('popup-blocked')) {
    return {
      code: 'auth/popup-blocked',
      message: 'Brauzer kirish oynasini blokladi. Qayta bosing — to‘g‘ridan-to‘g‘ri yo‘naltiriladi.',
    };
  }
  if (code === 'auth/network-request-failed') {
    return {
      code,
      message: 'Internet aloqasi uzildi. Tarmoqni tekshirib qayta urinib ko‘ring.',
    };
  }
  return {
    code: code || 'unknown',
    message: code
      ? `YouTube akkauntga ulanib bo‘lmadi (${code}).`
      : rawMsg || "YouTube akkauntga ulanib bo'lmadi. Qayta urinib ko'ring.",
  };
}

export function initYouTubeAuth(
  onConnected: (user: User, token: string | null) => void,
  onDisconnected: () => void
) {
  // Handle completed mobile/PWA redirect sign-in if returning from Google OAuth
  getRedirectResult(auth)
    .then((result) => {
      if (result?.user) {
        const credential = GoogleAuthProvider.credentialFromResult(result);
        if (credential?.accessToken) {
          cachedAccessToken = credential.accessToken;
          onConnected(result.user, cachedAccessToken);
        }
      }
    })
    .catch(() => {
      // Ignore silent redirect check errors
    });

  return onAuthStateChanged(auth, (user) => {
    if (user) {
      // Keep the user signed in across page reloads (token remains strictly in memory)
      onConnected(user, cachedAccessToken);
    } else if (!isSigningIn) {
      cachedAccessToken = null;
      onDisconnected();
    }
  });
}

export async function signInWithYouTubeAccount(): Promise<{
  user: User;
  accessToken: string;
} | null> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error("YouTube kirish ruxsati olinmadi. Qayta urinib ko'ring.");
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';
    // On mobile browsers / PWA standalone where popups are blocked, seamlessly fall back to redirect
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(auth, provider);
      return null;
    }
    throw err;
  } finally {
    isSigningIn = false;
  }
}

export function getYouTubeAccessToken(): string | null {
  return cachedAccessToken;
}

export async function signOutYouTubeAccount(): Promise<void> {
  cachedAccessToken = null;
  await auth.signOut();
}

function parseIsoDuration(iso?: string): number {
  if (!iso) return 0;
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  return Number(match[1] || 0) * 3600 + Number(match[2] || 0) * 60 + Number(match[3] || 0);
}

async function ytApiFetch<T>(pathAndQuery: string, token: string): Promise<T> {
  const res = await fetch(`https://www.googleapis.com/youtube/v3/${pathAndQuery}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) {
    cachedAccessToken = null;
    throw new Error('AUTH_EXPIRED');
  }
  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as {
      error?: { message?: string };
    };
    throw new Error(errBody.error?.message || `YouTube API xatosi (${res.status})`);
  }
  return (await res.json()) as T;
}

export async function fetchMyYouTubeChannel(token: string): Promise<YouTubeChannelProfile | null> {
  const data = await ytApiFetch<{
    items?: {
      id: string;
      snippet?: {
        title?: string;
        customUrl?: string;
        thumbnails?: { medium?: { url?: string }; default?: { url?: string } };
      };
      statistics?: { subscriberCount?: string };
    }[];
  }>('channels?part=snippet,statistics&mine=true', token);

  const ch = data.items?.[0];
  if (!ch) return null;
  return {
    id: ch.id,
    title: ch.snippet?.title || 'YouTube Kanal',
    customUrl: ch.snippet?.customUrl,
    avatar: ch.snippet?.thumbnails?.medium?.url || ch.snippet?.thumbnails?.default?.url,
    subscriberCount: ch.statistics?.subscriberCount,
  };
}

export async function fetchMyLikedYouTubeVideos(token: string): Promise<UnifiedTrack[]> {
  const data = await ytApiFetch<{
    items?: {
      id: string;
      snippet?: {
        title?: string;
        channelTitle?: string;
        thumbnails?: { high?: { url?: string }; medium?: { url?: string } };
      };
      contentDetails?: { duration?: string };
    }[];
  }>('videos?part=snippet,contentDetails&myRating=like&maxResults=30', token);

  return (data.items || []).map((item) => ({
    id: `yt-${item.id}`,
    source: 'youtube',
    catalog: 'youtube',
    youtubeId: item.id,
    title: item.snippet?.title || 'YouTube Video',
    artist: item.snippet?.channelTitle || 'YouTube',
    album: 'Yoqtirilgan YouTube',
    duration: parseIsoDuration(item.contentDetails?.duration),
    artwork:
      item.snippet?.thumbnails?.high?.url ||
      item.snippet?.thumbnails?.medium?.url ||
      `https://i.ytimg.com/vi/${item.id}/hqdefault.jpg`,
    isFullLength: true,
    addedAt: Date.now(),
  }));
}

export async function fetchMyYouTubePlaylists(token: string): Promise<YouTubeUserPlaylist[]> {
  const data = await ytApiFetch<{
    items?: {
      id: string;
      snippet?: {
        title?: string;
        description?: string;
        thumbnails?: { high?: { url?: string }; medium?: { url?: string } };
      };
      contentDetails?: { itemCount?: number };
    }[];
  }>('playlists?part=snippet,contentDetails&mine=true&maxResults=25', token);

  return (data.items || []).map((pl) => ({
    id: pl.id,
    title: pl.snippet?.title || 'YouTube Pleylist',
    description: pl.snippet?.description,
    thumbnail: pl.snippet?.thumbnails?.high?.url || pl.snippet?.thumbnails?.medium?.url,
    itemCount: pl.contentDetails?.itemCount || 0,
  }));
}

export async function fetchYouTubePlaylistTracks(
  playlistId: string,
  token: string
): Promise<UnifiedTrack[]> {
  const data = await ytApiFetch<{
    items?: {
      snippet?: {
        title?: string;
        videoOwnerChannelTitle?: string;
        channelTitle?: string;
        resourceId?: { videoId?: string };
        thumbnails?: { high?: { url?: string }; medium?: { url?: string } };
      };
    }[];
  }>(
    `playlistItems?part=snippet&playlistId=${encodeURIComponent(playlistId)}&maxResults=40`,
    token
  );

  return (data.items || [])
    .filter(
      (item) =>
        Boolean(item.snippet?.resourceId?.videoId) &&
        item.snippet?.title !== 'Private video' &&
        item.snippet?.title !== 'Deleted video'
    )
    .map((item) => {
      const vid = item.snippet!.resourceId!.videoId!;
      return {
        id: `yt-${vid}`,
        source: 'youtube',
        catalog: 'youtube',
        youtubeId: vid,
        title: item.snippet?.title || 'YouTube Video',
        artist:
          item.snippet?.videoOwnerChannelTitle || item.snippet?.channelTitle || 'YouTube',
        album: 'YouTube Pleylist',
        duration: 0,
        artwork:
          item.snippet?.thumbnails?.high?.url ||
          item.snippet?.thumbnails?.medium?.url ||
          `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
        isFullLength: true,
        addedAt: Date.now(),
      };
    });
}

export async function fetchMyYouTubeSubscriptions(
  token: string
): Promise<YouTubeSubscription[]> {
  const data = await ytApiFetch<{
    items?: {
      snippet?: {
        title?: string;
        description?: string;
        resourceId?: { channelId?: string };
        thumbnails?: { medium?: { url?: string }; default?: { url?: string } };
      };
    }[];
  }>('subscriptions?part=snippet&mine=true&maxResults=30&order=relevance', token);

  return (data.items || [])
    .filter((item) => Boolean(item.snippet?.resourceId?.channelId))
    .map((item) => ({
      channelId: item.snippet!.resourceId!.channelId!,
      title: item.snippet?.title || 'Kanal',
      description: item.snippet?.description,
      thumbnail:
        item.snippet?.thumbnails?.medium?.url || item.snippet?.thumbnails?.default?.url,
    }));
}

export async function fetchChannelLatestVideos(
  channelId: string,
  token: string
): Promise<UnifiedTrack[]> {
  const data = await ytApiFetch<{
    items?: {
      id?: { videoId?: string };
      snippet?: {
        title?: string;
        channelTitle?: string;
        thumbnails?: { high?: { url?: string }; medium?: { url?: string } };
      };
    }[];
  }>(
    `search?part=snippet&channelId=${encodeURIComponent(
      channelId
    )}&type=video&order=date&maxResults=16`,
    token
  );

  return (data.items || [])
    .filter((i) => Boolean(i.id?.videoId))
    .map((i) => {
      const vid = i.id!.videoId!;
      return {
        id: `yt-${vid}`,
        source: 'youtube',
        catalog: 'youtube',
        youtubeId: vid,
        title: i.snippet?.title || 'Video',
        artist: i.snippet?.channelTitle || 'YouTube',
        album: 'Obuna kanali',
        duration: 0,
        artwork:
          i.snippet?.thumbnails?.high?.url ||
          i.snippet?.thumbnails?.medium?.url ||
          `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
        isFullLength: true,
        addedAt: Date.now(),
      };
    });
}

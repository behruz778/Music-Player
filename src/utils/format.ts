import { MediaSource, UnifiedTrack } from '../types/media';

export const ASSETS = {
  heroStudio: '/src/assets/images/hero_sado_studio_1796886667130.jpg',
  tashkentNights: '/src/assets/images/cover_tashkent_nights_1796886670653.jpg',
  silkAcoustic: '/src/assets/images/cover_silk_acoustic_1796886670253.jpg',
  electronicPulse: '/src/assets/images/cover_electronic_pulse_1796886677571.jpg',
  chillLofi: '/src/assets/images/cover_chill_lofi_1796886677748.jpg',
} as const;

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getUzbekGreeting(): string {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'Xayrli tong';
  if (hour >= 12 && hour < 18) return 'Xayrli kun';
  return 'Xayrli kech';
}

export function getSourceLabel(source: MediaSource): string {
  switch (source) {
    case 'local':
      return 'Mahalliy';
    case 'online':
      return 'Onlayn';
    case 'youtube':
      return 'YouTube';
  }
}

export function getCatalogLabel(track: UnifiedTrack): string {
  if (track.source === 'local') return 'Mahalliy';
  switch (track.catalog) {
    case 'audius':
      return 'Audius To‘liq';
    case 'spotify':
      return 'Spotify baza';
    case 'deezer':
      return 'Spotify baza';
    case 'uzbek':
      return 'O‘zbek xit';
    case 'youtube':
      return 'YouTube';
    default:
      return getSourceLabel(track.source);
  }
}

export function extractYouTubeId(input: string): string | null {
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/|music\.youtube\.com\/watch\?v=)([a-zA-Z0-9_-]{11})/,
    /[?&]v=([a-zA-Z0-9_-]{11})/,
  ];
  for (const regex of patterns) {
    const match = trimmed.match(regex);
    if (match?.[1]) return match[1];
  }
  return null;
}

export function sanitizeFilename(name: string): string {
  return name.replace(/[<>:"/\\|?*]+/g, '').trim() || 'sado-trek';
}

export function parseAudioFilename(filename: string): { title: string; artist: string } {
  const withoutExt = filename.replace(/\.[^/.]+$/, '').replace(/_/g, ' ').trim();
  const dashSplit = withoutExt.split(/\s+[-–—]\s+/);
  if (dashSplit.length >= 2) {
    return {
      artist: dashSplit[0].trim() || 'Mahalliy ijrochi',
      title: dashSplit.slice(1).join(' - ').trim() || withoutExt,
    };
  }
  return {
    title: withoutExt || 'Nomsiz trek',
    artist: 'Mahalliy ijrochi',
  };
}

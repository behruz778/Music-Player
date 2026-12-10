import { UnifiedTrack } from '../types/media';
import { ASSETS, parseAudioFilename } from '../utils/format';

const DB_NAME = 'sado_unified_audio_db';
const DB_VERSION = 1;
const STORE_NAME = 'local_tracks';

interface LocalTrackRecord {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  artwork: string;
  fileSize: number;
  fileType: string;
  addedAt: number;
  blob: Blob;
}

const FALLBACK_COVERS = [
  ASSETS.tashkentNights,
  ASSETS.silkAcoustic,
  ASSETS.electronicPulse,
  ASSETS.chillLofi,
];

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB ochib bo'lmadi"));
  });
}

function extractAudioDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    const cleanup = () => {
      URL.revokeObjectURL(url);
    };
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
      cleanup();
      resolve(duration);
    };
    audio.onerror = () => {
      cleanup();
      resolve(0);
    };
    audio.src = url;
  });
}

export async function saveLocalAudioFiles(files: File[]): Promise<UnifiedTrack[]> {
  const validFiles = files.filter((file) => {
    const ext = file.name.toLowerCase();
    return (
      file.type.startsWith('audio/') ||
      ext.endsWith('.mp3') ||
      ext.endsWith('.wav') ||
      ext.endsWith('.m4a') ||
      ext.endsWith('.ogg') ||
      ext.endsWith('.flac') ||
      ext.endsWith('.aac')
    );
  });

  if (validFiles.length === 0) return [];

  const prepared: LocalTrackRecord[] = [];
  for (let i = 0; i < validFiles.length; i++) {
    const file = validFiles[i];
    const duration = await extractAudioDuration(file);
    const { title, artist } = parseAudioFilename(file.name);
    const id = `local-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const artwork = FALLBACK_COVERS[(Date.now() + i) % FALLBACK_COVERS.length];

    prepared.push({
      id,
      title,
      artist,
      album: 'Qurilmadagi audio',
      duration,
      artwork,
      fileSize: file.size,
      fileType: file.type || 'audio/mpeg',
      addedAt: Date.now() + i,
      blob: file,
    });
  }

  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    for (const record of prepared) {
      store.put(record);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Fayllarni saqlab bo'lmadi"));
  });

  return prepared.map((rec) => ({
    id: rec.id,
    source: 'local',
    title: rec.title,
    artist: rec.artist,
    album: rec.album,
    duration: rec.duration,
    artwork: rec.artwork,
    localFileId: rec.id,
    fileSize: rec.fileSize,
    fileType: rec.fileType,
    addedAt: rec.addedAt,
    isFullLength: true,
    isDownloadable: true,
  }));
}

export async function saveDownloadedBlobToLibrary(
  track: UnifiedTrack,
  blob: Blob,
  ext = 'mp3'
): Promise<UnifiedTrack> {
  const id = `offline-${track.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const duration =
    track.duration && track.duration > 0
      ? track.duration
      : await extractAudioDuration(new File([blob], `${id}.${ext}`, { type: blob.type || 'audio/mpeg' }));

  const record: LocalTrackRecord = {
    id,
    title: track.title,
    artist: track.artist,
    album: track.album || 'Yuklab olingan (MP3)',
    duration,
    artwork: track.artwork || FALLBACK_COVERS[Date.now() % FALLBACK_COVERS.length],
    fileSize: blob.size,
    fileType: blob.type || (ext === 'm4a' ? 'audio/mp4' : 'audio/mpeg'),
    addedAt: Date.now(),
    blob,
  };

  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Yuklab olingan faylni saqlab bo'lmadi"));
  });

  return {
    id: record.id,
    source: 'local',
    title: record.title,
    artist: record.artist,
    album: record.album,
    duration: record.duration,
    artwork: record.artwork,
    localFileId: record.id,
    fileSize: record.fileSize,
    fileType: record.fileType,
    addedAt: record.addedAt,
    isFullLength: true,
    isDownloadable: true,
  };
}

export async function getAllLocalTracks(): Promise<UnifiedTrack[]> {
  try {
    const db = await openDatabase();
    return await new Promise<UnifiedTrack[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const records = (req.result as LocalTrackRecord[]) || [];
        const tracks: UnifiedTrack[] = records
          .sort((a, b) => b.addedAt - a.addedAt)
          .map((rec) => ({
            id: rec.id,
            source: 'local',
            title: rec.title,
            artist: rec.artist,
            album: rec.album,
            duration: rec.duration,
            artwork: rec.artwork || ASSETS.tashkentNights,
            localFileId: rec.id,
            fileSize: rec.fileSize,
            fileType: rec.fileType,
            addedAt: rec.addedAt,
            isDownloadable: true,
          }));
        resolve(tracks);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function getLocalAudioBlob(id: string): Promise<Blob | null> {
  try {
    const db = await openDatabase();
    return await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(id);
      req.onsuccess = () => {
        const rec = req.result as LocalTrackRecord | undefined;
        resolve(rec?.blob ?? null);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function deleteLocalTrack(id: string): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

import { EqPresetId, EqualizerSettings } from '../types/media';

export const EQ_BAND_FREQUENCIES = [60, 230, 910, 3600, 14000] as const;
export const EQ_BAND_LABELS = ['60Hz', '230Hz', '910Hz', '3.6kHz', '14kHz'] as const;

export interface EqPresetDefinition {
  id: Exclude<EqPresetId, 'custom'>;
  label: string;
  bands: [number, number, number, number, number];
  reverb: number;
  bassBoost: number;
  preamp: number;
  spatial?: boolean;
}

export const EQ_PRESETS: EqPresetDefinition[] = [
  { id: 'flat', label: 'Flat', bands: [0, 0, 0, 0, 0], reverb: 0, bassBoost: 0, preamp: 1 },
  { id: 'bass_boost', label: 'Bass Boost', bands: [8, 5, 0, 1, 2], reverb: 0, bassBoost: 5, preamp: 1 },
  { id: 'hall', label: 'Hall', bands: [3, 2, 0, 3, 4], reverb: 0.45, bassBoost: 1, preamp: 1, spatial: true },
  { id: 'pop', label: 'Pop', bands: [-1, 3, 5, 3, -1], reverb: 0, bassBoost: 1, preamp: 1 },
  { id: 'rock', label: 'Rock', bands: [5, 3, -2, 4, 6], reverb: 0, bassBoost: 2, preamp: 1 },
  { id: 'jazz', label: 'Jazz', bands: [3, 2, -1, 3, 4], reverb: 0, bassBoost: 1, preamp: 1 },
  { id: 'hip_hop', label: 'Hip-Hop', bands: [7, 4, 0, 2, 4], reverb: 0, bassBoost: 4, preamp: 1 },
  { id: 'electronic_club', label: 'Electronic / Club', bands: [6, 4, 1, 4, 5], reverb: 0, bassBoost: 3.5, preamp: 1.05 },
  { id: 'vocal', label: 'Vocal', bands: [-2, 1, 6, 4, 1], reverb: 0, bassBoost: 0, preamp: 1.05 },
  { id: 'classical', label: 'Classical', bands: [4, 2, -1, 3, 5], reverb: 0, bassBoost: 0.5, preamp: 1 },
];

const EQ_STORAGE_KEY = 'sado_equalizer_v1';

const VALID_PRESET_IDS = new Set<EqPresetId>([
  'flat',
  'bass_boost',
  'hall',
  'pop',
  'rock',
  'jazz',
  'hip_hop',
  'electronic_club',
  'vocal',
  'classical',
  'custom',
]);

export const DEFAULT_EQ_SETTINGS: EqualizerSettings = {
  enabled: false,
  preset: 'flat',
  bands: [0, 0, 0, 0, 0],
  reverb: 0,
  bassBoost: 0,
  preamp: 1,
};

/**
 * Returns true ONLY when the user has actively enabled custom EQ / spatial processing.
 * Keeping <audio> detached from AudioContext when false prevents iOS Safari/PWA from
 * suspending playback when the screen locks.
 */
export function isEqualizerProcessingActive(settings: EqualizerSettings): boolean {
  if (!settings.enabled) return false;
  const hasBandGain = settings.bands.some((db) => Math.abs(db) > 0.05);
  const hasBass = (settings.bassBoost ?? 0) > 0.05;
  const hasReverb = (settings.reverb ?? 0) > 0.01;
  const hasPreamp = Math.abs((settings.preamp ?? 1) - 1) > 0.01;
  return hasBandGain || hasBass || hasReverb || hasPreamp;
}

function normalizePresetId(raw: unknown): EqPresetId {
  if (raw === 'electronic' || raw === 'club') {
    return 'electronic_club';
  }
  if (typeof raw === 'string' && VALID_PRESET_IDS.has(raw as EqPresetId)) {
    return raw as EqPresetId;
  }
  return 'flat';
}

export function loadEqualizerSettings(): EqualizerSettings {
  try {
    const raw = localStorage.getItem(EQ_STORAGE_KEY);
    if (!raw) return DEFAULT_EQ_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<EqualizerSettings> & { preset?: string };
    const bands: [number, number, number, number, number] =
      Array.isArray(parsed.bands) && parsed.bands.length === 5
        ? [
            clamp(Number(parsed.bands[0]) || 0, -12, 12),
            clamp(Number(parsed.bands[1]) || 0, -12, 12),
            clamp(Number(parsed.bands[2]) || 0, -12, 12),
            clamp(Number(parsed.bands[3]) || 0, -12, 12),
            clamp(Number(parsed.bands[4]) || 0, -12, 12),
          ]
        : [0, 0, 0, 0, 0];

    const preset = normalizePresetId(parsed.preset);
    const defaultReverb = preset === 'hall' ? 0.45 : 0;

    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : false,
      preset,
      bands,
      reverb: clamp(
        typeof parsed.reverb === 'number' && Number.isFinite(parsed.reverb)
          ? parsed.reverb
          : defaultReverb,
        0,
        1
      ),
      bassBoost: clamp(Number(parsed.bassBoost) || 0, 0, 12),
      preamp: clamp(Number(parsed.preamp) || 1, 0.5, 1.5),
    };
  } catch {
    return DEFAULT_EQ_SETTINGS;
  }
}

export function saveEqualizerSettings(settings: EqualizerSettings): void {
  try {
    localStorage.setItem(EQ_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota
  }
}

export function getPresetLabel(presetId: EqPresetId): string {
  if (presetId === 'custom') return 'Maxsus';
  return EQ_PRESETS.find((p) => p.id === presetId)?.label || 'Flat';
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Wraps eligible external HTTPS audio URLs through our same-origin `/api/music/stream` proxy
 * so Web Audio API `MediaElementAudioSourceNode` processes the audio cleanly without CORS silence.
 * Local `blob:` / `data:` / same-origin URLs pass through untouched.
 */
export function getEqCompatibleStreamUrl(rawUrl: string): string {
  if (!rawUrl) return rawUrl;
  if (
    rawUrl.startsWith('blob:') ||
    rawUrl.startsWith('data:') ||
    rawUrl.startsWith('/') ||
    (typeof window !== 'undefined' && rawUrl.startsWith(window.location.origin))
  ) {
    return rawUrl;
  }

  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return rawUrl;
    const host = parsed.hostname.toLowerCase();
    const proxyableSuffixes = [
      'audius.co',
      'audius.org',
      'saavncdn.com',
      'mzstatic.com',
      'itunes.apple.com',
      'dzcdn.net',
      'jamendo.com',
      'archive.org',
    ];
    const shouldProxy = proxyableSuffixes.some((s) => host === s || host.endsWith(`.${s}`));
    if (shouldProxy) {
      return `/api/music/stream?url=${encodeURIComponent(rawUrl)}`;
    }
  } catch {
    // ignore malformed URL
  }
  return rawUrl;
}

class SadoEqualizerEngine {
  private ctx: AudioContext | null = null;
  private sourceNode: MediaElementAudioSourceNode | null = null;
  private connectedEl: HTMLAudioElement | null = null;
  private bassFilter: BiquadFilterNode | null = null;
  private bandFilters: BiquadFilterNode[] = [];
  private preampGain: GainNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private reverbFeedbackGain: GainNode | null = null;
  private currentSettings: EqualizerSettings = loadEqualizerSettings();
  private visibilityBound = false;

  private ensureVisibilityResumeListener(): void {
    if (this.visibilityBound || typeof document === 'undefined') return;
    this.visibilityBound = true;
    document.addEventListener('visibilitychange', () => {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    });
  }

  public attachToAudioElement(audioEl: HTMLAudioElement): boolean {
    if (typeof window === 'undefined') return false;
    if (this.connectedEl === audioEl && this.ctx && this.sourceNode) {
      return true;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;

    try {
      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.ctx.onstatechange = () => {
          if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
          }
        };
        this.ensureVisibilityResumeListener();
      }

      if (!this.sourceNode || this.connectedEl !== audioEl) {
        this.sourceNode = this.ctx.createMediaElementSource(audioEl);
        this.connectedEl = audioEl;

        // Low-shelf bass boost filter at 80Hz
        this.bassFilter = this.ctx.createBiquadFilter();
        this.bassFilter.type = 'lowshelf';
        this.bassFilter.frequency.value = 80;
        this.bassFilter.gain.value = 0;

        // 5-band graphic EQ chain (60Hz, 230Hz, 910Hz, 3.6kHz, 14kHz)
        this.bandFilters = EQ_BAND_FREQUENCIES.map((freq, idx) => {
          const filter = this.ctx!.createBiquadFilter();
          if (idx === 0) {
            filter.type = 'lowshelf';
          } else if (idx === EQ_BAND_FREQUENCIES.length - 1) {
            filter.type = 'highshelf';
          } else {
            filter.type = 'peaking';
            filter.Q.value = 1.35;
          }
          filter.frequency.value = freq;
          filter.gain.value = 0;
          return filter;
        });

        // Preamp / master gain node
        this.preampGain = this.ctx.createGain();
        this.preampGain.gain.value = 1;

        // Parallel dry bus
        this.dryGain = this.ctx.createGain();
        this.dryGain.gain.value = 1;

        // Subtle concert-hall spatial DelayNode reflection network (dual-tap damped loop)
        const preDelay = this.ctx.createDelay(0.2);
        preDelay.delayTime.value = 0.028;

        const delayTapA = this.ctx.createDelay(0.2);
        delayTapA.delayTime.value = 0.042;

        const delayTapB = this.ctx.createDelay(0.2);
        delayTapB.delayTime.value = 0.063;

        const tapAGain = this.ctx.createGain();
        tapAGain.gain.value = 0.55;

        const tapBGain = this.ctx.createGain();
        tapBGain.gain.value = 0.45;

        const dampingFilter = this.ctx.createBiquadFilter();
        dampingFilter.type = 'lowpass';
        dampingFilter.frequency.value = 3200;
        dampingFilter.Q.value = 0.7;

        this.reverbFeedbackGain = this.ctx.createGain();
        this.reverbFeedbackGain.gain.value = 0;

        this.wetGain = this.ctx.createGain();
        this.wetGain.gain.value = 0;

        // Wire main serial chain: source -> bassBoost -> 5 bands -> preamp
        let node: AudioNode = this.sourceNode;
        node.connect(this.bassFilter);
        node = this.bassFilter;

        for (const band of this.bandFilters) {
          node.connect(band);
          node = band;
        }

        node.connect(this.preampGain);

        // Dry output
        this.preampGain.connect(this.dryGain);
        this.dryGain.connect(this.ctx.destination);

        // Parallel spatial Hall reverb send
        this.preampGain.connect(preDelay);
        preDelay.connect(delayTapA);
        preDelay.connect(delayTapB);
        delayTapA.connect(tapAGain);
        delayTapB.connect(tapBGain);
        tapAGain.connect(dampingFilter);
        tapBGain.connect(dampingFilter);
        dampingFilter.connect(this.reverbFeedbackGain);
        this.reverbFeedbackGain.connect(preDelay);
        dampingFilter.connect(this.wetGain);
        this.wetGain.connect(this.ctx.destination);
      }

      this.applySettings(this.currentSettings);
      return true;
    } catch {
      return false;
    }
  }

  public async resume(): Promise<void> {
    if (this.ctx && this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        // user gesture may still be pending
      }
    }
  }

  public applySettings(settings: EqualizerSettings): void {
    this.currentSettings = settings;
    if (!this.ctx || !this.bassFilter || !this.preampGain || this.bandFilters.length !== 5) {
      return;
    }

    const now = this.ctx.currentTime;
    const ramp = 0.04; // smooth 40ms parameter ramp prevents zipper noise

    if (!settings.enabled) {
      this.bassFilter.gain.setTargetAtTime(0, now, ramp);
      for (const band of this.bandFilters) {
        band.gain.setTargetAtTime(0, now, ramp);
      }
      this.preampGain.gain.setTargetAtTime(1, now, ramp);
      this.dryGain?.gain.setTargetAtTime(1, now, ramp);
      this.wetGain?.gain.setTargetAtTime(0, now, ramp);
      this.reverbFeedbackGain?.gain.setTargetAtTime(0, now, ramp);
      return;
    }

    this.bassFilter.gain.setTargetAtTime(clamp(settings.bassBoost, 0, 12), now, ramp);
    this.bandFilters.forEach((filter, idx) => {
      const gainVal = clamp(settings.bands[idx] ?? 0, -12, 12);
      filter.gain.setTargetAtTime(gainVal, now, ramp);
    });
    this.preampGain.gain.setTargetAtTime(clamp(settings.preamp, 0.5, 1.5), now, ramp);

    const reverbAmount = clamp(settings.reverb ?? 0, 0, 1);
    if (reverbAmount <= 0.005) {
      this.dryGain?.gain.setTargetAtTime(1, now, ramp);
      this.wetGain?.gain.setTargetAtTime(0, now, ramp);
      this.reverbFeedbackGain?.gain.setTargetAtTime(0, now, ramp);
    } else {
      // Musical concert-hall spatial blend (capped safely below feedback oscillation)
      this.dryGain?.gain.setTargetAtTime(1 - reverbAmount * 0.14, now, ramp);
      this.wetGain?.gain.setTargetAtTime(reverbAmount * 0.42, now, ramp);
      this.reverbFeedbackGain?.gain.setTargetAtTime(0.18 + reverbAmount * 0.22, now, ramp);
    }
  }

  public isAttached(): boolean {
    return Boolean(this.ctx && this.sourceNode);
  }
}

export const equalizerEngine = new SadoEqualizerEngine();

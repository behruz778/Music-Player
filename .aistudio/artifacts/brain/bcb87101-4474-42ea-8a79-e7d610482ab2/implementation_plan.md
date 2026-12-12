# Sado: On-Demand Equalizer & Uninterrupted Background Playback Plan

Upgrades **Sado** with a strictly closed-by-default **Liquid Glass Equalizer** sheet powered by a 5-band Web Audio API filter and spatial reverb engine (with 10 exact presets), alongside hardened **lock-screen & background playback** for both local audio and YouTube video plus an optional **Keep Screen Awake** toggle.

> [!IMPORTANT]
> **Confirmed Product Decisions**
> - **Equalizer Navigation Behavior**: Tapping the Equalizer button anywhere (Bottom Nav, Desktop Sidebar, Header, Mini-Player, or Now Playing) opens the **Liquid Glass Equalizer sheet directly over the current screen**, preserving scroll position and active tabs instead of navigating to a separate page.
> - **Hall Preset & Spatial Reverb Control**: Selecting **Hall** automatically activates a subtle concert-hall reverb/echo mix (`45%`), and users also get a dedicated **manual Reverb slider** (`0%–100%`) to fine-tune spatial ambience on any preset.
> - **Keep Screen Awake (`navigator.wakeLock`)**: Holds the screen wake lock **only while audio or video is actively playing** and the toggle is enabled in Settings; automatically releases on pause, stop, or toggle-off, and cleanly re-acquires when returning to the app during active playback.

---

## 1. Overview & Core Concept

This upgrade strengthens two core pillars of a daily-driver music and video player:

1. **Zero-Clutter On-Demand Sound Sculpting**:
   - The Equalizer is strictly hidden by default (`isEqOpen = false`) and never rendered inline on the Music Library or YouTube feed.
   - Users summon it on demand from any screen as a tactile Liquid Glass overlay, adjust 5 frequency bands (`60Hz`, `230Hz`, `910Hz`, `3.6kHz`, `14kHz`) or tap any of **10 curated acoustic presets**, feel instant audio feedback via Web Audio API, and dismiss it seamlessly back to their exact browsing state.
2. **Uninterrupted Background & Lock-Screen Continuity**:
   - Local audio tracks and YouTube playback stay alive across screen locks, app switches, and minimized browser tabs through a persistent root media controller, full `navigator.mediaSession` lock-screen metadata and transport actions, a silent audio keep-alive channel tied to active YouTube playback, involuntary-suspension recovery, and optional playback-scoped screen wake lock.

---

## 2. User Experience & Visual Design

### Aesthetic & Liquid Glass Craft
- **Palette & Surfaces**: Continues Sado's OLED dark base (`#0A0A0C` to `#121215`), crisp white typography, warm amber (`#FF9F0A`) accents for active audio controls, and Liquid Glass surfaces (`rgba(28, 28, 32, 0.58)` with `backdrop-filter: blur(28px) saturate(190%)`, luminous top specular highlight, and `1px solid rgba(255, 255, 255, 0.16)` rim) strictly scoped to floating overlays and bars.
- **Responsive Presentation**:
  - **Mobile (`< 768px`)**: Slide-up **Liquid Glass Bottom Sheet** (`rounded-t-3xl`) with an interactive top drag handle (supports swipe-down gesture to dismiss), dark frosted backdrop click-to-close, safe-area bottom padding, and an explicit `44x44px` Close (`X`) button in the top-right header.
  - **Desktop & Tablet (`>= 768px`)**: Centered **Liquid Glass Modal** (`max-w-2xl rounded-3xl`) with smooth scale/fade entrance, backdrop click-to-close, `Escape` key dismissal, and an explicit Close (`X`) button.
- **Touch Ergonomics**: All preset chips, Master EQ ON/OFF switch, Reset button, Close button, and slider handles maintain generous `>= 44px` touch targets for comfortable one-handed thumb operation.

### Equalizer Sheet Flow & Controls
- **Header Row**: Title, Master **EQ ON/OFF** pill switch (visually dims curves and true-bypasses audio when OFF), **Reset** button (snaps to Flat with 0% reverb), and **Close (`X`)** button.
- **Live Animated Frequency Curve**: Smooth SVG spline reflecting the 5 frequency bands in real time, glowing warm amber when enabled and neutral muted slate when bypassed.
- **10 Clickable Presets Grid**: One-tap selection smoothly animates all 5 vertical band sliders and updates Web Audio gains immediately:
  - **Flat** `[0, 0, 0, 0, 0]`
  - **Bass Boost** `[+8, +5, 0, +1, +2]`
  - **Hall** `[+3, +2, 0, +3, +4]` *(activates subtle concert-hall reverb)*
  - **Pop** `[-1, +3, +5, +3, -1]`
  - **Rock** `[+5, +3, -2, +4, +6]`
  - **Jazz** `[+3, +2, -1, +3, +4]`
  - **Hip-Hop** `[+7, +4, 0, +2, +4]`
  - **Electronic / Club** `[+6, +4, +1, +4, +5]`
  - **Vocal** `[-2, +1, +6, +4, +1]`
  - **Classical** `[+4, +2, -1, +3, +5]`
- **5-Band Vertical Sliders**: `60Hz`, `230Hz`, `910Hz`, `3.6kHz`, `14kHz` (`-12dB` to `+12dB`) with smooth animated track fills and live dB readouts. Moving any slider manually transitions the active badge to **Custom**.
- **Spatial & Dynamics Strip**:
  - **Hall / Reverb Slider** (`0%–100%`) with subtle acoustic space indicator.
  - **Bass Boost** and **Preamp** fine-tune sliders.
  - Compact **Sleep Timer** quick-select strip so users keep full audio session controls in one cohesive overlay.
- **Settings Screen Addition**: New **"Ekranni uyg‘oq saqlash" (Keep Screen Awake)** toggle with clear Uzbek helper text noting it only holds the screen awake while media is actively playing (and graceful fallback note on browsers without Wake Lock support).

### Entry Points (Zero Inline Rendering)
- Floating Mobile Bottom Dock & Desktop Sidebar **EQ** button (opens sheet over active screen).
- Header **EQ** quick button in Music Library and YouTube views.
- **Now Playing** full-screen overlay & desktop mini-player **EQ** shortcut.
- Strictly **never** rendered inline inside Music Library or YouTube feeds.

---

## 3. Key Product Decisions & Trade-Offs

- **Overlay Sheet vs. Full-Page EQ Route**: Making Equalizer a global overlay rather than a separate navigation tab lets users tweak bass, vocals, or Hall reverb while watching a YouTube video or scrolling their Music Library without losing playback context or scroll position.
- **Feedback-Damped Dual-Tap Delay vs. Heavy Impulse Convolver**: Using a lightweight `DelayNode` stereo/dual-tap reflection network with a lowpass damping filter and capped feedback (`<= 0.42`) produces a warm, musical concert-hall sheen with zero network asset downloads, instant real-time slider response, and negligible mobile CPU/battery overhead.
- **True Bypass When EQ is OFF**: Rather than disconnecting audio nodes (which can cause audible clicks or drop stream routing on mobile Safari/Chrome), toggling EQ OFF ramps all 5 filter gains and bass boost to `0dB`, preamp to `1.0`, and spatial wet mix to `0.0` over `40ms` via `setTargetAtTime`.
- **Safe Legacy Preset Migration**: Any previously saved Equalizer state in `localStorage` (such as earlier `'electronic'` or `'club'` IDs or missing `reverb` values) is automatically normalized to the updated 10-preset schema on startup without resetting user preferences.
- **Browser Background Limitations Honored Gracefully**: Mobile OSes can still aggressively suspend cross-origin YouTube iframes on deep screen lock; pairing `playsinline: 1` + `enablejsapi: 1`, the silent looping `<audio>` Media Session anchor, involuntary-pause auto-resume listeners, and existing native audio background handoff provides maximum resilience across iOS Safari, Android Chrome, and installed PWAs.

---

## 4. Technical Architecture & Data Strategy

### Web Audio API 5-Band + Spatial Reverb Graph
All local/streamed `<audio>` playback routes through a single persistent `AudioContext` graph with smooth `40ms` parameter ramping (`setTargetAtTime`) to eliminate zipper noise when switching presets or dragging sliders:

```
Persistent <audio playsInline preload="auto">
  │
  ▼
MediaElementAudioSourceNode
  │
  ▼
LowShelf Bass Boost ──► 5x BiquadFilterNode (60Hz · 230Hz · 910Hz · 3.6kHz · 14kHz)
  │
  ▼
Preamp GainNode
  ├──────────────────────────────────────────► Dry GainNode (1.0) ───────────┐
  │                                                                          │
  └─► Pre-Delay (28ms)                                                       ├─► AudioDestination
        ├──► Delay Tap L (42ms) ──┐                                          │
        ├──► Delay Tap R (63ms) ──┼──► Lowpass Damping (3.2kHz) ──► Wet Gain ┘
        └──◄── Feedback Gain (capped ≤ 0.40, prevents oscillation) ◄──┘
```

### Background Playback, Media Session & Wake Lock Lifecycle
A single root media controller owns the persistent `<audio>` element, the persistent YouTube IFrame (`playsinline: 1`, `enablejsapi: 1`), the silent keep-alive `<audio loop>` channel, `navigator.mediaSession`, and the `WakeLockSentinel`:

```
User / Lock-Screen / Headset Action
  │
  ▼
Root Unified Media Controller (never pauses on visibilitychange)
  ├── Local / Online Audio ──► Persistent <audio playsInline preload="auto">
  │                            + Auto-resume AudioContext on gesture/play
  │
  ├── YouTube Playback ──────► Persistent YouTube IFrame (playsinline=1, enablejsapi=1)
  │                            + Silent <audio loop> Keep-Alive Anchor
  │                            + Auto-Resume Listener on involuntary screen-lock pause
  │
  ├── Media Session API ─────► Live MediaMetadata (title, artist, artwork)
  │                            + playbackState ('playing' | 'paused') + PositionState
  │                            + Handlers: play, pause, previoustrack, nexttrack, seekto
  │
  └── Screen Wake Lock ──────► Acquire ONLY when: keepScreenAwake && isPlaying && !hidden
                               Release on: pause | stop | toggle OFF | unmount
                               Re-acquire on: visibilitychange (returning while playing)
```

### State & Persistence Strategy
- **Overlay State**: `isEqOpen` lives in root media context, initialized strictly to `false` on every app load (never persisted open).
- **Equalizer Persistence (`localStorage`)**: Saves `enabled`, `preset` (one of the 10 preset IDs or `custom`), `bands` (5 dB values), `reverb` (`0.0–1.0`), `bassBoost`, and `preamp`, with safe schema validation and fallback defaults.
- **Settings Persistence (`localStorage`)**: Adds `keepScreenAwake` (default `false`) alongside existing audio and background playback preferences.

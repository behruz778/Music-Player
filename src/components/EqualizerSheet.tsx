import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AudioLines,
  Moon,
  Power,
  RotateCcw,
  Sliders,
  Sparkles,
  Volume2,
  Waves,
  X,
} from 'lucide-react';
import { useUnifiedPlayer } from '../context/UnifiedPlayerContext';
import {
  EQ_BAND_LABELS,
  EQ_PRESETS,
  getPresetLabel,
} from '../services/equalizerEngine';
import { SleepTimerMode } from '../types/media';
import { formatTime } from '../utils/format';

const SLEEP_OPTIONS: { id: SleepTimerMode; short: string }[] = [
  { id: 'off', short: 'Yo‘q' },
  { id: '5', short: '5 daq' },
  { id: '15', short: '15 daq' },
  { id: '30', short: '30 daq' },
  { id: '60', short: '60 daq' },
  { id: 'end_of_track', short: 'Oxirida' },
];

export const EqualizerSheet: React.FC = () => {
  const {
    isEqOpen,
    setIsEqOpen,
    eqSettings,
    updateEqSettings,
    setEqBandGain,
    applyEqPreset,
    resetEq,
    sleepTimerMode,
    sleepTimerRemainingSec,
    setSleepTimer,
    currentTrack,
    activeEngine,
    isPlaying,
  } = useUnifiedPlayer();

  // Touch swipe-down dismissal state for mobile bottom sheet drag handle
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDraggingSheet, setIsDraggingSheet] = useState(false);
  const dragStartYRef = useRef<number | null>(null);

  // Close cleanly on Escape key
  useEffect(() => {
    if (!isEqOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setIsEqOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isEqOpen, setIsEqOpen]);

  // Reset drag offset whenever sheet opens/closes
  useEffect(() => {
    if (!isEqOpen) {
      setDragOffsetY(0);
      setIsDraggingSheet(false);
      dragStartYRef.current = null;
    }
  }, [isEqOpen]);

  // Compute smooth SVG cubic spline path for live frequency response curve
  const { curvePath, fillPath, points } = useMemo(() => {
    const width = 500;
    const height = 112;
    const padX = 34;
    const stepX = (width - padX * 2) / 4;

    const pts = eqSettings.bands.map((db, idx) => {
      const effectiveDb = eqSettings.enabled
        ? Math.max(-12, Math.min(12, db + (idx === 0 ? eqSettings.bassBoost * 0.35 : 0)))
        : 0;
      const x = padX + idx * stepX;
      const y = height / 2 - (effectiveDb / 12) * (height / 2 - 14);
      return { x, y };
    });

    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const curr = pts[i];
      const next = pts[i + 1];
      const midX = (curr.x + next.x) / 2;
      d += ` C ${midX} ${curr.y}, ${midX} ${next.y}, ${next.x} ${next.y}`;
    }

    const fill = `${d} L ${pts[pts.length - 1].x} ${height} L ${pts[0].x} ${height} Z`;
    return { curvePath: d, fillPath: fill, points: pts };
  }, [eqSettings.bands, eqSettings.bassBoost, eqSettings.enabled]);

  // Strictly closed/hidden by default when isEqOpen === false
  if (!isEqOpen) return null;

  const handleDragPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStartYRef.current = e.clientY;
    setIsDraggingSheet(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleDragPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    const delta = Math.max(0, e.clientY - dragStartYRef.current);
    setDragOffsetY(delta);
  };

  const handleDragPointerEnd = () => {
    if (dragStartYRef.current === null) return;
    const shouldClose = dragOffsetY > 90;
    dragStartYRef.current = null;
    setIsDraggingSheet(false);
    setDragOffsetY(0);
    if (shouldClose) {
      setIsEqOpen(false);
    }
  };

  const reverbPct = Math.round((eqSettings.reverb ?? 0) * 100);
  const activePresetLabel = getPresetLabel(eqSettings.preset);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end md:items-center justify-center md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Ekvalayzer"
    >
      {/* Frosted Backdrop — Click to Close */}
      <div
        onClick={() => setIsEqOpen(false)}
        className="absolute inset-0 bg-black/68 backdrop-blur-sm animate-backdrop-fade cursor-pointer"
        aria-hidden="true"
      />

      {/* Liquid Glass Bottom Sheet (Mobile) / Centered Modal (Desktop) */}
      <div
        className="relative z-10 w-full md:max-w-2xl max-h-[90dvh] md:max-h-[86dvh] rounded-t-3xl md:rounded-3xl liquid-glass-strong flex flex-col overflow-hidden animate-sheet-up md:animate-spring-in pb-safe"
        style={
          dragOffsetY > 0
            ? {
                transform: `translateY(${dragOffsetY}px)`,
                transition: isDraggingSheet ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
              }
            : undefined
        }
      >
        {/* Top Drag Handle (Mobile Swipe-Down to Dismiss) */}
        <div
          onPointerDown={handleDragPointerDown}
          onPointerMove={handleDragPointerMove}
          onPointerUp={handleDragPointerEnd}
          onPointerCancel={handleDragPointerEnd}
          className="md:hidden shrink-0 pt-3 pb-1.5 flex items-center justify-center touch-none cursor-grab active:cursor-grabbing"
          aria-label="Yopish uchun pastga torting"
        >
          <span className="w-11 h-1.5 rounded-full bg-white/25" />
        </div>

        {/* Sticky Sheet Header */}
        <header className="shrink-0 px-4 sm:px-6 pt-2 md:pt-5 pb-3.5 border-b border-white/[0.08] flex items-center justify-between gap-2.5">
          <div className="min-w-0 flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#FF9F0A]/15 border border-[#FF9F0A]/30 text-[#FF9F0A] flex items-center justify-center shrink-0">
              <Sliders size={18} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-extrabold font-display text-white tracking-tight truncate">
                  Ekvalayzer
                </h2>
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                    eqSettings.enabled
                      ? 'bg-[#FF9F0A]/15 border-[#FF9F0A]/35 text-[#FF9F0A]'
                      : 'bg-white/[0.06] border-white/[0.1] text-neutral-400'
                  }`}
                >
                  {eqSettings.enabled ? activePresetLabel : 'Bypass'}
                </span>
              </div>
              <p className="text-[11px] text-neutral-400 truncate">
                5-polosali Web Audio API · 10 ta rejim va Hall akustikasi
              </p>
            </div>
          </div>

          {/* Right Header Controls: Master EQ Switch, Reset, Explicit Close (X) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={resetEq}
              className="h-10 px-3 rounded-full bg-white/[0.07] hover:bg-white/[0.13] border border-white/[0.1] text-xs font-semibold text-neutral-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Standart holatga qaytarish"
              aria-label="Ekvalayzerni tiklash"
            >
              <RotateCcw size={14} />
              <span className="hidden sm:inline">Tiklash</span>
            </button>

            <button
              type="button"
              onClick={() => updateEqSettings({ enabled: !eqSettings.enabled })}
              className={`h-10 px-3.5 rounded-full text-xs font-bold border inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                eqSettings.enabled
                  ? 'bg-[#FF9F0A] text-black border-[#FF9F0A] shadow-[0_6px_20px_rgba(255,159,10,0.36)]'
                  : 'bg-white/[0.06] text-neutral-300 border-white/[0.12] hover:bg-white/[0.12]'
              }`}
              aria-pressed={eqSettings.enabled}
              aria-label={eqSettings.enabled ? 'EQ o‘chirish' : 'EQ yoqish'}
            >
              <Power size={14} />
              <span>{eqSettings.enabled ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsEqOpen(false)}
              className="w-10 h-10 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.12] text-neutral-200 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Ekvalayzerni yopish"
              title="Yopish"
            >
              <X size={18} />
            </button>
          </div>
        </header>

        {/* Scrollable Sheet Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-5">
          {/* Helpful Note When YouTube IFrame Video Engine is Active */}
          {currentTrack && activeEngine === 'youtube' && (
            <div className="rounded-2xl bg-[#FF9F0A]/10 border border-[#FF9F0A]/25 px-3.5 py-2.5 text-xs text-[#FFD18A] flex items-center gap-2.5">
              <Activity size={15} className="shrink-0 text-[#FF9F0A]" />
              <p>
                Ekvalayzer barcha mahalliy MP3, onlayn musiqa va audio-rejimdagi treklar uchun real vaqtda ishlaydi.
              </p>
            </div>
          )}

          {/* 10 Clickable Popular Presets */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                10 ta mashhur rejim (Presets)
              </p>
              {eqSettings.enabled && reverbPct > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#FF9F0A]">
                  <AudioLines size={12} />
                  Hall Reverb: {reverbPct}%
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {EQ_PRESETS.map((preset) => {
                const isSelected = eqSettings.enabled && eqSettings.preset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyEqPreset(preset.id)}
                    className={`min-h-[44px] px-3 py-2 rounded-2xl text-xs font-semibold border flex items-center justify-center gap-1.5 text-center transition-all active:scale-[0.97] cursor-pointer ${
                      isSelected
                        ? 'bg-[#FF9F0A] text-black border-[#FF9F0A] shadow-[0_6px_20px_rgba(255,159,10,0.32)]'
                        : 'bg-white/[0.06] text-neutral-200 border-white/[0.09] hover:bg-white/[0.12]'
                    }`}
                  >
                    {preset.spatial && (
                      <AudioLines
                        size={13}
                        className={isSelected ? 'text-black shrink-0' : 'text-[#FF9F0A] shrink-0'}
                      />
                    )}
                    <span className="truncate">{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Live Frequency Response Curve + 5-Band Vertical Sliders */}
          <section className="rounded-3xl bg-[#0C0C0F]/90 border border-white/[0.08] p-3.5 sm:p-5 space-y-5">
            {/* Live SVG Frequency Spline */}
            <div className="relative rounded-2xl bg-[#070709] border border-white/[0.06] px-3 py-2.5 overflow-hidden">
              <div className="flex items-center justify-between text-[10px] font-mono text-neutral-500 mb-1">
                <span>+12 dB</span>
                <span className="text-neutral-300 font-sans font-semibold text-[11px] flex items-center gap-1.5">
                  <Waves size={12} className={eqSettings.enabled ? 'text-[#FF9F0A]' : 'text-neutral-500'} />
                  {eqSettings.enabled
                    ? isPlaying
                      ? 'Jonli chastota egri chizig‘i'
                      : 'Chastota egri chizig‘i'
                    : 'Bypass (To‘g‘ridan-to‘g‘ri ovoz)'}
                </span>
                <span>-12 dB</span>
              </div>

              <svg
                viewBox="0 0 500 112"
                className="w-full h-24 sm:h-28 overflow-visible"
                preserveAspectRatio="none"
              >
                <defs>
                  <linearGradient id="sadoEqSheetFill" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="0%"
                      stopColor="#FF9F0A"
                      stopOpacity={eqSettings.enabled ? '0.36' : '0.07'}
                    />
                    <stop offset="100%" stopColor="#FF9F0A" stopOpacity="0" />
                  </linearGradient>
                </defs>

                <line x1="14" y1="22" x2="486" y2="22" stroke="rgba(255,255,255,0.06)" strokeDasharray="3 4" />
                <line x1="14" y1="56" x2="486" y2="56" stroke="rgba(255,255,255,0.15)" />
                <line x1="14" y1="90" x2="486" y2="90" stroke="rgba(255,255,255,0.06)" strokeDasharray="3 4" />

                <path d={fillPath} fill="url(#sadoEqSheetFill)" className="transition-all duration-300 ease-out" />
                <path
                  d={curvePath}
                  fill="none"
                  stroke={eqSettings.enabled ? '#FF9F0A' : '#6B7280'}
                  strokeWidth="3"
                  strokeLinecap="round"
                  className="transition-all duration-300 ease-out"
                />
                {points.map((pt, idx) => (
                  <circle
                    key={idx}
                    cx={pt.x}
                    cy={pt.y}
                    r="5"
                    fill={eqSettings.enabled ? '#FF9F0A' : '#52525B'}
                    stroke="#070709"
                    strokeWidth="2.5"
                    className="transition-all duration-300 ease-out"
                  />
                ))}
              </svg>
            </div>

            {/* 5 Vertical Tactile Frequency Sliders */}
            <div className="grid grid-cols-5 gap-1.5 sm:gap-3 pt-1">
              {EQ_BAND_LABELS.map((label, idx) => {
                const val = eqSettings.bands[idx] ?? 0;
                const fillPct = ((val + 12) / 24) * 100;
                return (
                  <div key={label} className="flex flex-col items-center gap-2.5">
                    <span
                      className={`text-[11px] font-mono tabular-nums font-semibold px-1.5 py-0.5 rounded-full transition-colors ${
                        eqSettings.enabled && val !== 0
                          ? 'bg-[#FF9F0A]/15 text-[#FF9F0A]'
                          : 'text-neutral-400'
                      }`}
                    >
                      {val > 0 ? `+${val}` : val}
                    </span>

                    <div className="relative h-40 sm:h-44 w-11 flex items-center justify-center">
                      {/* Center 0dB marker */}
                      <span className="absolute w-5 h-[1px] bg-white/15 pointer-events-none" />

                      {/* Visual track */}
                      <div className="relative w-2 h-full rounded-full bg-white/[0.1] overflow-hidden pointer-events-none">
                        <div
                          className={`absolute inset-x-0 bottom-0 rounded-full transition-[height] duration-300 ease-out ${
                            eqSettings.enabled
                              ? 'bg-gradient-to-t from-[#FF9F0A]/55 to-[#FF9F0A]'
                              : 'bg-neutral-600'
                          }`}
                          style={{ height: `${fillPct}%` }}
                        />
                      </div>

                      {/* Visual thumb */}
                      <div
                        className={`absolute w-5 h-5 rounded-full border-2 pointer-events-none shadow-lg transition-[bottom] duration-300 ease-out ${
                          eqSettings.enabled
                            ? 'bg-white border-[#FF9F0A] shadow-[#FF9F0A]/40'
                            : 'bg-neutral-400 border-neutral-700'
                        }`}
                        style={{ bottom: `calc(${fillPct}% - 10px)` }}
                      />

                      {/* Native accessible vertical range input */}
                      <input
                        type="range"
                        min={-12}
                        max={12}
                        step={0.5}
                        value={val}
                        onChange={(e) => setEqBandGain(idx, Number(e.target.value))}
                        aria-label={`${label} chastota`}
                        className="absolute w-40 sm:w-44 h-11 -rotate-90 opacity-0 cursor-pointer"
                      />
                    </div>

                    <span className="text-[11px] sm:text-xs font-semibold text-neutral-300">
                      {label}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Spatial Hall Reverb + Bass Boost + Preamp Sliders */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Manual Hall / Spatial Reverb Slider */}
            <div className="rounded-2xl bg-[#0C0C0F]/90 border border-white/[0.08] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white flex items-center gap-1.5">
                  <AudioLines size={14} className="text-[#FF9F0A]" />
                  Hall Reverb
                </span>
                <span className="font-mono tabular-nums text-[#FF9F0A] font-bold">
                  {reverbPct}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={eqSettings.reverb ?? 0}
                onChange={(e) =>
                  updateEqSettings({
                    enabled: true,
                    preset: 'custom',
                    reverb: Number(e.target.value),
                  })
                }
                className="sado-range w-full"
                aria-label="Hall Reverb akustikasi"
              />
            </div>

            {/* Bass Boost (80Hz) */}
            <div className="rounded-2xl bg-[#0C0C0F]/90 border border-white/[0.08] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white flex items-center gap-1.5">
                  <Sparkles size={14} className="text-[#FF9F0A]" />
                  Bass Boost
                </span>
                <span className="font-mono tabular-nums text-[#FF9F0A] font-bold">
                  +{eqSettings.bassBoost.toFixed(1)} dB
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={12}
                step={0.5}
                value={eqSettings.bassBoost}
                onChange={(e) =>
                  updateEqSettings({
                    enabled: true,
                    preset: 'custom',
                    bassBoost: Number(e.target.value),
                  })
                }
                className="sado-range w-full"
                aria-label="Bass Boost"
              />
            </div>

            {/* Preamp */}
            <div className="rounded-2xl bg-[#0C0C0F]/90 border border-white/[0.08] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white flex items-center gap-1.5">
                  <Volume2 size={14} className="text-[#FF9F0A]" />
                  Preamp
                </span>
                <span className="font-mono tabular-nums text-[#FF9F0A] font-bold">
                  {Math.round(eqSettings.preamp * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={1.5}
                step={0.05}
                value={eqSettings.preamp}
                onChange={(e) =>
                  updateEqSettings({
                    enabled: true,
                    preset: 'custom',
                    preamp: Number(e.target.value),
                  })
                }
                className="sado-range w-full"
                aria-label="Preamp kuchaytirgich"
              />
            </div>
          </section>

          {/* Compact Sleep Timer Quick Strip */}
          <section className="rounded-2xl bg-[#0C0C0F]/90 border border-white/[0.08] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <Moon size={14} className="text-[#FF9F0A]" />
                <span>Uyqu taymeri</span>
              </div>
              {sleepTimerMode !== 'off' && (
                <span className="px-2.5 py-0.5 rounded-full bg-[#FF9F0A]/15 border border-[#FF9F0A]/30 text-[11px] font-mono font-bold text-[#FF9F0A]">
                  {sleepTimerMode === 'end_of_track'
                    ? 'Trek oxirida'
                    : formatTime(sleepTimerRemainingSec)}
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {SLEEP_OPTIONS.map((opt) => {
                const active = sleepTimerMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSleepTimer(opt.id)}
                    className={`min-h-[38px] px-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                      active
                        ? 'bg-[#FF9F0A] text-black border-[#FF9F0A]'
                        : 'bg-white/[0.05] text-neutral-300 border-white/[0.08] hover:bg-white/[0.11]'
                    }`}
                  >
                    {opt.short}
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

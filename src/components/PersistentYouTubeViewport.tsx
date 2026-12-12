import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Maximize2, Pause, Play, X } from 'lucide-react';
import { usePlayerState, usePlayerTime } from '../context/UnifiedPlayerContext';

const PiPProgressBar: React.FC = React.memo(() => {
  const { currentTime, duration } = usePlayerTime();
  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="absolute inset-x-0 bottom-0 h-[3px] bg-white/20 pointer-events-none">
      <div
        className="h-full bg-[#FF0033] transition-[width] duration-200"
        style={{ width: `${progressPct}%` }}
      />
    </div>
  );
});
PiPProgressBar.displayName = 'PiPProgressBar';

interface SlotRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PIP_WIDTH_MOBILE = 204;
const PIP_HEIGHT_MOBILE = 115;
const PIP_WIDTH_DESKTOP = 312;
const PIP_HEIGHT_DESKTOP = 176;

/**
 * Single persistent YouTube IFrame viewport that NEVER unmounts.
 * Smoothly positions itself into:
 *  1. Full Video Player View (`fullVideoSlotEl`) when `videoPlayerMode === 'full'`
 *  2. Floating Draggable Picture-in-Picture (PiP) corner window when `videoPlayerMode === 'pip'`
 *  3. Hidden 240x200 off-screen frame in audio-only / idle mode so audio never reloads.
 */
export const PersistentYouTubeViewport: React.FC = () => {
  const {
    currentTrack,
    activeEngine,
    isPlaying,
    videoPlayerMode,
    pipCorner,
    setPipCorner,
    restoreVideoFromPiP,
    closeVideoPlayer,
    togglePlay,
    showYouTubeVideo,
    isNowPlayingOpen,
    registerYouTubeHost,
    fullVideoSlotEl,
  } = usePlayerState();

  const [slotRect, setSlotRect] = useState<SlotRect | null>(null);
  const [viewportSize, setViewportSize] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 390,
    h: typeof window !== 'undefined' ? window.innerHeight : 844,
  }));

  // Drag state for PiP corner snapping
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const dragStartRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origLeft: number;
    origTop: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    const onResize = () => {
      setViewportSize({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const isDesktop = viewportSize.w >= 1024;
  const pipWidth = isDesktop ? PIP_WIDTH_DESKTOP : PIP_WIDTH_MOBILE;
  const pipHeight = isDesktop ? PIP_HEIGHT_DESKTOP : PIP_HEIGHT_MOBILE;

  const isVideoDockedFull =
    Boolean(currentTrack?.youtubeId) &&
    activeEngine === 'youtube' &&
    ((videoPlayerMode === 'full' && Boolean(fullVideoSlotEl)) ||
      (isNowPlayingOpen && showYouTubeVideo && Boolean(fullVideoSlotEl)));

  const isVideoPiP =
    Boolean(currentTrack?.youtubeId) &&
    activeEngine === 'youtube' &&
    videoPlayerMode === 'pip';

  useLayoutEffect(() => {
    if (!isVideoDockedFull || !fullVideoSlotEl) {
      setSlotRect(null);
      return;
    }

    const updateRect = () => {
      const rect = fullVideoSlotEl.getBoundingClientRect();
      if (rect.width > 10 && rect.height > 10) {
        setSlotRect({
          top: Math.round(rect.top),
          left: Math.round(rect.left),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        });
      }
    };

    updateRect();
    const ro = new ResizeObserver(updateRect);
    ro.observe(fullVideoSlotEl);
    window.addEventListener('resize', updateRect);
    window.addEventListener('scroll', updateRect, true);

    const rafId = requestAnimationFrame(updateRect);
    const tId = window.setTimeout(updateRect, 140);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(tId);
      ro.disconnect();
      window.removeEventListener('resize', updateRect);
      window.removeEventListener('scroll', updateRect, true);
    };
  }, [isVideoDockedFull, fullVideoSlotEl]);

  // Compute snapped PiP coordinates above the floating bottom dock
  const marginX = isDesktop ? 24 : 12;
  const bottomOffset = isDesktop ? 24 : 92; // Leaves generous room above floating bottom dock on mobile/tablet
  const leftEdge = isDesktop ? 276 : marginX;
  const rightEdge = Math.max(marginX, viewportSize.w - pipWidth - marginX);
  const defaultTop = Math.max(72, viewportSize.h - pipHeight - bottomOffset);
  const snappedLeft = pipCorner === 'bottom-left' ? leftEdge : rightEdge;

  const pipLeft = dragPos ? dragPos.x : snappedLeft;
  const pipTop = dragPos ? dragPos.y : defaultTop;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isVideoPiP) return;
    // Ignore button presses inside PiP overlay
    if ((e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origLeft: pipLeft,
      origTop: pipTop,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const ds = dragStartRef.current;
    if (!ds || ds.pointerId !== e.pointerId) return;
    const dx = e.clientX - ds.startX;
    const dy = e.clientY - ds.startY;
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
      ds.moved = true;
    }
    if (!ds.moved) return;

    const maxX = Math.max(8, viewportSize.w - pipWidth - 8);
    const maxY = Math.max(64, viewportSize.h - pipHeight - (isDesktop ? 16 : 84));
    const nextX = Math.max(8, Math.min(maxX, ds.origLeft + dx));
    const nextY = Math.max(64, Math.min(maxY, ds.origTop + dy));
    setDragPos({ x: nextX, y: nextY });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const ds = dragStartRef.current;
    if (!ds || ds.pointerId !== e.pointerId) return;
    dragStartRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    if (!ds.moved) {
      setDragPos(null);
      restoreVideoFromPiP();
      return;
    }

    const finalCenterX = (dragPos ? dragPos.x : snappedLeft) + pipWidth / 2;
    const midpoint = isDesktop ? 260 + (viewportSize.w - 260) / 2 : viewportSize.w / 2;
    setPipCorner(finalCenterX < midpoint ? 'bottom-left' : 'bottom-right');
    setDragPos(null);
  };

  let containerStyle: React.CSSProperties;
  let containerClass = 'overflow-hidden bg-black';

  if (isVideoDockedFull && slotRect) {
    containerStyle = {
      position: 'fixed',
      top: slotRect.top,
      left: slotRect.left,
      width: slotRect.width,
      height: slotRect.height,
      zIndex: 62,
      borderRadius: 16,
      opacity: 1,
      pointerEvents: 'auto',
      transition: 'border-radius 220ms cubic-bezier(0.22, 1, 0.36, 1)',
    };
  } else if (isVideoPiP) {
    containerStyle = {
      position: 'fixed',
      top: pipTop,
      left: pipLeft,
      width: pipWidth,
      height: pipHeight,
      zIndex: 62,
      borderRadius: 16,
      opacity: 1,
      pointerEvents: 'auto',
      touchAction: 'none',
      transition: dragPos
        ? 'none'
        : 'top 280ms cubic-bezier(0.22, 1, 0.36, 1), left 280ms cubic-bezier(0.22, 1, 0.36, 1), width 220ms ease, height 220ms ease',
      boxShadow:
        '0 18px 44px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(255, 255, 255, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.22)',
    };
    containerClass += ' select-none';
  } else {
    containerStyle = {
      position: 'fixed',
      bottom: 8,
      right: 8,
      width: 240,
      height: 200,
      zIndex: -1,
      opacity: 0.001,
      pointerEvents: 'none',
    };
  }

  return (
    <div style={containerStyle} className={containerClass} aria-hidden={!isVideoDockedFull && !isVideoPiP}>
      {/* Single persistent YouTube IFrame mount point */}
      <div
        ref={registerYouTubeHost}
        className={`w-full h-full ${isVideoPiP ? 'pointer-events-none' : ''}`}
      />

      {/* Interactive Glass Overlay for Floating PiP Mode */}
      {isVideoPiP && (
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="absolute inset-0 z-10 cursor-grab active:cursor-grabbing group"
        >
          {/* Subtle top/bottom legibility gradient */}
          <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-transparent to-black/75 pointer-events-none" />

          {/* Top-Left Translucent Liquid Glass Play/Pause Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              togglePlay();
            }}
            className="absolute top-2 left-2 w-8 h-8 rounded-full liquid-glass flex items-center justify-center text-white hover:scale-105 active:scale-95 transition-transform cursor-pointer"
            title={isPlaying ? 'Pauza' : 'Ijro etish'}
            aria-label={isPlaying ? 'Pauza' : 'Ijro etish'}
          >
            {isPlaying ? (
              <Pause size={14} fill="currentColor" />
            ) : (
              <Play size={14} fill="currentColor" className="ml-0.5" />
            )}
          </button>

          {/* Top-Right Translucent Liquid Glass Close Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              closeVideoPlayer();
            }}
            className="absolute top-2 right-2 w-8 h-8 rounded-full liquid-glass flex items-center justify-center text-white/90 hover:text-white hover:bg-[#FF2D55]/70 active:scale-95 transition-all cursor-pointer"
            title="Yopish"
            aria-label="Videoni yopish"
          >
            <X size={14} />
          </button>

          {/* Center Expand hint on hover */}
          <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
            <span className="w-9 h-9 rounded-full liquid-glass flex items-center justify-center text-white">
              <Maximize2 size={15} />
            </span>
          </div>

          {/* Bottom Track Title + Crimson YouTube Progress Bar */}
          <div className="absolute inset-x-0 bottom-0 px-2.5 pb-2 pt-4 pointer-events-none">
            <p className="text-[11px] font-semibold text-white truncate drop-shadow">
              {currentTrack?.title}
            </p>
          </div>
          <PiPProgressBar />
        </div>
      )}
    </div>
  );
};

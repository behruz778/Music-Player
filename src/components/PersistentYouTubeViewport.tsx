import React, { useEffect, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { useUnifiedPlayer } from '../context/UnifiedPlayerContext';

interface SlotRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export const PersistentYouTubeViewport: React.FC = () => {
  const {
    currentTrack,
    activeEngine,
    showYouTubeVideo,
    setShowYouTubeVideo,
    isNowPlayingOpen,
    setIsNowPlayingOpen,
    registerYouTubeHost,
    miniVideoSlotEl,
    fullVideoSlotEl,
  } = useUnifiedPlayer();

  const isYouTubeActive = activeEngine === 'youtube' && Boolean(currentTrack);
  const isFullscreenMode = isYouTubeActive && showYouTubeVideo && isNowPlayingOpen;
  const isMiniMode = isYouTubeActive && showYouTubeVideo && !isNowPlayingOpen;
  const targetSlot = isFullscreenMode ? fullVideoSlotEl : isMiniMode ? miniVideoSlotEl : null;

  const [rect, setRect] = useState<SlotRect | null>(null);

  useEffect(() => {
    if (!targetSlot) {
      setRect(null);
      return;
    }

    let rafId = 0;
    const measure = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const box = targetSlot.getBoundingClientRect();
        if (box.width > 8 && box.height > 8) {
          setRect((prev) => {
            if (
              prev &&
              Math.abs(prev.top - box.top) < 0.5 &&
              Math.abs(prev.left - box.left) < 0.5 &&
              Math.abs(prev.width - box.width) < 0.5 &&
              Math.abs(prev.height - box.height) < 0.5
            ) {
              return prev;
            }
            return {
              top: box.top,
              left: box.left,
              width: box.width,
              height: box.height,
            };
          });
        } else {
          setRect(null);
        }
      });
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(targetSlot);
    window.addEventListener('resize', measure, { passive: true });
    window.addEventListener('scroll', measure, { passive: true, capture: true });

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [targetSlot, isNowPlayingOpen, showYouTubeVideo]);

  const isDockedVisible = Boolean((isFullscreenMode || isMiniMode) && rect);

  return (
    <div
      style={
        isDockedVisible && rect
          ? {
              position: 'fixed',
              top: `${rect.top}px`,
              left: `${rect.left}px`,
              width: `${rect.width}px`,
              height: `${rect.height}px`,
              zIndex: isFullscreenMode ? 70 : 45,
            }
          : {
              position: 'fixed',
              right: '0px',
              bottom: '0px',
              width: '240px',
              height: '200px',
              opacity: 0.001,
              zIndex: -1,
              pointerEvents: 'none',
            }
      }
      className={
        isDockedVisible
          ? isFullscreenMode
            ? 'rounded-2xl overflow-hidden bg-black shadow-2xl shadow-black/80 border border-white/12'
            : 'rounded-lg overflow-hidden bg-black border border-white/10 shadow-md'
          : 'overflow-hidden'
      }
      aria-hidden={!isDockedVisible}
    >
      {/* In compact bottom mini-player mode, tapping the tiny YouTube video expands NowPlaying cleanly */}
      {isDockedVisible && isMiniMode && (
        <button
          type="button"
          onClick={() => setIsNowPlayingOpen(true)}
          className="group absolute inset-0 z-10 bg-transparent hover:bg-black/35 transition-colors flex items-center justify-center cursor-pointer"
          title="To‘liq pleyer oynasini ochish"
          aria-label="To‘liq pleyer oynasini ochish"
        >
          <span className="opacity-0 group-hover:opacity-100 transition-opacity w-7 h-7 rounded-full bg-black/75 text-white flex items-center justify-center">
            <Maximize2 size={13} />
          </span>
        </button>
      )}

      {/* In full-screen NowPlaying mode, allow quick switch back to Audio-only */}
      {isDockedVisible && isFullscreenMode && (
        <button
          type="button"
          onClick={() => setShowYouTubeVideo(false)}
          className="absolute top-2.5 right-2.5 z-10 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/80 backdrop-blur-md text-xs font-medium text-white hover:bg-black transition-colors cursor-pointer"
        >
          <Minimize2 size={13} />
          Faqat audio
        </button>
      )}

      {/* Single persistent host mount that NEVER unmounts */}
      <div ref={registerYouTubeHost} className="w-full h-full bg-black" />
    </div>
  );
};

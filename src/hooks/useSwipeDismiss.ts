import React, { useCallback, useRef, useState } from 'react';

interface UseSwipeDismissOptions {
  /** Called on iOS left-edge swipe right (startX <= 40px, deltaX > 75px) */
  onSwipeBack?: () => void;
  /** Called on swipe down (deltaY > 85px when scrollTop === 0 or from header/handle) */
  onSwipeDown?: () => void;
  /** Optional scroll container ref so swipe-down only triggers when scrolled to top */
  scrollRef?: React.RefObject<HTMLElement | null>;
  /** Allow horizontal swipe anywhere (e.g. right-side drawers) instead of left-edge only */
  allowSwipeRightAnywhere?: boolean;
  /** Disable gesture handling when overlay is closed */
  enabled?: boolean;
}

interface SwipeDismissResult {
  dragX: number;
  dragY: number;
  isDragging: boolean;
  dragStyle: React.CSSProperties;
  backdropOpacity: number;
  bindSwipeHandlers: {
    onTouchStart: (e: React.TouchEvent) => void;
    onTouchMove: (e: React.TouchEvent) => void;
    onTouchEnd: () => void;
    onTouchCancel: () => void;
  };
  bindHandleHandlers: {
    onTouchStart: (e: React.TouchEvent) => void;
    onTouchMove: (e: React.TouchEvent) => void;
    onTouchEnd: () => void;
    onTouchCancel: () => void;
  };
}

function isInteractiveRangeOrInput(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.closest('[data-no-swipe]')) return true;
  return false;
}

export function useSwipeDismiss({
  onSwipeBack,
  onSwipeDown,
  scrollRef,
  allowSwipeRightAnywhere = false,
  enabled = true,
}: UseSwipeDismissOptions): SwipeDismissResult {
  const [dragX, setDragX] = useState(0);
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const startRef = useRef<{
    x: number;
    y: number;
    time: number;
    axis: 'none' | 'x' | 'y';
    fromHandle: boolean;
    canEdgeBack: boolean;
    canSwipeDown: boolean;
  } | null>(null);

  const dragOffsetRef = useRef({ x: 0, y: 0 });

  const beginTouch = useCallback(
    (e: React.TouchEvent, fromHandle: boolean) => {
      if (!enabled || e.touches.length !== 1) return;
      if (!fromHandle && isInteractiveRangeOrInput(e.target)) return;

      const touch = e.touches[0];
      const scrollTop = scrollRef?.current ? scrollRef.current.scrollTop : 0;
      const canEdgeBack = Boolean(onSwipeBack) && (allowSwipeRightAnywhere || touch.clientX <= 40);
      const canSwipeDown = Boolean(onSwipeDown) && (fromHandle || scrollTop <= 2);

      if (!canEdgeBack && !canSwipeDown) return;

      startRef.current = {
        x: touch.clientX,
        y: touch.clientY,
        time: Date.now(),
        axis: 'none',
        fromHandle,
        canEdgeBack,
        canSwipeDown,
      };
      dragOffsetRef.current = { x: 0, y: 0 };
    },
    [allowSwipeRightAnywhere, enabled, onSwipeBack, onSwipeDown, scrollRef]
  );

  const moveTouch = useCallback((e: React.TouchEvent) => {
    const start = startRef.current;
    if (!start || e.touches.length !== 1) return;

    const touch = e.touches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (start.axis === 'none') {
      if (absX < 8 && absY < 8) return;

      if (start.canEdgeBack && dx > 0 && absX > absY) {
        start.axis = 'x';
        setIsDragging(true);
      } else if (start.canSwipeDown && dy > 0 && absY > absX) {
        // Re-check scroll position right when vertical pull begins
        const scrollTop = scrollRef?.current ? scrollRef.current.scrollTop : 0;
        if (start.fromHandle || scrollTop <= 2) {
          start.axis = 'y';
          setIsDragging(true);
        } else {
          startRef.current = null;
          return;
        }
      } else {
        // User is scrolling upward or swiping horizontally away from edge -> release gesture
        startRef.current = null;
        return;
      }
    }

    if (start.axis === 'x') {
      const clampedX = Math.max(0, dx);
      dragOffsetRef.current = { x: clampedX, y: 0 };
      setDragX(clampedX);
    } else if (start.axis === 'y') {
      const clampedY = Math.max(0, dy);
      dragOffsetRef.current = { x: 0, y: clampedY };
      setDragY(clampedY);
    }
  }, [scrollRef]);

  const endTouch = useCallback(() => {
    const start = startRef.current;
    if (!start) return;

    const elapsed = Math.max(1, Date.now() - start.time);
    const { x, y } = dragOffsetRef.current;
    const axis = start.axis;

    startRef.current = null;
    dragOffsetRef.current = { x: 0, y: 0 };
    setIsDragging(false);

    if (axis === 'x') {
      const velocityX = x / elapsed;
      const shouldBack = x > 75 || (velocityX > 0.5 && x > 42);
      setDragX(0);
      setDragY(0);
      if (shouldBack && onSwipeBack) {
        onSwipeBack();
      }
      return;
    }

    if (axis === 'y') {
      const velocityY = y / elapsed;
      const shouldDismiss = y > 85 || (velocityY > 0.5 && y > 45);
      setDragX(0);
      setDragY(0);
      if (shouldDismiss && onSwipeDown) {
        onSwipeDown();
      }
      return;
    }

    setDragX(0);
    setDragY(0);
  }, [onSwipeBack, onSwipeDown]);

  const bindSwipeHandlers = {
    onTouchStart: (e: React.TouchEvent) => beginTouch(e, false),
    onTouchMove: moveTouch,
    onTouchEnd: endTouch,
    onTouchCancel: endTouch,
  };

  const bindHandleHandlers = {
    onTouchStart: (e: React.TouchEvent) => beginTouch(e, true),
    onTouchMove: moveTouch,
    onTouchEnd: endTouch,
    onTouchCancel: endTouch,
  };

  const hasOffset = dragX > 0 || dragY > 0;
  const dragStyle: React.CSSProperties = hasOffset
    ? {
        transform: `translate3d(${dragX}px, ${dragY}px, 0)`,
        transition: isDragging ? 'none' : 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1)',
        willChange: 'transform',
      }
    : {
        transition: 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1)',
      };

  const progress = Math.min(1, Math.max(dragX / 260, dragY / 300));
  const backdropOpacity = Math.max(0.15, 1 - progress * 0.7);

  return {
    dragX,
    dragY,
    isDragging,
    dragStyle,
    backdropOpacity,
    bindSwipeHandlers,
    bindHandleHandlers,
  };
}

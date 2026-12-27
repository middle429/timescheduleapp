import React, { useCallback, useEffect, useRef } from 'react';

interface UseCardLongPressOptions {
  enabled: boolean;
  delayMs?: number;
  onLongPress: () => void;
  onShortTap?: () => void;
}

export function useCardLongPress({
  enabled,
  delayMs = 360,
  onLongPress,
  onShortTap,
}: UseCardLongPressOptions) {
  const timerRef = useRef<number | null>(null);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const triggeredRef = useRef(false);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (!enabled) return;
      // Ignore right-click on mouse
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      // Ignore presses originating inside interactive child buttons/inputs
      const target = e.target as HTMLElement | null;
      if (
        target &&
        target.closest('button, input, textarea, a, label')
      ) {
        return;
      }

      triggeredRef.current = false;
      startPosRef.current = { x: e.clientX, y: e.clientY };
      clearTimer();

      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        triggeredRef.current = true;
        if (typeof navigator !== 'undefined' && navigator.vibrate) {
          try {
            navigator.vibrate(12);
          } catch {
            // ignore
          }
        }
        onLongPress();
      }, delayMs);
    },
    [enabled, delayMs, clearTimer, onLongPress]
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!startPosRef.current || timerRef.current === null) return;
      const dx = e.clientX - startPosRef.current.x;
      const dy = e.clientY - startPosRef.current.y;
      if (dx * dx + dy * dy > 100) {
        // Moved > 10px (scrolling) -> cancel long press
        clearTimer();
      }
    },
    [clearTimer]
  );

  const onPointerUp = useCallback(() => {
    clearTimer();
    startPosRef.current = null;
  }, [clearTimer]);

  const onPointerCancel = useCallback(() => {
    clearTimer();
    startPosRef.current = null;
  }, [clearTimer]);

  const onClick = useCallback(
    (e: React.MouseEvent) => {
      // Prevent parent <main> click from immediately clearing selection
      e.stopPropagation();
      if (triggeredRef.current) {
        triggeredRef.current = false;
        return;
      }
      onShortTap?.();
    },
    [onShortTap]
  );

  const onContextMenu = useCallback(
    (e: React.MouseEvent) => {
      if (!enabled) return;
      const target = e.target as HTMLElement | null;
      if (target && target.closest('input, textarea')) return;
      e.preventDefault();
    },
    [enabled]
  );

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel,
    onClick,
    onContextMenu,
  };
}

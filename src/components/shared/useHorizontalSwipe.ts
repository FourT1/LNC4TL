// ============================================================================
// shared/useHorizontalSwipe.ts — nhận cử chỉ vuốt ngang (cảm ứng) trên một vùng.
//  - Chỉ tính là "vuốt" khi |dx| > ngưỡng (mặc định 50px) và |dx| > |dy|
//    → cuộn dọc không bị nhận nhầm thành đổi tháng.
//  - dx < 0 (vuốt sang trái)  → onSwipeLeft;  dx > 0 (sang phải) → onSwipeRight.
// ============================================================================
import { useCallback, useRef } from 'react';
import type React from 'react';

export interface HorizontalSwipeOptions {
  onSwipeLeft: () => void;
  onSwipeRight: () => void;
  /** Quãng vuốt ngang tối thiểu (px). */
  threshold?: number;
  /** Tắt nhận cử chỉ (vd. desktop). */
  disabled?: boolean;
}

export function useHorizontalSwipe({
  onSwipeLeft,
  onSwipeRight,
  threshold = 50,
  disabled = false,
}: HorizontalSwipeOptions) {
  const start = useRef<{ x: number; y: number } | null>(null);

  const onTouchStart = useCallback(
    (e: React.TouchEvent) => {
      if (disabled || e.touches.length !== 1) return;
      start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    },
    [disabled]
  );

  const onTouchEnd = useCallback(
    (e: React.TouchEvent) => {
      const s = start.current;
      start.current = null;
      if (disabled || !s) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - s.x;
      const dy = t.clientY - s.y;
      if (Math.abs(dx) < threshold || Math.abs(dx) <= Math.abs(dy)) return;
      if (dx < 0) onSwipeLeft();
      else onSwipeRight();
    },
    [disabled, threshold, onSwipeLeft, onSwipeRight]
  );

  return { onTouchStart, onTouchEnd };
}

// ============================================================================
// theme/lacFlockBus.ts — Kênh sự kiện "thả một đàn chim Lạc bay ngang màn hình".
//  - Màn hình phát (vuốt đổi ngày / đổi tháng, đăng nhập thành công) gọi emitLacFlock(hướng).
//  - Lớp nền (LacFlockBurst trong LacBird.tsx) nghe và vẽ một lượt bay.
//  - Hướng = chiều chim bay: 'left' là bay từ phải sang trái (cùng chiều ngón tay vuốt trái).
// ============================================================================
import { useEffect, useRef } from 'react';

export type LacFlockDirection = 'left' | 'right';

const LAC_FLOCK_EVENT = 'lnc4tl:lac-flock';

/** Thả một đàn chim Lạc bay một lượt theo hướng cho trước. */
export function emitLacFlock(direction: LacFlockDirection): void {
  window.dispatchEvent(new CustomEvent<LacFlockDirection>(LAC_FLOCK_EVENT, { detail: direction }));
}

/** Nghe sự kiện thả đàn chim (dùng trong lớp nền). */
export function useLacFlockEvents(listener: (direction: LacFlockDirection) => void): void {
  const ref = useRef(listener);
  ref.current = listener;
  useEffect(() => {
    const handler = (e: Event) => {
      const direction = (e as CustomEvent<LacFlockDirection>).detail;
      ref.current(direction === 'right' ? 'right' : 'left');
    };
    window.addEventListener(LAC_FLOCK_EVENT, handler);
    return () => window.removeEventListener(LAC_FLOCK_EVENT, handler);
  }, []);
}

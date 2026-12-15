// ============================================================================
// theme/palacePulse.ts — "Kênh chạm cung": Tinh Bàn báo vừa chạm chọn một cung để nền
// Trống đồng phát gợn sáng. Sự kiện nội bộ trên window, không lưu gì.
// ============================================================================
import { useEffect, useRef } from 'react';

const PULSE_EVENT = 'lnc4tl:palace-pulse';

/** Báo "vừa chạm chọn một cung" cho nền (gợn sáng trống đồng). */
export function emitPalacePulse(): void {
  window.dispatchEvent(new Event(PULSE_EVENT));
}

/** Nghe sự kiện chạm cung; callback luôn là bản mới nhất, không cần đăng ký lại. */
export function usePalacePulse(onPulse: () => void): void {
  const ref = useRef(onPulse);
  ref.current = onPulse;
  useEffect(() => {
    const handler = () => ref.current();
    window.addEventListener(PULSE_EVENT, handler);
    return () => window.removeEventListener(PULSE_EVENT, handler);
  }, []);
}

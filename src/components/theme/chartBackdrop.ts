// ============================================================================
// theme/chartBackdrop.ts — DEMO chọn nền cho tab Tinh Bàn (3 chế độ).
//  - 'month'  : ảnh tháng như cũ.
//  - 'galaxy' : nền sao WebGL2 (React Bits) — chỉ khi máy có WebGL2.
//  - 'drum'   : mặt trống đồng Đông Sơn trên nền sơn mài (mặc định của bản demo).
//  Lưu lựa chọn ở localStorage `lnc4tl.chartBackdrop`, đồng bộ mọi component qua
//  sự kiện nội bộ. Kèm "kênh chạm cung" để nền Trống đồng phát gợn sáng.
// ============================================================================
import { useCallback, useEffect, useRef, useState } from 'react';

export type ChartBackdrop = 'month' | 'galaxy' | 'drum';

const STORAGE_KEY = 'lnc4tl.chartBackdrop';
const CHANGE_EVENT = 'lnc4tl:chart-backdrop';
const PULSE_EVENT = 'lnc4tl:palace-pulse';

/** Nhãn tiếng Việt cho nút chọn nền. */
export const CHART_BACKDROP_LABEL: Record<ChartBackdrop, string> = {
  month: 'Ảnh tháng',
  galaxy: 'Galaxy',
  drum: 'Trống đồng',
};

let webgl2Cache: boolean | null = null;
/** Kiểm tra (một lần) WebView có hỗ trợ WebGL2 không. */
export function supportsWebGL2(): boolean {
  if (webgl2Cache !== null) return webgl2Cache;
  try {
    webgl2Cache = !!document.createElement('canvas').getContext('webgl2');
  } catch {
    webgl2Cache = false;
  }
  return webgl2Cache;
}

/** Thứ tự xoay vòng khi bấm nút; bỏ Galaxy nếu máy không có WebGL2. */
function availableModes(): ChartBackdrop[] {
  return supportsWebGL2() ? ['month', 'galaxy', 'drum'] : ['month', 'drum'];
}

function readMode(): ChartBackdrop {
  try {
    const v = localStorage.getItem(STORAGE_KEY) as ChartBackdrop | null;
    if (v && availableModes().includes(v)) return v;
  } catch {
    /* bộ nhớ bị chặn → dùng mặc định */
  }
  return 'drum';
}

/** Đặt chế độ nền (Hồ Sơ → Giao diện) và báo mọi component đang nghe. */
export function setChartBackdrop(next: ChartBackdrop): void {
  if (!availableModes().includes(next)) return;
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    /* chỉ đổi trong phiên này */
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Chế độ nền Lịch & Tinh Bàn hiện tại + hàm chuyển sang chế độ kế tiếp. */
export function useChartBackdrop(): [ChartBackdrop, () => void] {
  const [mode, setMode] = useState<ChartBackdrop>(readMode);

  useEffect(() => {
    const onChange = () => setMode(readMode());
    window.addEventListener(CHANGE_EVENT, onChange);
    return () => window.removeEventListener(CHANGE_EVENT, onChange);
  }, []);

  const cycle = useCallback(() => {
    const modes = availableModes();
    const next = modes[(modes.indexOf(readMode()) + 1) % modes.length];
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* chỉ đổi trong phiên này */
    }
    setMode(next);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  return [mode, cycle];
}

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

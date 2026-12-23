// ============================================================================
// shared/useIsMobileViewport.ts — Khung nhìn điện thoại (dưới 768px)
// ============================================================================
import { useEffect, useState } from 'react';

const MOBILE_QUERY = '(max-width: 767px)';

/** Đọc một lần, dùng ngoài lúc render (giá trị khởi tạo, xử lý sự kiện). */
export function isMobileViewport(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(MOBILE_QUERY).matches
  );
}

export function useIsMobileViewport(): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(isMobileViewport);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mql = window.matchMedia(MOBILE_QUERY);
    const onChange = () => setIsMobile(mql.matches);
    onChange();
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);
  return isMobile;
}

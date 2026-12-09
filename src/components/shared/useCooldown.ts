import { useEffect, useState } from 'react';

/**
 * Bộ đếm ngược theo giây (vd. chờ 60s trước khi cho "Gửi lại mã").
 * Trả về số giây còn lại và hàm `restart(sec)` để bắt đầu đếm lại.
 */
export function useCooldown(initialSec: number): [number, (sec: number) => void] {
  const [cooldownSec, setCooldownSec] = useState(initialSec);

  // Mỗi giây giảm 1 cho tới 0 thì dừng
  useEffect(() => {
    if (cooldownSec <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSec]);

  return [cooldownSec, setCooldownSec];
}

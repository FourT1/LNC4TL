// ============================================================================
// theme/GalaxyBackdrop.tsx — DEMO nền Galaxy (React Bits) cho tab Tinh Bàn.
//  - Màu sao theo bảng màu app (amber / vàng nhạt / trắng ngà / tím nhạt).
//  - Chuyển động chậm, tắt tương tác chuột/chạm để không giành chú ý với lá số.
//  - Mobile giới hạn dpr 1.5; desktop dpr ≤ 2.
//  - Chọn bật qua nút chọn nền 3 chế độ (xem chartBackdrop.ts).
//  - Máy không có WebGL2 → không vẽ.
// ============================================================================
import React from 'react';
import Galaxy from './vendor/Galaxy';
import { useIsMobileViewport } from './useThemeAssets';
import { supportsWebGL2 } from './chartBackdrop';

/** Màu sao lấy từ bảng màu app: amber-500, amber-200, slate-50, violet-400. */
const STAR_COLORS = ['#f59e0b', '#fde68a', '#f8fafc', '#a78bfa'];

/** Lớp nền Galaxy phủ toàn vùng làm việc (trong suốt, nằm trên ảnh tháng, dưới nội dung). */
const GalaxyBackdrop: React.FC = () => {
  const isMobile = useIsMobileViewport();
  if (!supportsWebGL2()) return null;

  // Giới hạn độ phân giải vẽ: điện thoại màn dày điểm ảnh rất tốn GPU.
  const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);

  return (
    <div className="max-md:fixed max-md:inset-0 md:absolute md:inset-0">
      <Galaxy
        className="absolute inset-0"
        transparent
        starColors={STAR_COLORS}
        // Lá số che phần lớn nền nên sao cần dày và sáng hơn mặc định mới lộ ra giữa các cung.
        density={isMobile ? 1.6 : 1.4}
        layers={4}
        starSize={isMobile ? 1.5 : 1.3}
        speed={0.4}
        starSpeed={0.25}
        rotationSpeed={0.03}
        twinkleIntensity={0.6}
        glowIntensity={0.5}
        saturation={0.8}
        flareIntensity={1}
        mouseInteraction={false}
        mouseRepulsion={false}
        clickWarp={false}
        dpr={dpr}
      />
    </div>
  );
};

export default GalaxyBackdrop;

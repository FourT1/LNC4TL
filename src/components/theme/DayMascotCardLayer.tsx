// ============================================================================
// theme/DayMascotCardLayer.tsx — Linh vật ngày phủ trong lòng thẻ "Chi tiết ngày"
// (màn Lịch; Hôm Nay dùng DayMascotCorner). Ảnh 1:1 cover center 22% (Mobile 20%), opacity 0.4,
// phủ gradient dọc màu thẻ 30% → 92% để chữ phía dưới luôn đọc rõ (Q9A/Q9B).
// Thẻ cha cần `relative overflow-hidden isolate`; nội dung thẻ đặt `relative z-10`.
// ============================================================================
import React from 'react';
import type { LunarDateInfo } from '../../core/types';
import { useDayMascot } from './useThemeAssets';
import { CrossfadeImage } from './WorkspaceBackdrop';

/** Linh vật trong lòng thẻ mờ hơn tượng nền (chữ nằm ngay phía trên ảnh). */
const CARD_MASCOT_OPACITY = '0.4';

export interface DayMascotCardLayerProps {
  /** Thông tin Âm lịch ngày đang chọn; `null` (chưa tính xong) → suy Địa Chi từ `date`. */
  info: LunarDateInfo | null;
  date: Date;
  /** Giới tính hồ sơ; chưa có hồ sơ → bộ Nam (Q10). */
  gender?: '男' | '女' | null;
}

/** Gradient dọc theo màu thẻ: 30% ở đỉnh → 92% ở đáy (đỡ nền cho khối chữ/điểm số). */
const CARD_GRADIENT =
  'linear-gradient(to bottom, rgb(var(--card-rgb) / 0.45) 0%, rgb(var(--card-rgb) / 0.9) 100%)';

const DayMascotCardLayer: React.FC<DayMascotCardLayerProps> = ({ info, date, gender }) => {
  const mascot = useDayMascot(info, date, gender);

  return (
    <div
      className="absolute inset-0 z-0 pointer-events-none overflow-hidden"
      aria-hidden="true"
      data-day-mascot={mascot.slot}
    >
      <CrossfadeImage
        src={mascot.src1x1}
        opacity={CARD_MASCOT_OPACITY}
        className="absolute inset-0 w-full h-full object-cover object-[center_22%] max-md:object-[center_20%]"
      />
      <div className="absolute inset-0" style={{ backgroundImage: CARD_GRADIENT }} />
    </div>
  );
};

export default DayMascotCardLayer;

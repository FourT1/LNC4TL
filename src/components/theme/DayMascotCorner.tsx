// ============================================================================
// theme/DayMascotCorner.tsx — Linh vật của ngày ở góc phải trên của thẻ (chỉ mobile).
// Đứng riêng, không lót sau chữ: khối chữ cạnh nó cần chừa lề phải
// (dùng DAY_MASCOT_CORNER_PAD). Thẻ cha cần `relative overflow-hidden`.
// ============================================================================
import React from 'react';
import type { LunarDateInfo } from '../../core/types';
import { useDayMascot } from './useThemeAssets';
import { CrossfadeImage } from './WorkspaceBackdrop';

/** Lề phải của khối chữ nằm cạnh linh vật. */
export const DAY_MASCOT_CORNER_PAD = 'max-md:pr-[88px]';

/** Tan biên tròn để ảnh hoà vào thẻ, không lộ khung vuông. */
const CORNER_MASK = 'radial-gradient(circle at 50% 45%, #000 52%, transparent 72%)';

interface DayMascotCornerProps {
  /** Thông tin Âm lịch của ngày; `null` (chưa tính xong) → suy Địa Chi từ `date`. */
  info: LunarDateInfo | null;
  date: Date;
  gender?: '男' | '女' | null;
}

const DayMascotCorner: React.FC<DayMascotCornerProps> = ({ info, date, gender }) => {
  const mascot = useDayMascot(info, date, gender);
  return (
    <div
      className="md:hidden absolute top-2 right-2 w-[84px] h-[84px] pointer-events-none"
      aria-hidden="true"
      data-day-mascot={mascot.slot}
      style={{ WebkitMaskImage: CORNER_MASK, maskImage: CORNER_MASK }}
    >
      <CrossfadeImage
        src={mascot.src1x1}
        opacity="1"
        className="absolute inset-0 w-full h-full object-cover object-[center_20%]"
      />
    </div>
  );
};

export default DayMascotCorner;

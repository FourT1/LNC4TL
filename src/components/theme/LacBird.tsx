// ============================================================================
// theme/LacBird.tsx — chim Lạc cách điệu (tự vẽ, lấy cảm hứng hoa văn trống đồng).
//  - LacBirdShape: hình chim dạng <g> SVG, hướng bay +x, tâm (0,0), dài ~150 đơn vị:
//    mỏ dài nhọn, mào 2 lông cong, cổ cong, hai cánh xoè vút ngược có vạch, đuôi 3 lông dài.
//  - LacFlock: đàn chim nét vàng mờ bay rất chậm ngang phần trên màn hình (tab Lịch).
//    Không bắt sự kiện chạm; giảm chuyển động → đứng yên.
// ============================================================================
import React from 'react';

const BRONZE = '#f59e0b';
const BRONZE_LIGHT = '#fde68a';

export interface LacBirdShapeProps {
  /** Độ đậm tổng (nhân vào độ mờ nét và nền). */
  strength?: number;
}

/** Hình chim Lạc hướng bay +x (dùng trong SVG, tự đặt transform bên ngoài). */
export const LacBirdShape: React.FC<LacBirdShapeProps> = ({ strength = 1 }) => {
  const line = 0.6 * strength;
  const fill = 0.2 * strength;
  return (
    <g strokeLinejoin="round" strokeLinecap="round" stroke={BRONZE_LIGHT} strokeOpacity={line} strokeWidth={1.2}>
      {/* cánh phía xa (nhạt hơn) */}
      <path d="M8 2C7-14 1-28-13-41C-9-27-6-15-2 2Z" fill={BRONZE} fillOpacity={fill * 0.6} strokeOpacity={line * 0.6} />
      {/* thân + cổ cong + đầu + mỏ dài */}
      <path
        d="M31-7C25-11 19-9 16-4C12 2 4 2-10 1C-24 0-32 3-38 6L-40 9C-28 11-8 12 6 9C14 7 20 3 26 1L30 0L68-1L30-4C31-5 31-6 31-7Z"
        fill={BRONZE}
        fillOpacity={fill}
      />
      {/* mào lông cong trên đầu */}
      <path d="M22-8C16-18 8-22-1-22M26-9C23-20 16-27 7-29" fill="none" />
      {/* cánh phía gần: xoè vút ngược, có vạch như hoa văn trống */}
      <path d="M3 0C-3-18-16-35-38-46C-27-31-20-18-12-2Z" fill={BRONZE} fillOpacity={fill * 1.2} />
      <path d="M-4-8L-17-24M-9-5L-26-31M-13-3L-31-38" fill="none" strokeOpacity={line * 0.7} strokeWidth={0.9} />
      {/* đuôi 3 lông dài */}
      <path d="M-38 6C-52 2-64-3-78-9M-39 7C-55 8-67 10-82 8M-38 8C-51 14-61 20-73 27" fill="none" />
      {/* mắt */}
      <circle cx={25} cy={-4} r={1.5} fill={BRONZE_LIGHT} fillOpacity={0.8 * strength} stroke="none" />
    </g>
  );
};

/** Cấu hình từng con trong đàn: vị trí dọc (% màn), cỡ (px), thời gian bay một lượt (s), trễ. */
const FLOCK = [
  { top: 9, size: 84, dur: 70, delay: -30 },
  { top: 16, size: 60, dur: 82, delay: -18 },
  { top: 6, size: 52, dur: 95, delay: -40 },
  { top: 24, size: 70, dur: 76, delay: -55 },
];

/**
 * Đàn chim Lạc bay ngang phần trên vùng làm việc (lớp nền, không chặn chạm).
 * Dùng CSS animation (@keyframes lac-fly / lac-bob trong index.css): chạy trên GPU,
 * delay âm để mỗi con đã ở giữa đường ngay khi mở tab; giảm chuyển động → CSS tắt animation.
 */
export const LacFlock: React.FC = () => (
  <div className="max-md:fixed max-md:inset-0 md:absolute md:inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
    {FLOCK.map((b, i) => (
      <div
        key={i}
        className="lac-fly absolute left-0"
        style={{
          top: `${b.top}%`,
          width: b.size,
          height: b.size * 0.55,
          opacity: 0.9,
          // Viền tối mảnh để nét vàng vẫn nổi trên ảnh tháng sáng màu
          filter: 'drop-shadow(0 0 1.5px rgba(0,0,0,0.7))',
          animationDuration: `${b.dur}s`,
          animationDelay: `${b.delay}s`,
          // Vị trí đứng yên khi tắt chuyển động (rải đều theo chiều ngang).
          ['--lac-still-x' as string]: `${12 + i * 22}vw`,
        }}
      >
        <div className="lac-bob w-full h-full" style={{ animationDuration: `${9 + i * 2}s` }}>
          <svg viewBox="-86 -50 158 82" className="w-full h-full overflow-visible">
            <LacBirdShape strength={1.3} />
          </svg>
        </div>
      </div>
    ))}
  </div>
);

export default LacFlock;

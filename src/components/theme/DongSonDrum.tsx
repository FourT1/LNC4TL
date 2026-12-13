// ============================================================================
// theme/DongSonDrum.tsx — DEMO nền "Trống đồng Đông Sơn" cho tab Tinh Bàn.
//  - Hoa văn TỰ VẼ bằng SVG sinh từ code, cách điệu theo hình học mặt trống
//    (không chép hiện vật cụ thể, không dùng ảnh): sao 12 cánh ở tâm (ứng 12 cung),
//    vòng tròn tiếp tuyến có chấm, răng cưa + vạch thang, vành 6 chim Lạc, vành ngoài.
//  - Nền sơn mài: gradient nâu cánh gián → đen son + hạt nhiễu tĩnh (feTurbulence).
//  - Mỗi vành là một lớp <div> riêng, xoay bằng transform (GPU ghép lớp, không vẽ lại SVG).
//  - Chạm cung → gợn sáng lan từ tâm + vành chim Lạc tăng tốc nhẹ rồi chậm lại (lò xo).
//  - prefers-reduced-motion → đứng yên, không gợn. Tab ẩn → rAF tự dừng.
// ============================================================================
import React, { useState } from 'react';
import { motion, useAnimationFrame, useMotionValue, useSpring } from 'motion/react';
import { useShouldReduceMotion } from '../vendor/animate-ui/utils';
import { usePalacePulse } from './chartBackdrop';
import { LacBirdShape } from './LacBird';

/** Màu nét: amber-500 (đồng) và amber-200 (đồng sáng). */
const BRONZE = '#f59e0b';
const BRONZE_LIGHT = '#fde68a';
/** Hệ toạ độ chung: tâm (0,0), bán kính mặt trống 400. */
const VIEWBOX = '-410 -410 820 820';

/** Thời gian một vòng (ms) của từng vành — chậm để không gây chóng mặt. */
const PERIOD_OUTER = 300_000;
const PERIOD_MID = 240_000;
const PERIOD_BIRDS = 180_000;

/** Toạ độ điểm trên đường tròn bán kính r tại góc a (radian). */
const P = (r: number, a: number) => [r * Math.cos(a), r * Math.sin(a)] as const;
const deg = (rad: number) => (rad * 180) / Math.PI;

/** Hạt nhiễu sơn mài: một ô SVG 220px dùng làm ảnh nền lặp (vẽ một lần, rất nhẹ). */
const GRAIN_URL = `url("data:image/svg+xml;utf8,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.95 0 0 0 0 0.75 0 0 0 0 0.45 0 0 0 0.55 0'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>",
)}")`;

const Ring: React.FC<{ r: number; w?: number; o?: number; dash?: string }> = ({
  r,
  w = 1.2,
  o = 0.5,
  dash,
}) => (
  <circle r={r} fill="none" stroke={BRONZE} strokeWidth={w} strokeOpacity={o} strokeDasharray={dash} />
);

/** Răng cưa giữa hai bán kính rIn–rOut, n răng. */
function sawtooth(rIn: number, rOut: number, n: number): string {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 0.5) / n) * Math.PI * 2;
    const [x0, y0] = P(rIn, a0);
    const [x1, y1] = P(rOut, a1);
    d += `${i === 0 ? 'M' : 'L'}${x0.toFixed(1)} ${y0.toFixed(1)}L${x1.toFixed(1)} ${y1.toFixed(1)}`;
  }
  return `${d}Z`;
}

/** Vạch thang: các đoạn hướng tâm ngắn, cách đều. */
function ladder(rIn: number, rOut: number, n: number): string {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const [x0, y0] = P(rIn, a);
    const [x1, y1] = P(rOut, a);
    d += `M${x0.toFixed(1)} ${y0.toFixed(1)}L${x1.toFixed(1)} ${y1.toFixed(1)}`;
  }
  return d;
}

/** Ngôi sao n cánh (đỉnh ngoài rOut, chân cánh rIn). */
function star(n: number, rOut: number, rIn: number): string {
  const pts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
    const [x, y] = P(i % 2 === 0 ? rOut : rIn, a);
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return pts.join(' ');
}

/** Lớp SVG vuông phủ kín khung trống (mọi vành dùng chung hệ toạ độ). */
const Layer: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <svg viewBox={VIEWBOX} className="absolute inset-0 w-full h-full overflow-visible" aria-hidden="true">
    {children}
  </svg>
);

/** Vị trí đặt mặt trống: Tinh Bàn (giữa, sau lưới cung) hoặc Lịch tháng (lệch góc dưới phải, nhạt hơn). */
export type DrumPlacement = 'chart' | 'calendar';

const DRUM_FRAME: Record<DrumPlacement, string> = {
  // Tinh Bàn: mobile tâm ~60% chiều cao, rộng 150% màn; desktop ~92% chiều cao, chính giữa
  chart:
    'left-1/2 top-[60%] md:top-1/2 w-[150vw] md:w-[min(92vh,92vw)] opacity-80',
  // Lịch tháng: tâm gần góc dưới phải → chỉ lộ ~1/3 mặt trống thành vòng cung lớn sau lưới ngày
  calendar:
    'left-[85%] top-[92%] md:left-[80%] md:top-[62%] w-[170vw] md:w-[min(115vh,95vw)] opacity-50',
};

/** Tâm vùng sáng của nền sơn mài đặt gần tâm trống. */
const LACQUER_CENTER: Record<DrumPlacement, string> = {
  chart: '50% 58%',
  calendar: '75% 80%',
};

/** Nền sơn mài: nâu cánh gián ở tâm → đen son ở rìa, điểm đỏ thắm phía dưới + hạt nhiễu tĩnh. */
export const LacquerBackdrop: React.FC<{ center?: string }> = ({ center = '50% 58%' }) => (
  <>
    <div
      className="absolute inset-0"
      style={{
        background: `radial-gradient(ellipse 70% 55% at ${center}, #2a1608 0%, #170d06 48%, #0b0705 80%), radial-gradient(ellipse 90% 40% at 50% 115%, rgba(127,29,29,0.35), transparent 70%)`,
        backgroundBlendMode: 'screen',
      }}
    />
    <div className="absolute inset-0 opacity-[0.07] mix-blend-overlay" style={{ backgroundImage: GRAIN_URL }} />
  </>
);

const DongSonDrum: React.FC<{ placement?: DrumPlacement }> = ({ placement = 'chart' }) => {
  const reduce = useShouldReduceMotion();
  const rotOuter = useMotionValue(0);
  const rotMid = useMotionValue(0);
  const rotBirds = useMotionValue(0);
  /** Hệ số tốc độ vành chim Lạc: 1 bình thường, vọt lên khi chạm cung rồi lò xo về 1. */
  const birdBoost = useSpring(1, { stiffness: 30, damping: 14 });
  const [pulseKey, setPulseKey] = useState(0);

  useAnimationFrame((_, delta) => {
    if (reduce) return;
    // Giới hạn delta để khi quay lại tab không bị "nhảy" một đoạn lớn.
    const d = Math.min(delta, 50);
    rotOuter.set((rotOuter.get() + (d * 360) / PERIOD_OUTER) % 360);
    rotMid.set((rotMid.get() + (d * 360) / PERIOD_MID) % 360);
    // Chim Lạc bay ngược chiều kim đồng hồ.
    rotBirds.set((rotBirds.get() - (d * 360 * birdBoost.get()) / PERIOD_BIRDS) % 360);
  });

  usePalacePulse(() => {
    // Gợn sáng chỉ ở Tinh Bàn (chạm cung); Lịch giữ yên tĩnh
    if (reduce || placement !== 'chart') return;
    setPulseKey((k) => k + 1);
    birdBoost.jump(10);
    birdBoost.set(1);
  });

  // 20 vòng tròn tiếp tuyến quanh bán kính 104 (chu vi ≈ 653 → mỗi vòng r ≈ 16).
  const tangent = Array.from({ length: 20 }, (_, i) => P(104, (i / 20) * Math.PI * 2));
  // Vành ngoài: 48 vòng tròn nhỏ có chấm ở bán kính 338.
  const outerDots = Array.from({ length: 48 }, (_, i) => P(338, (i / 48) * Math.PI * 2));
  // 6 chim Lạc cách đều 60°, xoay theo tiếp tuyến chiều bay ngược kim đồng hồ.
  const birds = Array.from({ length: 6 }, (_, i) => (i / 6) * Math.PI * 2);

  return (
    <div className="max-md:fixed max-md:inset-0 md:absolute md:inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
      <LacquerBackdrop center={LACQUER_CENTER[placement]} />

      {/* Khung mặt trống: vị trí / cỡ / độ đậm theo placement (xem DRUM_FRAME) */}
      <div className={`absolute aspect-square -translate-x-1/2 -translate-y-1/2 ${DRUM_FRAME[placement]}`}>
        {/* Vành ngoài: răng cưa + vòng chấm, xoay thuận chiều 300 giây/vòng */}
        <motion.div className="absolute inset-0" style={{ rotate: rotOuter }}>
          <Layer>
            <Ring r={398} w={1.6} o={0.45} />
            <Ring r={390} o={0.3} />
            <path d={sawtooth(362, 386, 90)} fill="none" stroke={BRONZE} strokeOpacity={0.35} strokeWidth={1} />
            <Ring r={360} o={0.35} />
            {outerDots.map(([x, y], i) => (
              <g key={i}>
                <circle cx={x} cy={y} r={9} fill="none" stroke={BRONZE} strokeOpacity={0.35} strokeWidth={1} />
                <circle cx={x} cy={y} r={2} fill={BRONZE_LIGHT} fillOpacity={0.45} />
              </g>
            ))}
            <Ring r={318} o={0.35} />
            <Ring r={312} o={0.22} />
          </Layer>
        </motion.div>

        {/* Vành chim Lạc: 6 con bay ngược chiều kim đồng hồ, 180 giây/vòng */}
        <motion.div className="absolute inset-0" style={{ rotate: rotBirds }}>
          <Layer>
            {birds.map((a, i) => {
              const [x, y] = P(252, a);
              // Hướng bay ngược kim đồng hồ = tiếp tuyến (sin a, −cos a) → xoay (a − 90°).
              return (
                <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(deg(a) - 90).toFixed(1)}) scale(1.15)`}>
                  <LacBirdShape />
                </g>
              );
            })}
            {/* chấm đôi xen giữa các chim */}
            {birds.map((a, i) => {
              const m = a + Math.PI / 6;
              const [x1, y1] = P(236, m);
              const [x2, y2] = P(268, m);
              return (
                <g key={`d${i}`} fill={BRONZE_LIGHT} fillOpacity={0.35}>
                  <circle cx={x1} cy={y1} r={2.4} />
                  <circle cx={x2} cy={y2} r={2.4} />
                </g>
              );
            })}
          </Layer>
        </motion.div>

        {/* Vành giữa: răng cưa + vạch thang, xoay thuận chiều 240 giây/vòng */}
        <motion.div className="absolute inset-0" style={{ rotate: rotMid }}>
          <Layer>
            <Ring r={192} o={0.4} />
            <Ring r={186} o={0.25} />
            <path d={ladder(164, 182, 120)} fill="none" stroke={BRONZE} strokeOpacity={0.3} strokeWidth={1} />
            <Ring r={160} o={0.3} dash="2 4" />
            <path d={sawtooth(138, 156, 60)} fill="none" stroke={BRONZE} strokeOpacity={0.35} strokeWidth={1} />
            <Ring r={134} o={0.4} />
          </Layer>
        </motion.div>

        {/* Vòng tròn tiếp tuyến có chấm giữa: đứng yên, làm điểm tựa cho mắt */}
        <Layer>
          <Ring r={124} o={0.3} />
          {tangent.map(([x, y], i) => (
            <g key={i}>
              <circle cx={x} cy={y} r={15.5} fill="none" stroke={BRONZE} strokeOpacity={0.42} strokeWidth={1.1} />
              <circle cx={x} cy={y} r={3} fill={BRONZE_LIGHT} fillOpacity={0.5} />
            </g>
          ))}
          <Ring r={84} o={0.35} />
          <Ring r={78} o={0.22} />
        </Layer>

        {/* Quầng sáng tâm trống "thở" chậm */}
        <motion.div
          className="absolute left-1/2 top-1/2 w-[22%] aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{ background: 'radial-gradient(circle, rgba(253,230,138,0.35), rgba(245,158,11,0.08) 55%, transparent 72%)' }}
          animate={reduce ? { opacity: 0.7 } : { opacity: [0.45, 0.9, 0.45] }}
          transition={reduce ? { duration: 0 } : { duration: 6, repeat: Infinity, ease: 'easeInOut' }}
        />

        {/* Ngôi sao 12 cánh ở tâm (mặt trời) */}
        <Layer>
          <polygon points={star(12, 68, 22)} fill={BRONZE} fillOpacity={0.28} stroke={BRONZE_LIGHT} strokeOpacity={0.75} strokeWidth={1.4} strokeLinejoin="round" />
          <circle r={14} fill={BRONZE_LIGHT} fillOpacity={0.35} />
        </Layer>

        {/* Gợn sáng khi chạm cung: vòng vàng lan từ tâm ra mép trống */}
        {pulseKey > 0 && (
          <motion.div
            key={pulseKey}
            className="absolute inset-0 rounded-full border-2 border-amber-300/70"
            style={{ boxShadow: '0 0 24px rgba(253,230,138,0.35), inset 0 0 24px rgba(253,230,138,0.25)' }}
            initial={{ scale: 0.12, opacity: 0.85 }}
            animate={{ scale: 1, opacity: 0 }}
            transition={{ duration: 0.9, ease: 'easeOut' }}
          />
        )}
      </div>
    </div>
  );
};

export default DongSonDrum;

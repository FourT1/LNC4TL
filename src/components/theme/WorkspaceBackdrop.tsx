// ============================================================================
// theme/WorkspaceBackdrop.tsx — Lớp nền vùng làm việc (sau <main>, không cuộn):
//  1. Phong cảnh tháng đang xem: Desktop cover center 45%, Mobile ghim cố định
//     fixed inset-0 cover center 40% (Q9B), opacity = --backdrop-opacity (0.45),
//     không blur, crossfade ≤ 300ms. Giữ nguyên khi sang Tinh Bàn / Hồ Sơ (Q2, Q3).
//     Trên Mobile ẩn ảnh tháng ở Chi tiết Nhật Vận để tránh chồng 2 lớp ảnh (M-CH2).
//  2. HeroAmbientStage: linh vật ngày toàn vùng — CHỈ khi activeTab==='calendar' &&
//     calendarSubView==='daily' && !isAccountView (Tinh Bàn & Hồ Sơ không bao giờ có linh vật).
// ============================================================================
import React, { useEffect, useRef, useState } from 'react';
import type { CalendarSubView, TabId } from '../../core/types';
import { useDayMascot, useMonthScene } from './useThemeAssets';

/** Thời lượng crossfade ảnh nền (≤ 300ms theo plan §2.4). */
const FADE_MS = 300;

/** Độ rõ nền dùng chung (CH3): ảnh tháng & linh vật. */
const BACKDROP_OPACITY = 'var(--backdrop-opacity, 0.45)';
/** Hào quang Hero = 55% độ rõ nền (≈ 0.25 khi nền 0.45) — CH3. */
const AURA_OPACITY = 'calc(var(--backdrop-opacity, 0.45) * 0.55)';

interface CrossfadeImageProps {
  src: string | null;
  className?: string;
  /** Opacity khi ảnh đã hiện (chuỗi CSS, có thể là var()/calc()). */
  opacity: string;
  style?: React.CSSProperties;
}

/**
 * Ảnh có crossfade: ảnh mới hiện dần khi đã tải xong, ảnh cũ giữ bên dưới rồi gỡ sau FADE_MS.
 * `src = null` (ảnh tuỳ biến đang nạp) → giữ ảnh hiện tại cho tới khi có ảnh mới.
 */
export const CrossfadeImage: React.FC<CrossfadeImageProps> = ({ src, className = '', opacity, style }) => {
  const [front, setFront] = useState<string | null>(src);
  const [back, setBack] = useState<string | null>(null);
  const [frontReady, setFrontReady] = useState(false);
  const frontRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (!src || src === front) return;
    setBack(front);
    setFront(src);
    setFrontReady(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);

  // Ảnh đã nằm sẵn trong bộ đệm trình duyệt có thể xong trước khi gắn onLoad
  useEffect(() => {
    const el = frontRef.current;
    if (el && el.complete && el.naturalWidth > 0) setFrontReady(true);
  }, [front]);

  useEffect(() => {
    if (!frontReady || !back) return;
    const t = window.setTimeout(() => setBack(null), FADE_MS + 20);
    return () => window.clearTimeout(t);
  }, [frontReady, back]);

  return (
    <>
      {back && (
        <img
          key="back"
          src={back}
          alt=""
          aria-hidden="true"
          draggable={false}
          className={className}
          style={{ ...style, opacity }}
        />
      )}
      {front && (
        <img
          key="front"
          ref={frontRef}
          src={front}
          alt=""
          aria-hidden="true"
          draggable={false}
          decoding="async"
          onLoad={() => setFrontReady(true)}
          onError={() => setFrontReady(false)}
          className={className}
          style={{
            ...style,
            opacity: frontReady ? opacity : 0,
            transition: `opacity ${FADE_MS}ms ease-out`,
          }}
        />
      )}
    </>
  );
};

interface HeroAmbientStageProps {
  selectedDate: Date;
  gender?: '男' | '女' | null;
}

/**
 * "Hero Ambient Stage" 2 lớp cho subtab Chi tiết Nhật Vận (Q9A/Q9B):
 *  - Desktop: lớp 1 hào quang (ảnh 16:9 cover, blur 36px, opacity = nền × 0.55);
 *    lớp 2 tượng (ảnh 1:1 contain, cao 94%, tâm đặt ở 65% chiều ngang, tan biên mềm).
 *  - Mobile (max-md): khung 460px trên cùng, contain top, tan biên dưới về màu canvas.
 */
const HeroAmbientStage: React.FC<HeroAmbientStageProps> = ({ selectedDate, gender }) => {
  const mascot = useDayMascot(null, selectedDate, gender);

  // Mặt nạ elip: giữ đặc 60% lõi (đầu tượng nằm ~10–30% chiều cao → không bị mờ/cắt), tan dần ra mép
  const statueMask = 'radial-gradient(ellipse 72% 74% at 50% 50%, #000 60%, transparent 100%)';
  // Mobile: tan biên dưới về nền
  const mobileMask = 'linear-gradient(to bottom, #000 0%, #000 62%, transparent 100%)';

  return (
    <div className="absolute inset-0" data-hero-stage={mascot.slot}>
      {/* Lớp 1 — hào quang màu (Desktop) */}
      <div className="absolute inset-0 hidden md:block overflow-hidden">
        <CrossfadeImage
          src={mascot.src16x9}
          opacity={AURA_OPACITY}
          className="absolute inset-0 w-full h-full object-cover scale-110"
          style={{ filter: 'blur(36px)' }}
        />
      </div>

      {/* Lớp 2 — tượng linh vật (Desktop): contain, cao 94%, neo cánh phải ~65% */}
      <div
        className="absolute top-[3%] h-[94%] aspect-square left-[65%] -translate-x-1/2 hidden md:block"
        style={{ WebkitMaskImage: statueMask, maskImage: statueMask }}
      >
        <CrossfadeImage
          src={mascot.src1x1}
          opacity={BACKDROP_OPACITY}
          className="absolute inset-0 w-full h-full object-contain"
        />
      </div>

      {/* Mobile — ghim cố định khung 460px dưới Top Header 52px, contain top, tan biên dưới (Q9B) */}
      <div
        className="fixed top-[calc(52px+env(safe-area-inset-top))] inset-x-0 h-[460px] md:hidden"
        style={{ WebkitMaskImage: mobileMask, maskImage: mobileMask }}
      >
        <CrossfadeImage
          src={mascot.src1x1}
          opacity={BACKDROP_OPACITY}
          className="absolute inset-0 w-full h-full object-contain object-top"
        />
      </div>
    </div>
  );
};

export interface WorkspaceBackdropProps {
  activeTab: TabId;
  calendarSubView: CalendarSubView;
  selectedDate: Date;
  gender?: '男' | '女' | null;
  /** Đang mở trang Hồ sơ inline trên Mobile → chỉ giữ ảnh tháng, tắt Hero linh vật. */
  isAccountView?: boolean;
}

const WorkspaceBackdrop: React.FC<WorkspaceBackdropProps> = ({
  activeTab,
  calendarSubView,
  selectedDate,
  gender,
  isAccountView = false,
}) => {
  const scene = useMonthScene();
  // Điều kiện DUY NHẤT hiển thị linh vật toàn vùng: Lịch → Chi tiết Nhật Vận (và không ở Hồ Sơ)
  const showHero = activeTab === 'calendar' && calendarSubView === 'daily' && !isAccountView;

  return (
    <div
      className="absolute inset-0 pointer-events-none z-0 overflow-hidden bg-obsidian-canvas"
      aria-hidden="true"
      data-month-scene={scene.slot}
    >
      {/* M-CH2: trên Mobile ẩn ảnh phong cảnh tháng khi đang ở Chi tiết Nhật Vận (showHero) */}
      <div
        className={
          showHero
            ? 'hidden md:block absolute inset-0'
            : 'max-md:fixed max-md:inset-0 md:absolute md:inset-0'
        }
      >
        <CrossfadeImage
          src={scene.src}
          opacity={BACKDROP_OPACITY}
          className="absolute inset-0 w-full h-full object-cover max-md:object-[center_40%] md:object-[center_45%]"
        />
      </div>
      {showHero && <HeroAmbientStage selectedDate={selectedDate} gender={gender} />}
    </div>
  );
};

export default WorkspaceBackdrop;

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
import GalaxyBackdrop from './GalaxyBackdrop';
import DongSonDrum from './DongSonDrum';
import LacFlock from './LacBird';
import { supportsWebGL2, type ChartBackdrop } from './chartBackdrop';

/** Thời lượng crossfade ảnh nền (≤ 300ms theo plan §2.4). */
const FADE_MS = 300;

/** Độ rõ nền dùng chung (CH3): ảnh tháng & linh vật. */
const BACKDROP_OPACITY = 'var(--backdrop-opacity, 0.45)';
const ACCOUNT_SCENE_OPACITY = '0.25';
/** Hào quang Hero = 55% độ rõ nền (≈ 0.25 khi nền 0.45) — CH3. */
const AURA_OPACITY = 'calc(var(--backdrop-opacity, 0.45) * 0.55)';
/** DEMO Galaxy: ảnh tháng mờ bớt còn ~0.12 để sao nổi rõ mà vẫn giữ chút màu của tháng. */
const GALAXY_SCENE_OPACITY = '0.12';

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
 *  - Mobile (max-md): hào quang 16:9 mờ phủ kín toàn màn (mọi tỉ lệ máy) + tượng 1:1 rộng bằng màn
 *    ở trên cùng, tan biên dưới vào hào quang.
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

      {/* Mobile lớp 1 — hào quang phủ KÍN toàn màn (mọi tỉ lệ máy: dài, Fold, tablet nhỏ) */}
      <div className="fixed inset-0 md:hidden overflow-hidden">
        <CrossfadeImage
          src={mascot.src16x9}
          opacity={AURA_OPACITY}
          className="absolute inset-0 w-full h-full object-cover scale-125"
          style={{ filter: 'blur(28px)' }}
        />
        {/* Phủ tối dần xuống dưới để chữ trên các thẻ luôn dễ đọc */}
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-obsidian-canvas/30 to-obsidian-canvas/70" />
      </div>

      {/* Mobile lớp 2 — tượng linh vật ở trên cùng, rộng bằng màn, mép dưới tan vào hào quang */}
      <div
        className="fixed top-[calc(52px+env(safe-area-inset-top))] inset-x-0 aspect-square max-h-[70vh] md:hidden"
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
  /** DEMO: nền tab Tinh Bàn — ảnh tháng / Galaxy / Trống đồng (xem chartBackdrop.ts). */
  chartBackdrop?: ChartBackdrop;
}

const WorkspaceBackdrop: React.FC<WorkspaceBackdropProps> = ({
  activeTab,
  calendarSubView,
  selectedDate,
  gender,
  isAccountView = false,
  chartBackdrop = 'month',
}) => {
  const scene = useMonthScene();
  // Điều kiện DUY NHẤT hiển thị linh vật toàn vùng: Lịch → Chi tiết Nhật Vận (và không ở Hồ Sơ)
  const showHero = activeTab === 'calendar' && calendarSubView === 'daily' && !isAccountView;
  // DEMO nền Tinh Bàn: chỉ ở tab Tinh Bàn, không ở Hồ Sơ; Galaxy cần WebGL2 (không thì giữ ảnh tháng)
  const onChart = activeTab === 'chart' && !isAccountView;
  // Lịch tháng dùng chung lựa chọn nền với Tinh Bàn (đồng bộ phong cách); Nhật Vận/Hồ Sơ giữ nền riêng
  const onCalendarMonth = activeTab === 'calendar' && calendarSubView === 'month' && !isAccountView;
  const themed = onChart || onCalendarMonth;
  const showGalaxy = themed && chartBackdrop === 'galaxy' && supportsWebGL2();
  const showDrum = themed && chartBackdrop === 'drum';
  // Đàn chim Lạc bay trên ảnh tháng ở Lịch tháng (không ở Nhật Vận, không ở Hồ Sơ)
  const showFlock = onCalendarMonth;
  // Trống đồng tự vẽ nền sơn mài → ẩn ảnh tháng; Galaxy giữ ảnh tháng mờ ~0.12.
  // Hồ Sơ (mobile) nhiều biểu mẫu → ảnh tháng mờ hơn (0.25) cho chữ dễ đọc
  const sceneOpacity = showDrum
    ? '0'
    : showGalaxy
    ? GALAXY_SCENE_OPACITY
    : isAccountView
    ? ACCOUNT_SCENE_OPACITY
    : BACKDROP_OPACITY;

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
          opacity={sceneOpacity}
          className="absolute inset-0 w-full h-full object-cover max-md:object-[center_40%] md:object-[center_45%]"
        />
      </div>
      {showGalaxy && <GalaxyBackdrop />}
      {showDrum && <DongSonDrum placement={onChart ? 'chart' : 'calendar'} />}
      {showFlock && <LacFlock />}
      {showHero && <HeroAmbientStage selectedDate={selectedDate} gender={gender} />}
    </div>
  );
};

export default WorkspaceBackdrop;

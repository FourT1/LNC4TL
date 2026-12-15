// ============================================================================
// theme/WorkspaceBackdrop.tsx — Lớp nền DUY NHẤT của cả ứng dụng (gắn ở gốc App, không cuộn).
//  Luôn được gắn phía sau Đăng nhập, Lịch, Nhật Vận, Tinh Bàn, Hồ Sơ → chuyển động của nền
//  (trống đồng quay) không bị ngắt và không nhảy chỗ khi chuyển màn hình.
//  1. DongSonDrum: mặt trống đồng trên nền giấy ngà — nền DUY NHẤT từ bản 0.3.0.
//  2. LacFlockBurst: đàn chim Lạc bay một lượt theo sự kiện (vuốt đổi ngày/tháng, đăng nhập).
//  3. HeroAmbientStage: tượng linh vật ngày — CHỈ ở Lịch → Nhật Vận, đứng trên nền chung.
// ============================================================================
import React, { useEffect, useRef, useState } from 'react';
import type { CalendarSubView, TabId } from '../../core/types';
import { useDayMascot } from './useThemeAssets';
import DongSonDrum from './DongSonDrum';
import { LacFlockBurst } from './LacBird';

/** Thời lượng crossfade ảnh nền (≤ 300ms theo plan §2.4). */
const FADE_MS = 300;

/** Độ rõ tượng linh vật trên nền giấy ngà (cố định; ảnh nổi vừa đủ, không lấn chữ). */
export const MASCOT_OPACITY = '0.85';
/** Hào quang Hero (Desktop) = 30% — chỉ là quầng màu phía sau tượng. */
const AURA_OPACITY = '0.3';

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
 *  - Mobile (max-md): chỉ có tượng 1:1 rộng bằng màn ở trên cùng, tan biên dưới vào NỀN CHUNG
 *    (không còn lớp hào quang riêng → nền đồng bộ với các màn hình khác).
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
          opacity={MASCOT_OPACITY}
          className="absolute inset-0 w-full h-full object-contain"
        />
      </div>

      {/* Mobile — tượng linh vật ở trên cùng, rộng bằng màn, mép dưới tan vào nền chung */}
      <div
        className="fixed top-[calc(52px+env(safe-area-inset-top))] inset-x-0 aspect-square max-h-[70vh] md:hidden"
        style={{ WebkitMaskImage: mobileMask, maskImage: mobileMask }}
      >
        <CrossfadeImage
          src={mascot.src1x1}
          opacity={MASCOT_OPACITY}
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
  /** Đang mở trang Hồ sơ inline trên Mobile → không có linh vật, không gợn sáng. */
  isAccountView?: boolean;
  /** Đang ở màn hình Đăng nhập (chưa có phiên) → chỉ nền chung + chim Lạc. */
  isLoginView?: boolean;
}

const WorkspaceBackdrop: React.FC<WorkspaceBackdropProps> = ({
  activeTab,
  calendarSubView,
  selectedDate,
  gender,
  isAccountView = false,
  isLoginView = false,
}) => {
  const inApp = !isLoginView && !isAccountView;
  // Điều kiện DUY NHẤT hiển thị linh vật: Lịch → Chi tiết Nhật Vận
  const showHero = inApp && activeTab === 'calendar' && calendarSubView === 'daily';
  // Gợn sáng khi chạm cung chỉ có ở Tinh Bàn
  const onChart = inApp && activeTab === 'chart';
  return (
    <div
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden bg-paper"
      aria-hidden="true"
    >
      <DongSonDrum pulseEnabled={onChart} />
      {/* Chim Lạc bay sau linh vật và các thẻ nội dung */}
      <LacFlockBurst />
      {showHero && <HeroAmbientStage selectedDate={selectedDate} gender={gender} />}
    </div>
  );
};

export default WorkspaceBackdrop;

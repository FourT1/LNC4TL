// ============================================================================
// theme/WorkspaceBackdrop.tsx — Lớp nền DUY NHẤT của cả ứng dụng (gắn ở gốc App, không cuộn).
//  Luôn được gắn phía sau Đăng nhập, Lịch, Nhật Vận, Tinh Bàn, Hồ Sơ → chuyển động của nền
//  (trống đồng quay) không bị ngắt và không nhảy chỗ khi chuyển màn hình.
//  1. DongSonDrum: mặt trống đồng trên nền giấy ngà — nền DUY NHẤT từ bản 0.3.0.
//  2. LacFlockBurst: đàn chim Lạc bay một lượt theo sự kiện (vuốt đổi ngày/tháng, đăng nhập).
// ============================================================================
import React, { useEffect, useRef, useState } from 'react';
import type { TabId } from '../../core/types';
import DongSonDrum from './DongSonDrum';
import { LacFlockBurst } from './LacBird';

/** Thời lượng crossfade ảnh nền (≤ 300ms theo plan §2.4). */
const FADE_MS = 300;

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

export interface WorkspaceBackdropProps {
  activeTab: TabId;
  /** Đang mở trang Hồ sơ inline → không gợn sáng. */
  isAccountView?: boolean;
  /** Đang ở màn hình Đăng nhập (chưa có phiên) → chỉ nền chung + chim Lạc. */
  isLoginView?: boolean;
}

const WorkspaceBackdrop: React.FC<WorkspaceBackdropProps> = ({
  activeTab,
  isAccountView = false,
  isLoginView = false,
}) => {
  const inApp = !isLoginView && !isAccountView;
  // Gợn sáng khi chạm cung chỉ có ở Tinh Bàn
  const onChart = inApp && activeTab === 'chart';
  return (
    <div
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden bg-paper"
      aria-hidden="true"
    >
      <DongSonDrum pulseEnabled={onChart} />
      {/* Chim Lạc bay sau các thẻ nội dung */}
      <LacFlockBurst />
    </div>
  );
};

export default WorkspaceBackdrop;

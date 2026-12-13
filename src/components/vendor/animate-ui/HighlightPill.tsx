// ============================================================================
// vendor/animate-ui/HighlightPill.tsx — nền tô sáng trượt giữa các nút đang chọn.
// Viết lại gọn theo ý tưởng `primitives/effects/highlight` của Animate UI
// (MIT + Commons Clause, Copyright (c) 2025 Elliot Sutton — xem LICENSE.md).
// Bản gốc ~600 dòng (hover, đo bounds, React 19); ở đây chỉ cần chế độ "click"
// nên dùng `layoutId` của Motion: nền tự trượt từ nút cũ sang nút mới.
// ============================================================================
import * as React from 'react';
import { motion, type Transition } from 'motion/react';
import { useShouldReduceMotion } from './utils';

/** Lò xo mềm, dừng gọn — gần với `spring.highlight` của bản gốc. */
const HIGHLIGHT_SPRING: Transition = { type: 'spring', stiffness: 380, damping: 32, mass: 0.8 };

export interface HighlightPillProps {
  /** Mã nhóm: các nút cùng nhóm dùng chung một nền trượt. */
  group: string;
  className?: string;
  style?: React.CSSProperties;
}

/** Đặt bên trong nút đang chọn (nút cần `relative`). */
export const HighlightPill: React.FC<HighlightPillProps> = ({ group, className, style }) => {
  const reduce = useShouldReduceMotion();
  return (
    <motion.span
      aria-hidden="true"
      layoutId={`highlight-${group}`}
      transition={reduce ? { duration: 0 } : HIGHLIGHT_SPRING}
      className={className}
      style={{ position: 'absolute', inset: 0, zIndex: 0, ...style }}
    />
  );
};

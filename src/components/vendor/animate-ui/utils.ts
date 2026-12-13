// ============================================================================
// vendor/animate-ui/utils.ts — tiện ích tối giản thay cho `utils/*` nội bộ của
// Animate UI (https://github.com/imskyleen/animate-ui), viết lại cho React 18.
// Bản gốc: MIT + Commons Clause, Copyright (c) 2025 Elliot Sutton (xem LICENSE.md).
//  - useShouldReduceMotion: theo dõi trực tiếp matchMedia (đổi cài đặt máy là cập nhật ngay).
//  - useIsInView: rút gọn, chỉ cần ref + cờ đã vào màn hình.
//  - splitGraphemes: tách theo cụm ký tự để không xé dấu tiếng Việt tổ hợp.
// ============================================================================
import * as React from 'react';
import { useInView, type UseInViewOptions } from 'motion/react';

const REDUCE_QUERY = '(prefers-reduced-motion: reduce)';

function subscribeReduce(onChange: () => void) {
  const mql = window.matchMedia(REDUCE_QUERY);
  mql.addEventListener('change', onChange);
  return () => mql.removeEventListener('change', onChange);
}

/**
 * true khi máy bật "giảm chuyển động" (prefers-reduced-motion).
 * Không dùng useReducedMotion của Motion vì hook đó chỉ đọc một lần lúc gắn component.
 */
export function useShouldReduceMotion(): boolean {
  return React.useSyncExternalStore(
    subscribeReduce,
    () => window.matchMedia(REDUCE_QUERY).matches,
    () => false,
  );
}

export interface UseIsInViewOptions {
  inView?: boolean;
  inViewOnce?: boolean;
  inViewMargin?: UseInViewOptions['margin'];
}

/** Trả về ref gắn vào phần tử và cờ "đã hiện" (inView=false → luôn coi là hiện). */
export function useIsInView<T extends Element>(options: UseIsInViewOptions = {}) {
  const { inView = false, inViewOnce = true, inViewMargin = '0px' } = options;
  const ref = React.useRef<T>(null);
  const seen = useInView(ref, { once: inViewOnce, margin: inViewMargin });
  return { ref, isInView: !inView || seen };
}

/** Tách chuỗi thành cụm ký tự hiển thị (grapheme) — giữ nguyên chữ có dấu. */
export function splitGraphemes(text: string): string[] {
  // Intl.Segmenter chưa có trong lib TS của dự án → khai báo kiểu tối thiểu tại chỗ.
  type SegmenterCtor = new (
    locale: string,
    opts: { granularity: 'grapheme' },
  ) => { segment(input: string): Iterable<{ segment: string }> };
  const Seg = (Intl as unknown as { Segmenter?: SegmenterCtor }).Segmenter;
  if (Seg) {
    return Array.from(new Seg('vi', { granularity: 'grapheme' }).segment(text), (s) => s.segment);
  }
  return Array.from(text.normalize('NFC'));
}

/** Kiểu ẩn khỏi mắt nhưng trình đọc màn hình vẫn đọc được. */
export const VISUALLY_HIDDEN: React.CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  padding: 0,
  margin: -1,
  overflow: 'hidden',
  clip: 'rect(0, 0, 0, 0)',
  whiteSpace: 'nowrap',
  border: 0,
};

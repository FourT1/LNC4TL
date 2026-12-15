// ============================================================================
// shared/useKeyboardViewport.ts — Xử lý bàn phím ảo trên điện thoại (gắn MỘT lần ở gốc app).
//  - Android: MainActivity đệm đáy bằng chiều cao bàn phím → WebView co lại (kiểu Messenger).
//    Hook này suy ra "bàn phím đang mở" từ việc khung nhìn thấp đi so với lúc cao nhất.
//  - Gắn html[data-keyboard="open"|"closed"] để CSS ẩn thanh tab và bỏ đệm safe-area trùng.
//  - Bàn phím mở: cuộn ô đang nhập vào tầm nhìn BÊN TRONG vùng cuộn của nó.
//  - Bàn phím đóng / ô mất focus: đưa vị trí cuộn của html, body, #root về 0. WebView tự cuộn
//    các phần tử này để lộ ô nhập (dù overflow:hidden) và không tự trả lại → hở khoảng trống.
// ============================================================================
import { useEffect } from 'react';

/** Khung nhìn thấp hơn mức cao nhất quá ngưỡng này (px) thì coi là bàn phím đang mở. */
const KEYBOARD_MIN_HEIGHT = 120;

const isEditable = (el: Element | null): el is HTMLElement => {
  if (!el || !(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true;
  if (el instanceof HTMLTextAreaElement) return true;
  if (el instanceof HTMLInputElement) {
    return !['button', 'checkbox', 'radio', 'range', 'file', 'submit', 'reset', 'color'].includes(el.type);
  }
  return false;
};

/** Trả trang về đúng vị trí gốc: khung app luôn vừa khít khung nhìn nên mọi độ lệch đều là sai. */
const resetPageScroll = () => {
  const targets = [document.documentElement, document.body, document.getElementById('root')];
  for (const el of targets) {
    if (!el) continue;
    if (el.scrollTop !== 0) el.scrollTop = 0;
    if (el.scrollLeft !== 0) el.scrollLeft = 0;
  }
  if (window.scrollY !== 0 || window.scrollX !== 0) window.scrollTo(0, 0);
};

export function useKeyboardViewport(): void {
  useEffect(() => {
    // Chỉ áp dụng cho thiết bị chạm (điện thoại): trên máy tính, thu nhỏ cửa sổ không phải là bàn phím.
    const touchDevice =
      /Android|iPhone|iPad/i.test(navigator.userAgent) ||
      (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);
    if (!touchDevice) return;

    const root = document.documentElement;
    const vv = window.visualViewport;
    const viewportHeight = () => vv?.height ?? window.innerHeight;

    // Chiều cao lớn nhất từng thấy ở bề ngang hiện tại = chiều cao khi KHÔNG có bàn phím.
    let baseWidth = window.innerWidth;
    let baseHeight = viewportHeight();
    let open = false;
    const timers: number[] = [];

    const later = (fn: () => void, ms: number) => {
      timers.push(window.setTimeout(fn, ms));
    };

    const revealFocused = () => {
      const el = document.activeElement;
      if (!isEditable(el)) return;
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      // scrollIntoView có thể kéo cả trang theo → trả trang về 0, chỉ giữ cuộn trong hộp thoại.
      resetPageScroll();
    };

    const update = () => {
      // Xoay máy / đổi bề ngang → đo lại mốc chiều cao.
      if (window.innerWidth !== baseWidth) {
        baseWidth = window.innerWidth;
        baseHeight = viewportHeight();
      }
      const h = viewportHeight();
      if (h > baseHeight) baseHeight = h;
      const nextOpen = baseHeight - h > KEYBOARD_MIN_HEIGHT;
      if (nextOpen === open) {
        if (!open) resetPageScroll();
        return;
      }
      open = nextOpen;
      root.dataset.keyboard = open ? 'open' : 'closed';
      if (open) {
        later(revealFocused, 60);
      } else {
        // Đặt lại ngay và thêm 2 nhịp sau khi hoạt ảnh bàn phím kết thúc.
        resetPageScroll();
        later(resetPageScroll, 120);
        later(resetPageScroll, 350);
      }
    };

    const onFocusIn = () => {
      if (open) later(revealFocused, 60);
    };
    const onFocusOut = () => {
      later(() => {
        if (!open || !isEditable(document.activeElement)) resetPageScroll();
      }, 150);
    };
    // Trang không bao giờ được cuộn (chỉ các vùng overflow-y-auto bên trong mới cuộn).
    const onWindowScroll = () => {
      if (!open) resetPageScroll();
    };

    root.dataset.keyboard = 'closed';
    vv?.addEventListener('resize', update);
    vv?.addEventListener('scroll', onWindowScroll);
    window.addEventListener('resize', update);
    window.addEventListener('scroll', onWindowScroll, { passive: true });
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      vv?.removeEventListener('resize', update);
      vv?.removeEventListener('scroll', onWindowScroll);
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', onWindowScroll);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      delete root.dataset.keyboard;
    };
  }, []);
}

export default useKeyboardViewport;

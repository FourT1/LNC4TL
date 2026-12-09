import { useEffect, useRef } from 'react';

type KeyTarget = 'window' | 'document';

interface KeyboardShortcutOptions {
  /** Chỉ lắng nghe khi `enabled` = true (mặc định true). */
  enabled?: boolean;
  /** Gắn listener vào `window` (mặc định) hay `document`. */
  target?: KeyTarget;
}

/**
 * Gắn một listener `keydown` toàn cục, tự gỡ khi unmount hoặc khi `enabled` = false.
 * Handler luôn là bản mới nhất (lưu qua ref) nên không cần khai báo dependency.
 */
export function useKeyboardShortcut(
  handler: (e: KeyboardEvent) => void,
  { enabled = true, target = 'window' }: KeyboardShortcutOptions = {},
): void {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    if (!enabled) return;
    const el: Window | Document = target === 'document' ? document : window;
    const onKeyDown = (e: Event) => handlerRef.current(e as KeyboardEvent);
    el.addEventListener('keydown', onKeyDown);
    return () => el.removeEventListener('keydown', onKeyDown);
  }, [enabled, target]);
}

/** Gọi `onEscape` khi người dùng nhấn phím Esc (chỉ khi `enabled`). */
export function useEscapeKey(
  onEscape: () => void,
  enabled = true,
  target: KeyTarget = 'window',
): void {
  useKeyboardShortcut(
    (e) => {
      if (e.key === 'Escape') onEscape();
    },
    { enabled, target },
  );
}

/** Con trỏ đang nằm trong ô nhập liệu (input/textarea/select/contentEditable)? */
export function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  return Boolean(
    el &&
      (el.tagName === 'INPUT' ||
        el.tagName === 'TEXTAREA' ||
        el.tagName === 'SELECT' ||
        el.isContentEditable),
  );
}

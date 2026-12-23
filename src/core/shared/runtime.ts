// ============================================================================
// shared/runtime.ts — Nhận diện môi trường chạy (Tauri hay trình duyệt thuần)
// Thuần TypeScript, không import React.
// ============================================================================

import { invoke } from '@tauri-apps/api/core';

/** Có đang chạy trong Tauri (có IPC) hay trình duyệt thuần */
export const isTauriRuntime = (): boolean =>
  typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

/** Đang chạy trên Android (WebView của app Tauri hoặc trình duyệt Android) */
export const isAndroidRuntime = (): boolean =>
  typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent || '');

/**
 * Mở URL trên trình duyệt web mặc định của hệ điều hành (Chrome, Edge, Firefox...).
 * Android dùng cầu nối Kotlin `LncSettings.openUrl`; Windows gọi lệnh Rust `open_external_url`;
 * lỗi hoặc chạy web thì dùng window.open.
 */
export async function openExternalUrl(url: string): Promise<void> {
  if (!url) return;
  const bridge = (window as unknown as { LncSettings?: { openUrl?(url: string): boolean } }).LncSettings;
  if (bridge?.openUrl?.(url)) return;
  if (isTauriRuntime()) {
    try {
      await invoke('open_external_url', { url });
      return;
    } catch (err) {
      console.error('[OpenUrl] invoke error:', err);
    }
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

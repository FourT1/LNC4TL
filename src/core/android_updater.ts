// ============================================================================
// android_updater.ts — Cầu nối tới phần tự cập nhật APK viết bằng Kotlin (ApkUpdater.kt)
// Thuần TypeScript, không import React.
// ============================================================================

/** Trạng thái của một lượt tải và cài bản cập nhật */
export type ApkUpdateEvent =
  | { type: 'progress'; percent: number }
  | { type: 'downloaded' }
  | { type: 'need-permission' }
  | { type: 'installing' }
  | { type: 'error'; message: string };

interface NativeApkUpdater {
  isAvailable(): boolean;
  download(url: string): void;
  install(): void;
}

declare global {
  interface Window {
    LncUpdater?: NativeApkUpdater;
    __lncUpdaterEvent?: (type: string, value: string) => void;
  }
}

/** App Android có cầu nối tự cập nhật (MainActivity gắn window.LncUpdater) hay không */
export function hasNativeApkUpdater(): boolean {
  try {
    return typeof window !== 'undefined' && Boolean(window.LncUpdater?.isAvailable());
  } catch {
    return false;
  }
}

/** Đăng ký nhận sự kiện tải/cài; trả về hàm huỷ đăng ký */
export function subscribeApkUpdateEvents(listener: (e: ApkUpdateEvent) => void): () => void {
  const handler = (type: string, value: string) => {
    switch (type) {
      case 'progress':
        listener({ type: 'progress', percent: Math.max(0, Math.min(100, Number(value) || 0)) });
        break;
      case 'downloaded':
      case 'need-permission':
      case 'installing':
        listener({ type });
        break;
      case 'error':
        listener({ type: 'error', message: value || 'Cập nhật thất bại' });
        break;
    }
  };
  window.__lncUpdaterEvent = handler;
  return () => {
    if (window.__lncUpdaterEvent === handler) delete window.__lncUpdaterEvent;
  };
}

/** Bắt đầu tải APK (url đã qua sanitizeUpdateDownloadUrl) rồi mở trình cài */
export function startApkDownload(url: string): void {
  window.LncUpdater?.download(url);
}

/** Mở lại trình cài cho tệp đã tải (sau khi người dùng cấp quyền cài) */
export function retryApkInstall(): void {
  window.LncUpdater?.install();
}

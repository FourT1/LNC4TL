// ============================================================================
// version.ts — Quản lý phiên bản phần mềm & Thông tin cập nhật (LNC4TL)
// ============================================================================

// Lấy từ src-tauri/tauri.conf.json lúc build (vite.config.ts → define); không ghi tay ở đây.
export const CURRENT_APP_VERSION: string = __APP_VERSION__;
export const CURRENT_BUILD_DATE: string = __APP_BUILD_DATE__;

export interface AppVersionInfo {
  latestVersion: string;
  downloadUrl?: string;
  changelog?: string;
  releasedAt?: string;
}

/**
 * So sánh 2 chuỗi phiên bản dạng semver (ví dụ '0.1.1' > '0.1.0')
 * Trả về 1 nếu v1 > v2, -1 nếu v1 < v2, 0 nếu bằng nhau.
 */
export function compareVersions(v1: string, v2: string): number {
  const parts1 = (v1 || '').replace(/^[^\d]*/, '').split('.').map((p) => parseInt(p, 10) || 0);
  const parts2 = (v2 || '').replace(/^[^\d]*/, '').split('.').map((p) => parseInt(p, 10) || 0);
  const maxLen = Math.max(parts1.length, parts2.length);

  for (let i = 0; i < maxLen; i++) {
    const num1 = parts1[i] ?? 0;
    const num2 = parts2[i] ?? 0;
    if (num1 > num2) return 1;
    if (num1 < num2) return -1;
  }
  return 0;
}

/**
 * Kiểm tra xem phiên bản từ xa có mới hơn phiên bản hiện tại trên máy hay không
 */
export function isNewerVersionAvailable(latestVersion: string): boolean {
  if (!latestVersion) return false;
  return compareVersions(latestVersion, CURRENT_APP_VERSION) > 0;
}

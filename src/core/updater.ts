import { CURRENT_APP_VERSION, isNewerVersionAvailable, type AppVersionInfo } from './version';
import { getCloudSyncConfig, isAppsScriptUrl, openExternalUrl, GOOGLE_DRIVE_FOLDER_BROWSER_URL } from '../data/db';

const APP_VERSION_STORAGE_KEY = 'lnc4tl:latest_app_version_v1';

export interface UpdateCheckResult {
  hasUpdate: boolean;
  currentVersion: string;
  latestVersion: string;
  downloadUrl: string;
  changelog: string;
  releasedAt?: string;
}

/** Danh sách tên miền HTTPS được phép mở khi tải bản cập nhật (chặn link độc hại / RCE) */
const ALLOWED_UPDATE_HOSTS = new Set([
  'drive.google.com',
  'github.com',
  'objects.githubusercontent.com',
  'release-assets.githubusercontent.com',
]);

/** Xác thực URL tải cập nhật: bắt buộc HTTPS và thuộc tên miền tin cậy */
export function sanitizeUpdateDownloadUrl(rawUrl?: string): string {
  const candidate = (rawUrl || '').trim();
  if (!candidate) return GOOGLE_DRIVE_FOLDER_BROWSER_URL;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' && ALLOWED_UPDATE_HOSTS.has(parsed.hostname.toLowerCase())) {
      return candidate;
    }
  } catch {
    // URL không hợp lệ -> rơi về link mặc định an toàn
  }
  return GOOGLE_DRIVE_FOLDER_BROWSER_URL;
}

/** Đọc thông tin phiên bản mới nhất từ bộ nhớ cache cục bộ */
export function getCachedUpdateInfo(): UpdateCheckResult | null {
  try {
    const raw = localStorage.getItem(APP_VERSION_STORAGE_KEY);
    if (!raw) return null;
    const info = JSON.parse(raw) as AppVersionInfo;
    const hasUpdate = isNewerVersionAvailable(info.latestVersion);
    return {
      hasUpdate,
      currentVersion: CURRENT_APP_VERSION,
      latestVersion: info.latestVersion || CURRENT_APP_VERSION,
      downloadUrl: sanitizeUpdateDownloadUrl(info.downloadUrl),
      changelog: info.changelog || 'Bản cập nhật tính năng mới từ Lưu Nhật Các',
      releasedAt: info.releasedAt,
    };
  } catch {
    return null;
  }
}

/** Lưu thông tin phiên bản mới vào cache */
export function cacheUpdateInfo(info: AppVersionInfo): void {
  try {
    localStorage.setItem(APP_VERSION_STORAGE_KEY, JSON.stringify(info));
  } catch {
    // ignore
  }
}

/** Kiểm tra cập nhật phần mềm trực tiếp từ Google Apps Script Web App */
export async function checkForAppUpdate(): Promise<UpdateCheckResult> {
  const cfg = getCloudSyncConfig();
  const scriptUrl = cfg.folderPath;

  // Nếu chưa có Web App URL thì kiểm tra cache
  if (!scriptUrl || !isAppsScriptUrl(scriptUrl)) {
    const cached = getCachedUpdateInfo();
    return (
      cached || {
        hasUpdate: false,
        currentVersion: CURRENT_APP_VERSION,
        latestVersion: CURRENT_APP_VERSION,
        downloadUrl: GOOGLE_DRIVE_FOLDER_BROWSER_URL,
        changelog: '',
      }
    );
  }

  try {
    const res = await fetch(scriptUrl.trim(), {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'check_update' }),
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const json = (await res.json()) as {
      ok?: boolean;
      versionInfo?: AppVersionInfo;
    };

    if (json && json.versionInfo && json.versionInfo.latestVersion) {
      const safeInfo: AppVersionInfo = {
        ...json.versionInfo,
        downloadUrl: sanitizeUpdateDownloadUrl(json.versionInfo.downloadUrl),
      };
      cacheUpdateInfo(safeInfo);
      const hasUpdate = isNewerVersionAvailable(safeInfo.latestVersion);
      return {
        hasUpdate,
        currentVersion: CURRENT_APP_VERSION,
        latestVersion: safeInfo.latestVersion,
        downloadUrl: safeInfo.downloadUrl || GOOGLE_DRIVE_FOLDER_BROWSER_URL,
        changelog: safeInfo.changelog || 'Bản cập nhật tính năng mới từ Lưu Nhật Các',
        releasedAt: safeInfo.releasedAt,
      };
    }
  } catch (err) {
    console.warn('[Updater] Check update failed:', err);
  }

  // Fallback to cache if network fails
  const cached = getCachedUpdateInfo();
  return (
    cached || {
      hasUpdate: false,
      currentVersion: CURRENT_APP_VERSION,
      latestVersion: CURRENT_APP_VERSION,
      downloadUrl: GOOGLE_DRIVE_FOLDER_BROWSER_URL,
      changelog: '',
    }
  );
}

/** Tải và cài đặt bản cập nhật: Mở thư mục / link tải trực tiếp trên trình duyệt (đã kiểm duyệt miền tin cậy) */
export function openUpdateDownload(downloadUrl?: string): void {
  const target = sanitizeUpdateDownloadUrl(downloadUrl);
  void openExternalUrl(target);
}

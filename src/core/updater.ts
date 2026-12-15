import { CURRENT_APP_VERSION, isNewerVersionAvailable, type AppVersionInfo } from './version';
import { fetchWithTimeout } from './shared/http';
import { isAndroidRuntime, openExternalUrl } from './shared/runtime';
import { safeTrim } from './shared/text';

const APP_VERSION_STORAGE_KEY = 'lnc4tl:latest_app_version_v2';

/** Đường dẫn trang phát hành GitHub Releases mặc định của Lưu Nhật Các */
export const GITHUB_RELEASES_PAGE_URL = 'https://github.com/FourT1/LNC4TL/releases/latest';

/** Endpoint GitHub REST API lấy bản phát hành mới nhất */
const GITHUB_RELEASES_API_URL = 'https://api.github.com/repos/FourT1/LNC4TL/releases/latest';

export interface UpdateCheckResult {
  hasUpdate: boolean;
  currentVersion: string;
  latestVersion: string;
  downloadUrl: string;
  changelog: string;
  releasedAt?: string;
}

interface GitHubReleaseAsset {
  name?: string;
  browser_download_url?: string;
}

interface GitHubReleaseResponse {
  tag_name?: string;
  name?: string;
  body?: string;
  html_url?: string;
  published_at?: string;
  draft?: boolean;
  prerelease?: boolean;
  assets?: GitHubReleaseAsset[];
}

/** Danh sách tên miền HTTPS được phép mở khi tải bản cập nhật (chặn link độc hại / RCE) */
const ALLOWED_UPDATE_HOSTS = new Set([
  'github.com',
  'objects.githubusercontent.com',
  'release-assets.githubusercontent.com',
]);

/** Xác thực URL tải cập nhật: bắt buộc HTTPS và thuộc tên miền GitHub tin cậy */
export function sanitizeUpdateDownloadUrl(rawUrl?: string): string {
  const candidate = safeTrim(rawUrl);
  if (!candidate) return GITHUB_RELEASES_PAGE_URL;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' && ALLOWED_UPDATE_HOSTS.has(parsed.hostname.toLowerCase())) {
      return candidate;
    }
  } catch {
    // URL không hợp lệ -> rơi về trang GitHub Releases mặc định an toàn
  }
  return GITHUB_RELEASES_PAGE_URL;
}

/** Bản phát hành có tệp cài cho nền tảng đang chạy không (Android: `.apk`, Windows: `.exe`/`.msi`) */
function hasInstallerForPlatform(release: GitHubReleaseResponse): boolean {
  const assets = Array.isArray(release.assets) ? release.assets : [];
  const wantApk = isAndroidRuntime();
  return assets.some((a) => {
    const name = (a.name || '').toLowerCase();
    if (!a.browser_download_url) return false;
    return wantApk ? name.endsWith('.apk') : name.endsWith('.exe') || name.endsWith('.msi');
  });
}

/** Chọn tệp cài theo nền tảng: Android lấy `.apk`, Windows lấy `.exe`/`.msi` */
function pickReleaseDownloadUrl(release: GitHubReleaseResponse): string {
  const assets = Array.isArray(release.assets) ? release.assets : [];
  const wantApk = isAndroidRuntime();
  const installer = assets.find((a) => {
    const name = (a.name || '').toLowerCase();
    if (!a.browser_download_url) return false;
    return wantApk ? name.endsWith('.apk') : name.endsWith('.exe') || name.endsWith('.msi');
  });
  return sanitizeUpdateDownloadUrl(installer?.browser_download_url || release.html_url);
}

/** Trả về kết quả mặc định khi chưa có bản cập nhật mới */
function buildNoUpdateResult(): UpdateCheckResult {
  return {
    hasUpdate: false,
    currentVersion: CURRENT_APP_VERSION,
    latestVersion: CURRENT_APP_VERSION,
    downloadUrl: GITHUB_RELEASES_PAGE_URL,
    changelog: '',
  };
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

/** Kiểm tra cập nhật phần mềm qua GitHub Releases */
export async function checkForAppUpdate(): Promise<UpdateCheckResult> {
  try {
    // timeoutMs: 0 = không giới hạn thời gian chờ (giữ như trước)
    const res = await fetchWithTimeout(GITHUB_RELEASES_API_URL, {
      method: 'GET',
      headers: { Accept: 'application/vnd.github+json' },
      timeoutMs: 0,
    });

    if (res.status === 404) {
      // Chưa có bản phát hành công khai trên GitHub Releases
      return getCachedUpdateInfo() || buildNoUpdateResult();
    }

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const release = (await res.json()) as GitHubReleaseResponse;
    const normalizedTag = (release.tag_name || '').trim().replace(/^v/i, '');

    // Từ 0.2.1 bản phát hành có thể chỉ kèm APK (tạm dừng bản máy tính): nền tảng không có
    // tệp cài trong bản mới nhất thì coi như chưa có bản cập nhật, không báo sai.
    if (!release.draft && !release.prerelease && normalizedTag && !hasInstallerForPlatform(release)) {
      return buildNoUpdateResult();
    }

    if (!release.draft && !release.prerelease && normalizedTag) {
      const safeInfo: AppVersionInfo = {
        latestVersion: normalizedTag,
        downloadUrl: pickReleaseDownloadUrl(release),
        changelog:
          (release.body || release.name || '').trim() ||
          'Bản cập nhật tính năng mới từ Lưu Nhật Các',
        releasedAt: release.published_at,
      };
      cacheUpdateInfo(safeInfo);
      return {
        hasUpdate: isNewerVersionAvailable(safeInfo.latestVersion),
        currentVersion: CURRENT_APP_VERSION,
        latestVersion: safeInfo.latestVersion,
        downloadUrl: safeInfo.downloadUrl || GITHUB_RELEASES_PAGE_URL,
        changelog: safeInfo.changelog || 'Bản cập nhật tính năng mới từ Lưu Nhật Các',
        releasedAt: safeInfo.releasedAt,
      };
    }
  } catch (err) {
    console.warn('[Updater] Check update via GitHub Releases failed:', err);
  }

  // Dùng lại cache cục bộ nếu kiểm tra mạng thất bại
  return getCachedUpdateInfo() || buildNoUpdateResult();
}

/** Tải và cài đặt bản cập nhật: mở link GitHub Releases trên trình duyệt (đã kiểm duyệt miền tin cậy) */
export function openUpdateDownload(downloadUrl?: string): void {
  const target = sanitizeUpdateDownloadUrl(downloadUrl);
  void openExternalUrl(target);
}

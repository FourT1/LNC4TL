// ============================================================================
// data/weather/location_probes.ts — Quyền vị trí & đọc GPS
//  - Android: plugin chính thức tauri-plugin-geolocation.
//  - Trình duyệt (chạy thử giao diện): navigator.geolocation.
//  - Bản máy tính: không hỗ trợ GPS, chỉ chọn tỉnh/thành.
// ============================================================================

import {
  checkPermissions,
  getCurrentPosition,
  requestPermissions,
  type PermissionStatus,
} from '@tauri-apps/plugin-geolocation';
import { isAndroidRuntime, isTauriRuntime } from '../../core/shared/runtime';

/** Chờ GPS tối đa 10 giây */
const GPS_TIMEOUT_MS = 10_000;
/** Chấp nhận vị trí hệ thống vừa đo trong 1 phút (ra kết quả ngay, đỡ tốn pin) */
const GPS_MAX_AGE_MS = 60_000;

/**
 * Lý do không có vị trí GPS:
 * - `denied`: chưa cho phép, còn hỏi lại được.
 * - `blocked`: từ chối vĩnh viễn, phải bật trong Cài đặt của app.
 * - `services-off`: công tắc Vị trí của máy đang tắt.
 * - `unavailable`: có quyền nhưng quá 10 giây không ra kết quả.
 */
export type GpsIssue = 'denied' | 'blocked' | 'services-off' | 'unavailable';

export type GpsResult = { ok: true; lat: number; lon: number } | { ok: false; issue: GpsIssue };

interface LncSettingsBridge {
  openAppPermissions(): boolean;
  openLocationServices(): boolean;
}

const usePlugin = (): boolean => isTauriRuntime() && isAndroidRuntime();

/** Máy này có đọc GPS được không (ẩn nút "Bật vị trí" nếu không) */
export const isGpsSupported = (): boolean =>
  usePlugin() || (!isTauriRuntime() && typeof navigator !== 'undefined' && 'geolocation' in navigator);

const fail = (issue: GpsIssue): GpsResult => ({ ok: false, issue });

/** Mức "Gần đúng" (Android 12+) cũng đủ cho dự báo thời tiết */
const isGranted = (p: PermissionStatus): boolean =>
  p.location === 'granted' || p.coarseLocation === 'granted';

/** Plugin báo lỗi "Location services are disabled." / "Location disabled." khi Vị trí của máy tắt */
const issueFromPluginError = (err: unknown): GpsIssue =>
  /disabled/i.test(err instanceof Error ? err.message : String(err)) ? 'services-off' : 'unavailable';

async function readGpsFromPlugin(ask: boolean): Promise<GpsResult> {
  try {
    let status = await checkPermissions();
    if (!isGranted(status) && ask) status = await requestPermissions(['location']);
    if (!isGranted(status)) return fail(status.location === 'denied' ? 'blocked' : 'denied');

    // Đồng hồ riêng phòng khi plugin không trả lời đúng hạn
    const pos = await Promise.race([
      getCurrentPosition({ enableHighAccuracy: true, timeout: GPS_TIMEOUT_MS, maximumAge: GPS_MAX_AGE_MS }),
      new Promise<never>((_, reject) => {
        window.setTimeout(() => reject(new Error('timeout')), GPS_TIMEOUT_MS + 500);
      }),
    ]);
    return { ok: true, lat: pos.coords.latitude, lon: pos.coords.longitude };
  } catch (err) {
    return fail(issueFromPluginError(err));
  }
}

async function readGpsFromBrowser(ask: boolean): Promise<GpsResult> {
  if (!ask) {
    const state = await navigator.permissions?.query({ name: 'geolocation' }).catch(() => null);
    if (state?.state !== 'granted') return fail(state?.state === 'denied' ? 'blocked' : 'denied');
  }
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ ok: true, lat: pos.coords.latitude, lon: pos.coords.longitude }),
      (err) => resolve(fail(err.code === err.PERMISSION_DENIED ? 'blocked' : 'unavailable')),
      { enableHighAccuracy: true, timeout: GPS_TIMEOUT_MS, maximumAge: GPS_MAX_AGE_MS }
    );
  });
}

/** Đọc GPS. `ask = true` chỉ khi người dùng vừa bấm nút: lúc đó mới được hiện hộp thoại xin quyền. */
export async function readGps(ask: boolean): Promise<GpsResult> {
  if (!isGpsSupported()) return fail('unavailable');
  return usePlugin() ? readGpsFromPlugin(ask) : readGpsFromBrowser(ask);
}

/** Mở trang Cài đặt Android ứng với lỗi (cầu nối Kotlin `LncSettings`); false nếu không mở được */
export function openSettingsForIssue(issue: GpsIssue): boolean {
  const bridge = (window as unknown as { LncSettings?: LncSettingsBridge }).LncSettings;
  if (!bridge) return false;
  return issue === 'services-off' ? bridge.openLocationServices() : bridge.openAppPermissions();
}

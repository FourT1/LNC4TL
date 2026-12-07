// ============================================================================
// db/cloud_sync_service.ts — Đồng bộ Cloud (Google Apps Script / Thư mục Drive)
// ============================================================================

import { open } from '@tauri-apps/plugin-dialog';
import type { CloudSyncConfig } from '../../core/types';
import { DEFAULT_FAMILY_ID } from '../../core/auth';
import { familyScopedKey, getCurrentFamilyId, isTauriRuntime } from './connection';
import {
  DEFAULT_GOOGLE_DRIVE_URL,
  GOOGLE_DRIVE_FOLDER_BROWSER_URL,
} from './gas_template';

const CLOUD_SYNC_CFG_KEY = 'lnc4tl:cloud_sync_config_v1';

/** Kiểm tra xem đường dẫn có phải là Google Apps Script Web App URL (Phương án A) hay không */
export function isAppsScriptUrl(pathOrUrl: string): boolean {
  const s = (pathOrUrl || '').trim();
  return (
    s.startsWith('https://script.google.com/') ||
    s.startsWith('https://script.googleusercontent.com/')
  );
}

/** Kiểm tra xem đường dẫn có phải là link xem thư mục Google Drive trên Web thông thường hay không */
export function isGoogleDriveFolderWebUrl(pathOrUrl: string): boolean {
  const s = (pathOrUrl || '').trim();
  return (s.startsWith('http://') || s.startsWith('https://')) && !isAppsScriptUrl(s);
}

/** Đọc cấu hình thư mục đồng bộ Cloud theo từng gia đình */
export function getCloudSyncConfig(): CloudSyncConfig {
  const famId = getCurrentFamilyId();
  const defaultUrl = famId === DEFAULT_FAMILY_ID ? DEFAULT_GOOGLE_DRIVE_URL : '';
  try {
    const raw = localStorage.getItem(familyScopedKey(CLOUD_SYNC_CFG_KEY, famId));
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CloudSyncConfig>;
      let path = (parsed.folderPath ?? '').trim() || defaultUrl;
      if (famId === DEFAULT_FAMILY_ID && path === GOOGLE_DRIVE_FOLDER_BROWSER_URL) {
        path = DEFAULT_GOOGLE_DRIVE_URL;
      }
      const isWeb = path.startsWith('http://') || path.startsWith('https://');
      return {
        folderPath: path,
        isWebUrl: isWeb,
        lastSyncCycle: parsed.lastSyncCycle ?? '',
        lastSyncTime: parsed.lastSyncTime ?? (isWeb ? 'Google Drive Web API' : 'Chưa đồng bộ'),
      };
    }
  } catch {
    // ignore
  }
  return {
    folderPath: defaultUrl,
    isWebUrl: Boolean(defaultUrl),
    lastSyncCycle: '',
    lastSyncTime: defaultUrl ? 'Google Drive Web API' : 'Chưa cấu hình đồng bộ',
  };
}

/** Lưu cấu hình thư mục / link Google Drive đồng bộ Cloud riêng cho gia đình hiện tại */
export function saveCloudSyncConfig(cfg: CloudSyncConfig): void {
  const isWeb = cfg.folderPath.startsWith('http://') || cfg.folderPath.startsWith('https://');
  localStorage.setItem(
    familyScopedKey(CLOUD_SYNC_CFG_KEY),
    JSON.stringify({
      ...cfg,
      folderPath: cfg.folderPath.trim(),
      isWebUrl: isWeb,
    })
  );
}

/** Cập nhật đường dẫn / link Google Drive và lưu lại cho gia đình hiện tại */
export function setCloudSyncFolderOrUrl(pathOrUrl: string): CloudSyncConfig {
  const famId = getCurrentFamilyId();
  const fallback = famId === DEFAULT_FAMILY_ID ? DEFAULT_GOOGLE_DRIVE_URL : '';
  const trimmed = (pathOrUrl || '').trim() || fallback;
  const isWeb = trimmed.startsWith('http://') || trimmed.startsWith('https://');
  const current = getCloudSyncConfig();
  const updated: CloudSyncConfig = {
    ...current,
    folderPath: trimmed,
    isWebUrl: isWeb,
  };
  saveCloudSyncConfig(updated);
  return updated;
}

/** Mở hộp thoại chọn thư mục Google Drive / OneDrive / Dropbox trên máy tính */
export async function pickCloudSyncFolder(): Promise<string | null> {
  if (!isTauriRuntime()) {
    return null;
  }
  const selected = await open({
    directory: true,
    multiple: false,
    title: 'Chọn thư mục đồng bộ Google Drive / OneDrive trên máy tính',
  });
  if (typeof selected === 'string' && selected.trim()) {
    const updated = setCloudSyncFolderOrUrl(selected.trim());
    return updated.folderPath;
  }
  return null;
}

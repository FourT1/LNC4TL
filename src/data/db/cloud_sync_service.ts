// ============================================================================
// db/cloud_sync_service.ts — Đồng bộ Cloud (Google Apps Script / Thư mục Drive)
// ============================================================================

import { invoke } from '@tauri-apps/api/core';
import { open } from '@tauri-apps/plugin-dialog';
import type {
  CloudSyncConfig,
  GoldLogEntry,
  PersonId,
  TransactionRecord,
} from '../../core/types';
import { DEFAULT_FAMILY_ID } from '../../core/auth';
import { mergeGoldLogEntries, mergeTransactionLists } from '../../core/expense_engine';
import { getMorningCycleKey } from '../morning_news';
import { familyScopedKey, getCurrentFamilyId, isTauriRuntime, pad2 } from './connection';
import {
  DEFAULT_GOOGLE_DRIVE_URL,
  GOOGLE_DRIVE_FOLDER_BROWSER_URL,
} from './gas_template';
import {
  getAllTransactions,
  getGoldVaultLogs,
  saveMergedDataToLocalDb,
} from './expenses_gold_store';

const CLOUD_SYNC_CFG_KEY = 'lnc4tl:cloud_sync_config_v1';
const DELETED_TX_IDS_KEY = 'lnc4tl:deleted_tx_ids_v1';

interface CloudSyncPayload {
  personId: PersonId;
  updatedAt: string;
  cycleKey: string;
  transactions: TransactionRecord[];
  goldLogs?: GoldLogEntry[];
  deletedIds: string[];
}

function getDeletedTxIds(): string[] {
  try {
    const raw = localStorage.getItem(familyScopedKey(DELETED_TX_IDS_KEY));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addDeletedTxId(id: string): void {
  const set = new Set(getDeletedTxIds());
  set.add(id);
  localStorage.setItem(familyScopedKey(DELETED_TX_IDS_KEY), JSON.stringify(Array.from(set)));
}

function mergeDeletedTxIds(remoteDeletedIds: string[]): Set<string> {
  const set = new Set(getDeletedTxIds());
  for (const id of remoteDeletedIds) {
    if (id) set.add(id);
  }
  localStorage.setItem(familyScopedKey(DELETED_TX_IDS_KEY), JSON.stringify(Array.from(set)));
  return set;
}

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

/** Đồng bộ 2 chiều tự động qua Google Apps Script Web App (Phương án A) */
async function syncViaGoogleAppsScript(scriptUrl: string): Promise<{
  ok: boolean;
  message: string;
  totalSynced: number;
}> {
  const localTransactions = await getAllTransactions();
  const localGoldLogs = await getGoldVaultLogs();
  const localDeleted = getDeletedTxIds();
  const now = new Date();
  const cycleKey = getMorningCycleKey(now);

  const response = await fetch(scriptUrl.trim(), {
    method: 'POST',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({
      updatedAt: now.toISOString(),
      cycleKey,
      transactions: localTransactions,
      goldLogs: localGoldLogs,
      deletedIds: localDeleted,
    }),
  });

  if (!response.ok) {
    throw new Error(`Google Apps Script trả về mã lỗi HTTP ${response.status}`);
  }

  const rawText = await response.text();
  let parsed: {
    ok?: boolean;
    data?: Record<string, Partial<CloudSyncPayload> | null>;
    versionInfo?: any;
  };
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error(
      'Phản hồi từ Web App không phải JSON hợp lệ. Hãy kiểm tra quyền truy cập Web App là "Anyone" (Bất kỳ ai).'
    );
  }

  if (parsed && parsed.versionInfo) {
    try {
      localStorage.setItem('lnc4tl:latest_app_version_v1', JSON.stringify(parsed.versionInfo));
    } catch {
      // ignore
    }
  }

  const remoteTransactions: TransactionRecord[] = [];
  const remoteGoldLogs: GoldLogEntry[] = [];
  const remoteDeleted: string[] = [];

  if (parsed && parsed.data) {
    for (const person of ['T', 'L'] as PersonId[]) {
      const pData = parsed.data[person];
      if (pData) {
        if (Array.isArray(pData.transactions)) remoteTransactions.push(...pData.transactions);
        if (Array.isArray(pData.goldLogs)) remoteGoldLogs.push(...pData.goldLogs);
        if (Array.isArray(pData.deletedIds)) remoteDeleted.push(...pData.deletedIds);
      }
    }
  }

  const deletedSet = mergeDeletedTxIds(remoteDeleted);
  const mergedAll = mergeTransactionLists(localTransactions, remoteTransactions).filter(
    (tx) => !deletedSet.has(tx.id)
  );
  const mergedGold = mergeGoldLogEntries(localGoldLogs, remoteGoldLogs);

  await saveMergedDataToLocalDb(mergedAll, mergedGold, deletedSet);

  const timeStr = `${pad2(now.getDate())}/${pad2(now.getMonth() + 1)}/${now.getFullYear()} ${pad2(
    now.getHours()
  )}:${pad2(now.getMinutes())}`;

  saveCloudSyncConfig({
    folderPath: scriptUrl.trim(),
    isWebUrl: true,
    lastSyncCycle: cycleKey,
    lastSyncTime: timeStr,
  });

  return {
    ok: true,
    message: `Đã đồng bộ tự động qua Google Drive Web API (${mergedAll.length} giao dịch, ${mergedGold.length} bản ghi vàng) lúc ${timeStr}.`,
    totalSynced: mergedAll.length,
  };
}

/** Xuất 2 file snapshot `transactions_T.json` và `transactions_L.json` ra thư mục Cloud hoặc đẩy lên Apps Script */
export async function exportLocalSnapshotsToCloud(folderPath: string): Promise<void> {
  if (!folderPath) return;

  if (isAppsScriptUrl(folderPath)) {
    await syncViaGoogleAppsScript(folderPath);
    return;
  }

  if (folderPath.startsWith('http://') || folderPath.startsWith('https://')) {
    return;
  }

  if (!isTauriRuntime()) return;

  const all = await getAllTransactions();
  const goldLogs = await getGoldVaultLogs();
  const deletedIds = getDeletedTxIds();
  const nowIso = new Date().toISOString();
  const cycleKey = getMorningCycleKey(new Date());

  for (const person of ['T', 'L'] as PersonId[]) {
    const payload: CloudSyncPayload = {
      personId: person,
      updatedAt: nowIso,
      cycleKey,
      transactions: all.filter((t) => t.personId === person),
      goldLogs,
      deletedIds,
    };
    await invoke('write_sync_json', {
      dirPath: folderPath,
      fileName: `transactions_${person}.json`,
      content: JSON.stringify(payload, null, 2),
    });
  }
}

/**
 * Thực hiện đồng bộ qua Google Drive:
 * - Nếu là Google Apps Script Web App URL (Phương án A): tự động gửi/nhận JSON ngầm 2 chiều qua Internet.
 * - Nếu là thư mục máy tính: tự động đọc/ghi snapshot và hợp nhất vào SQLite.
 */
export async function syncExpensesWithCloud(): Promise<{
  ok: boolean;
  message: string;
  totalSynced: number;
}> {
  const cfg = getCloudSyncConfig();
  if (!cfg.folderPath) {
    return {
      ok: false,
      message: 'Chưa cấu hình đường dẫn Google Drive.',
      totalSynced: 0,
    };
  }

  if (isAppsScriptUrl(cfg.folderPath)) {
    try {
      return await syncViaGoogleAppsScript(cfg.folderPath);
    } catch (err) {
      console.error('[CloudSync] Google Apps Script sync error:', err);
      return {
        ok: false,
        message: `Lỗi kết nối Google Apps Script: ${err instanceof Error ? err.message : String(err)}`,
        totalSynced: 0,
      };
    }
  }

  if (isGoogleDriveFolderWebUrl(cfg.folderPath)) {
    return {
      ok: false,
      message:
        'Đường dẫn hiện tại là link xem thư mục trên trình duyệt. Hãy bấm "Sửa Link" → làm theo "Hướng dẫn Phương án A" và dán Web App URL (https://script.google.com/macros/s/.../exec) để tự động đồng bộ ngầm!',
      totalSynced: 0,
    };
  }

  if (!isTauriRuntime()) {
    return {
      ok: false,
      message: 'Tính năng đồng bộ file hệ thống chỉ hoạt động trên ứng dụng Desktop.',
      totalSynced: 0,
    };
  }

  try {
    const remoteTransactions: TransactionRecord[] = [];
    const remoteGoldLogs: GoldLogEntry[] = [];
    const remoteDeleted: string[] = [];

    for (const person of ['T', 'L'] as PersonId[]) {
      const fileName = `transactions_${person}.json`;
      const rawContent = await invoke<string | null>('read_sync_json', {
        dirPath: cfg.folderPath,
        fileName,
      });
      if (rawContent) {
        try {
          const parsed = JSON.parse(rawContent) as Partial<CloudSyncPayload>;
          if (Array.isArray(parsed.transactions)) remoteTransactions.push(...parsed.transactions);
          if (Array.isArray(parsed.goldLogs)) remoteGoldLogs.push(...parsed.goldLogs);
          if (Array.isArray(parsed.deletedIds)) remoteDeleted.push(...parsed.deletedIds);
        } catch (parseErr) {
          console.warn(`[CloudSync] Bỏ qua file ${fileName} lỗi định dạng:`, parseErr);
        }
      }
    }

    const deletedSet = mergeDeletedTxIds(remoteDeleted);
    const localTransactions = await getAllTransactions();
    const mergedAll = mergeTransactionLists(localTransactions, remoteTransactions).filter(
      (tx) => !deletedSet.has(tx.id)
    );

    const localGoldLogs = await getGoldVaultLogs();
    const mergedGold = mergeGoldLogEntries(localGoldLogs, remoteGoldLogs);

    await saveMergedDataToLocalDb(mergedAll, mergedGold, deletedSet);
    await exportLocalSnapshotsToCloud(cfg.folderPath);

    const now = new Date();
    const timeStr = `${pad2(now.getDate())}/${pad2(now.getMonth() + 1)}/${now.getFullYear()} ${pad2(
      now.getHours()
    )}:${pad2(now.getMinutes())}`;
    const cycleKey = getMorningCycleKey(now);

    saveCloudSyncConfig({
      folderPath: cfg.folderPath,
      lastSyncCycle: cycleKey,
      lastSyncTime: timeStr,
    });

    return {
      ok: true,
      message: `Đã đồng bộ thành công (${mergedAll.length} giao dịch) lúc ${timeStr}.`,
      totalSynced: mergedAll.length,
    };
  } catch (err) {
    console.error('[CloudSync] Error:', err);
    return {
      ok: false,
      message: `Lỗi đồng bộ: ${err instanceof Error ? err.message : String(err)}`,
      totalSynced: 0,
    };
  }
}

/** Tự động kiểm tra và đồng bộ chi tiêu theo chu kỳ 07:00 sáng mỗi ngày. */
export async function autoSyncExpensesOnMorningCycle(): Promise<void> {
  const cfg = getCloudSyncConfig();
  if (!cfg.folderPath || isGoogleDriveFolderWebUrl(cfg.folderPath)) return;
  const currentCycle = getMorningCycleKey(new Date());
  if (cfg.lastSyncCycle !== currentCycle) {
    await syncExpensesWithCloud();
  }
}

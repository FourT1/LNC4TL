// ============================================================================
// db/expenses_gold_repo.ts — Ghi/Xoá Giao dịch Thu–Chi & Kho Vàng + Tự đồng bộ
// ============================================================================

import type { GoldLogEntry, PersonId, TransactionRecord } from '../../core/types';
import { resolveTransactionType } from '../../core/expense_engine';
import {
  familyScopedKey,
  getActiveAuthSessionSync,
  getCurrentFamilyId,
  getDb,
  isTauriRuntime,
} from './connection';
import { getCurrentAuthSession } from './auth_repo';
import {
  LOCAL_GOLD_FALLBACK_KEY,
  LOCAL_TX_FALLBACK_KEY,
  getAllTransactions,
  getGoldVaultLogs,
  getTransactionsByMonth,
} from './expenses_gold_store';
import {
  addDeletedTxId,
  exportLocalSnapshotsToCloud,
  getCloudSyncConfig,
} from './cloud_sync_service';

export { getAllTransactions, getTransactionsByMonth, getGoldVaultLogs };

/** Lấy người dùng đang đăng nhập trên thiết bị này (thay thế hoàn toàn cơ chế MAC address cũ) */
export async function getDeviceOwner(): Promise<PersonId> {
  const cached = getActiveAuthSessionSync();
  if (cached) return cached.mappedPersonId;
  const session = await getCurrentAuthSession();
  if (session) return session.mappedPersonId;
  return 'T';
}

/** Thêm mới hoặc cập nhật một giao dịch thu / chi (gắn chặt vào family_id hiện tại) */
export async function upsertTransaction(
  txInput: Omit<TransactionRecord, 'id'> & { id?: string }
): Promise<TransactionRecord> {
  const famId = getCurrentFamilyId();
  const nowIso = new Date().toISOString();
  const id =
    txInput.id && txInput.id.trim()
      ? txInput.id.trim()
      : `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const record: TransactionRecord = {
    id,
    solarDate: txInput.solarDate,
    personId: txInput.personId,
    type: txInput.type,
    categoryId: txInput.categoryId,
    amount: Math.max(0, Math.round(Number(txInput.amount || 0))),
    goldChi: Math.max(0, Number(txInput.goldChi || 0)),
    note: (txInput.note || '').trim(),
    createdAt: txInput.createdAt ?? nowIso,
    updatedAt: nowIso,
  };
  record.type = resolveTransactionType(record);

  if (!isTauriRuntime()) {
    const list = await getAllTransactions();
    const idx = list.findIndex((item) => item.id === record.id);
    if (idx >= 0) list[idx] = record;
    else list.unshift(record);
    localStorage.setItem(familyScopedKey(LOCAL_TX_FALLBACK_KEY, famId), JSON.stringify(list));
    return record;
  }

  const database = await getDb();
  await database.execute(
    `INSERT INTO transactions (id, family_id, solar_date, person_id, type, category_id, amount, gold_chi, note, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       solar_date = excluded.solar_date,
       person_id = excluded.person_id,
       type = excluded.type,
       category_id = excluded.category_id,
       amount = excluded.amount,
       gold_chi = excluded.gold_chi,
       note = excluded.note,
       updated_at = excluded.updated_at
     WHERE transactions.family_id = excluded.family_id`,
    [
      record.id,
      famId,
      record.solarDate,
      record.personId,
      record.type,
      record.categoryId,
      record.amount,
      record.goldChi,
      record.note,
      record.createdAt,
      record.updatedAt,
    ]
  );

  if (record.goldChi > 0) {
    await database
      .execute(
        `INSERT INTO gold_vault (id, family_id, solar_date, action, gold_chi, brand, note, created_at)
         VALUES (?, ?, ?, 'buy', ?, 'Vàng Nhẫn 9999', ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           solar_date = excluded.solar_date,
           gold_chi = excluded.gold_chi,
           note = excluded.note
         WHERE gold_vault.family_id = excluded.family_id`,
        [`gv_${record.id}`, famId, record.solarDate, record.goldChi, record.note, record.createdAt]
      )
      .catch(() => {});
  } else {
    await database
      .execute('DELETE FROM gold_vault WHERE id = ? AND family_id = ?', [`gv_${record.id}`, famId])
      .catch(() => {});
  }

  const cfg = getCloudSyncConfig();
  if (cfg.folderPath) {
    void exportLocalSnapshotsToCloud(cfg.folderPath).catch((e) =>
      console.warn('[CloudSync] Auto export warning:', e)
    );
  }

  return record;
}

/** Thêm bản ghi mới vào Kho Vàng của gia đình hiện tại (Mua vào hoặc Bán ra) */
export async function addGoldVaultLog(
  entryInput: Omit<GoldLogEntry, 'id'>
): Promise<GoldLogEntry> {
  const famId = getCurrentFamilyId();
  const nowIso = new Date().toISOString();
  const record: GoldLogEntry = {
    id: `gv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    solarDate: entryInput.solarDate,
    action: entryInput.action === 'sell' ? 'sell' : 'buy',
    goldChi: Math.max(0, Number(entryInput.goldChi || 0)),
    brand: (entryInput.brand || 'Vàng Nhẫn 9999').trim(),
    note: (entryInput.note || '').trim(),
    createdAt: nowIso,
  };

  if (!isTauriRuntime()) {
    const list = await getGoldVaultLogs();
    list.unshift(record);
    localStorage.setItem(familyScopedKey(LOCAL_GOLD_FALLBACK_KEY, famId), JSON.stringify(list));
    return record;
  }

  const database = await getDb();
  await database.execute(
    `INSERT INTO gold_vault (id, family_id, solar_date, action, gold_chi, brand, note, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      record.id,
      famId,
      record.solarDate,
      record.action,
      record.goldChi,
      record.brand,
      record.note,
      record.createdAt,
    ]
  );

  const cfg = getCloudSyncConfig();
  if (cfg.folderPath) {
    void exportLocalSnapshotsToCloud(cfg.folderPath).catch(() => {});
  }

  return record;
}

/** Xóa một giao dịch theo ID (giới hạn trong family_id hiện tại và dọn luôn bản ghi vàng liên kết) */
export async function deleteTransaction(id: string): Promise<void> {
  const famId = getCurrentFamilyId();
  addDeletedTxId(id);
  addDeletedTxId(`gv_${id}`);

  if (!isTauriRuntime()) {
    const list = (await getAllTransactions()).filter((t) => t.id !== id);
    localStorage.setItem(familyScopedKey(LOCAL_TX_FALLBACK_KEY, famId), JSON.stringify(list));
    const goldList = (await getGoldVaultLogs()).filter((g) => g.id !== `gv_${id}`);
    localStorage.setItem(familyScopedKey(LOCAL_GOLD_FALLBACK_KEY, famId), JSON.stringify(goldList));
    return;
  }

  const database = await getDb();
  await database.execute('DELETE FROM transactions WHERE id = ? AND family_id = ?', [id, famId]);
  await database
    .execute('DELETE FROM gold_vault WHERE id = ? AND family_id = ?', [`gv_${id}`, famId])
    .catch(() => {});

  const cfg = getCloudSyncConfig();
  if (cfg.folderPath) {
    void exportLocalSnapshotsToCloud(cfg.folderPath).catch((e) =>
      console.warn('[CloudSync] Auto export after delete warning:', e)
    );
  }
}

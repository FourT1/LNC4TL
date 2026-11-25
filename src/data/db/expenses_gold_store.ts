// ============================================================================
// db/expenses_gold_store.ts — Đọc & hợp nhất Giao dịch Thu–Chi + Kho Vàng
// ============================================================================

import type { GoldLogEntry, PersonId, TransactionRecord } from '../../core/types';
import { resolveTransactionType } from '../../core/expense_engine';
import { familyScopedKey, getCurrentFamilyId, getDb, isTauriRuntime, pad2 } from './connection';

export const LOCAL_TX_FALLBACK_KEY = 'lnc4tl:transactions_fallback_v1';
export const LOCAL_GOLD_FALLBACK_KEY = 'lnc4tl:gold_vault_fallback_v1';

interface TransactionRow {
  id: string;
  solar_date: string;
  person_id: string;
  type?: string;
  category_id: string;
  amount: number;
  gold_chi: number;
  note: string;
  created_at: string;
  updated_at: string;
}

interface GoldVaultRow {
  id: string;
  solar_date: string;
  action: string;
  gold_chi: number;
  brand: string;
  note: string;
  created_at: string;
}

function mapRowToGoldLog(row: GoldVaultRow): GoldLogEntry {
  return {
    id: row.id,
    solarDate: row.solar_date,
    action: row.action === 'sell' ? 'sell' : 'buy',
    goldChi: Number(row.gold_chi || 0),
    brand: row.brand || 'Vàng Nhẫn 9999',
    note: row.note || '',
    createdAt: row.created_at,
  };
}

function mapRowToTransaction(row: TransactionRow): TransactionRecord {
  const base: TransactionRecord = {
    id: row.id,
    solarDate: row.solar_date,
    personId: (row.person_id === 'L' ? 'L' : 'T') as PersonId,
    type: row.type === 'income' ? 'income' : 'expense',
    categoryId: row.category_id,
    amount: Number(row.amount || 0),
    goldChi: Number(row.gold_chi || 0),
    note: row.note || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
  base.type = resolveTransactionType(base);
  return base;
}

/** Lấy toàn bộ giao dịch của gia đình hiện tại từ SQLite (hoặc fallback trình duyệt) */
export async function getAllTransactions(): Promise<TransactionRecord[]> {
  const famId = getCurrentFamilyId();
  if (!isTauriRuntime()) {
    try {
      const raw = localStorage.getItem(familyScopedKey(LOCAL_TX_FALLBACK_KEY, famId));
      return raw ? (JSON.parse(raw) as TransactionRecord[]) : [];
    } catch {
      return [];
    }
  }
  try {
    const database = await getDb();
    const rows = await database.select<TransactionRow[]>(
      'SELECT * FROM transactions WHERE family_id = ? ORDER BY solar_date DESC, created_at DESC',
      [famId]
    );
    return rows.map(mapRowToTransaction);
  } catch (err) {
    console.error('[DB] Failed to get all transactions:', err);
    return [];
  }
}

/** Lấy các giao dịch trong một tháng cụ thể (YYYY-MM) của gia đình hiện tại */
export async function getTransactionsByMonth(
  year: number,
  month: number
): Promise<TransactionRecord[]> {
  const famId = getCurrentFamilyId();
  const monthPrefix = `${year}-${pad2(month)}-`;
  if (!isTauriRuntime()) {
    const all = await getAllTransactions();
    return all.filter((t) => t.solarDate.startsWith(monthPrefix));
  }
  try {
    const database = await getDb();
    const rows = await database.select<TransactionRow[]>(
      'SELECT * FROM transactions WHERE family_id = ? AND solar_date LIKE ? ORDER BY solar_date DESC, created_at DESC',
      [famId, `${monthPrefix}%`]
    );
    return rows.map(mapRowToTransaction);
  } catch (err) {
    console.error('[DB] Failed to get transactions by month:', err);
    return [];
  }
}

/** Lấy toàn bộ nhật ký biến động Kho Vàng của gia đình hiện tại */
export async function getGoldVaultLogs(): Promise<GoldLogEntry[]> {
  const famId = getCurrentFamilyId();
  if (!isTauriRuntime()) {
    try {
      const raw = localStorage.getItem(familyScopedKey(LOCAL_GOLD_FALLBACK_KEY, famId));
      return raw ? (JSON.parse(raw) as GoldLogEntry[]) : [];
    } catch {
      return [];
    }
  }
  try {
    const database = await getDb();
    const rows = await database.select<GoldVaultRow[]>(
      'SELECT * FROM gold_vault WHERE family_id = ? ORDER BY solar_date DESC, created_at DESC',
      [famId]
    );
    return rows.map(mapRowToGoldLog);
  } catch (err) {
    console.error('[DB] Failed to get gold_vault logs:', err);
    return [];
  }
}

/** Lưu dữ liệu đã hợp nhất (giao dịch + kho vàng + danh sách xóa) vào SQLite cục bộ theo đúng family_id */
export async function saveMergedDataToLocalDb(
  mergedAll: TransactionRecord[],
  mergedGold: GoldLogEntry[],
  deletedSet: Set<string>
): Promise<void> {
  const famId = getCurrentFamilyId();
  const filteredGold = mergedGold.filter(
    (gv) => !deletedSet.has(gv.id) && !deletedSet.has(gv.id.replace(/^gv_/, ''))
  );

  if (!isTauriRuntime()) {
    localStorage.setItem(familyScopedKey(LOCAL_TX_FALLBACK_KEY, famId), JSON.stringify(mergedAll));
    localStorage.setItem(
      familyScopedKey(LOCAL_GOLD_FALLBACK_KEY, famId),
      JSON.stringify(filteredGold)
    );
    return;
  }

  const database = await getDb();

  for (const delId of deletedSet) {
    await database.execute('DELETE FROM transactions WHERE id = ? AND family_id = ?', [delId, famId]);
    await database
      .execute('DELETE FROM gold_vault WHERE (id = ? OR id = ?) AND family_id = ?', [
        delId,
        `gv_${delId}`,
        famId,
      ])
      .catch(() => {});
  }

  for (const gv of filteredGold) {
    await database.execute(
      `INSERT INTO gold_vault (id, family_id, solar_date, action, gold_chi, brand, note, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         solar_date = excluded.solar_date,
         action = excluded.action,
         gold_chi = excluded.gold_chi,
         brand = excluded.brand,
         note = excluded.note
       WHERE gold_vault.family_id = excluded.family_id`,
      [
        gv.id,
        famId,
        gv.solarDate,
        gv.action,
        gv.goldChi,
        gv.brand || 'Vàng Nhẫn 9999',
        gv.note || '',
        gv.createdAt ?? new Date().toISOString(),
      ]
    );
  }

  for (const tx of mergedAll) {
    const txType = resolveTransactionType(tx);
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
       WHERE transactions.family_id = excluded.family_id
         AND excluded.updated_at >= transactions.updated_at`,
      [
        tx.id,
        famId,
        tx.solarDate,
        tx.personId,
        txType,
        tx.categoryId,
        tx.amount,
        tx.goldChi ?? 0,
        tx.note ?? '',
        tx.createdAt ?? new Date().toISOString(),
        tx.updatedAt ?? new Date().toISOString(),
      ]
    );
  }
}

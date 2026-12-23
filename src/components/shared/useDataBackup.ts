// ============================================================================
// shared/useDataBackup.ts — Xuất / khôi phục tệp SQLite, dùng chung cho thanh trên
// (Windows) và mục Hồ Sơ (điện thoại). Chỉ tài khoản quản trị thấy các nút này.
// ============================================================================
import { useState } from 'react';
import { exportDatabase, importDatabase } from '../../data/db';

export type BackupKind = 'export' | 'import';

export function useDataBackup() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const run = async (kind: BackupKind) => {
    setBusy(true);
    setMessage(null);
    try {
      if (kind === 'export') {
        if (await exportDatabase()) {
          setMessage({ ok: true, text: 'Đã xuất bản sao lưu SQLite thành công.' });
        }
      } else if (await importDatabase()) {
        window.location.reload();
      }
    } catch (err) {
      setMessage({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
    }
  };

  return { busy, message, clearMessage: () => setMessage(null), run };
}

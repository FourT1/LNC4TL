// ============================================================================
// account/DataBackupSection.tsx — Sao lưu / khôi phục dữ liệu trong Hồ Sơ (điện thoại, quản trị)
// ============================================================================
import React from 'react';
import { Download, Upload } from 'lucide-react';
import { useDataBackup } from '../shared/useDataBackup';

const DataBackupSection: React.FC = () => {
  const { busy, message, run } = useDataBackup();
  return (
    <section aria-label="Sao lưu dữ liệu" className="pt-3 border-t border-line space-y-2.5">
      <div>
        <h3 className="text-sm font-bold text-ink">Sao lưu dữ liệu trên máy</h3>
        <p className="text-xs text-ink-soft">Xuất ra tệp .db, hoặc khôi phục từ tệp đã xuất.</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void run('export')}
          className="btn-secondary !px-2 inline-flex items-center justify-center gap-1.5 disabled:opacity-50 focus-ring"
        >
          <Download className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          Xuất tệp
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void run('import')}
          className="btn-secondary !px-2 inline-flex items-center justify-center gap-1.5 disabled:opacity-50 focus-ring"
        >
          <Upload className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          Khôi phục
        </button>
      </div>
      {message && (
        <p role="status" className={`text-sm ${message.ok ? 'text-emerald-700' : 'text-red-700'}`}>
          {message.text}
        </p>
      )}
    </section>
  );
};

export default DataBackupSection;

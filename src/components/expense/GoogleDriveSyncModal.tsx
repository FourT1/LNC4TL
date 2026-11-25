import React, { useState, useEffect } from 'react';
import { Cloud, ExternalLink, FolderOpen, X } from 'lucide-react';
import {
  DEFAULT_GOOGLE_DRIVE_URL,
  GOOGLE_APPS_SCRIPT_TEMPLATE,
  openExternalUrl,
  pickCloudSyncFolder,
} from '../../data/db';
import ModalShell from '../shared/ModalShell';

interface GoogleDriveSyncModalProps {
  isOpen: boolean;
  initialPath: string;
  onClose: () => void;
  onSave: (folderOrUrl: string) => Promise<void>;
}

/**
 * Modal cấu hình Google Apps Script Web App URL hoặc thư mục đồng bộ máy tính.
 */
const GoogleDriveSyncModal: React.FC<GoogleDriveSyncModalProps> = ({
  isOpen,
  initialPath,
  onClose,
  onSave,
}) => {
  const [driveInput, setDriveInput] = useState(initialPath);
  const [copiedScript, setCopiedScript] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setDriveInput(initialPath);
      setCopiedScript(false);
    }
  }, [isOpen, initialPath]);

  const handleCopyAppsScript = async () => {
    try {
      await navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_TEMPLATE);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = GOOGLE_APPS_SCRIPT_TEMPLATE;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedScript(true);
    setTimeout(() => setCopiedScript(false), 3500);
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-xl"
      panelClassName="rounded-2xl bg-slate-900 border border-slate-700/80 shadow-2xl overflow-hidden space-y-4 p-5 max-h-[90vh] overflow-y-auto"
    >
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <Cloud className="w-5 h-5 text-emerald-400" />
          <div>
            <h3 className="text-sm font-bold text-white">
              Cấu Hình Đồng Bộ Tự Động Google Drive (Phương Án A)
            </h3>
            <p className="text-[11px] text-slate-400">
              Kết nối trực tiếp với thư mục Drive ID: 17V6Jeidteu1MHIiThNnS0_OnNGHVKHm2
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="space-y-3.5 text-xs">
        <div>
          <label className="block text-slate-300 mb-1 font-bold">
            Đường dẫn Web App URL (Google Apps Script) hoặc Thư mục máy tính:
          </label>
          <textarea
            rows={2}
            value={driveInput}
            onChange={(e) => setDriveInput(e.target.value)}
            placeholder="Dán link https://script.google.com/macros/s/.../exec vào đây để tự động đồng bộ ngầm"
            className="input-field text-xs py-2 font-mono text-amber-300 w-full"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setDriveInput(DEFAULT_GOOGLE_DRIVE_URL)}
            className="text-amber-400 hover:text-amber-300 underline underline-offset-2 text-[11px]"
          >
            ↺ Khôi phục link thư mục mặc định
          </button>

          <button
            type="button"
            onClick={async () => {
              const picked = await pickCloudSyncFolder();
              if (picked) {
                setDriveInput(picked);
              }
            }}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-medium inline-flex items-center gap-1 transition-colors"
          >
            <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
            Hoặc chọn thư mục máy tính (Google Drive Desktop)
          </button>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-950/80 border border-emerald-500/35 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-emerald-300 flex items-center gap-1.5">
              ⚡ Thiết lập Phương án A (Đồng bộ ngầm qua Internet trong 1 phút)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handleCopyAppsScript()}
                className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-all ${
                  copiedScript
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                }`}
              >
                {copiedScript ? '✓ Đã sao chép mã Script!' : '📋 1. Sao chép mã Apps Script'}
              </button>
              <button
                type="button"
                onClick={() => void openExternalUrl('https://script.google.com/home/start')}
                className="px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-300 font-semibold text-[11px] inline-flex items-center gap-1"
              >
                <ExternalLink className="w-3 h-3" />
                2. Mở Google Apps Script
              </button>
            </div>
          </div>

          <ol className="list-decimal list-inside space-y-1 text-[11px] text-slate-300 leading-relaxed">
            <li>
              Bấm nút <strong>"1. Sao chép mã Apps Script"</strong> ở trên (mã đã gắn sẵn ID thư mục Google Drive của bạn).
            </li>
            <li>
              Bấm <strong>"2. Mở Google Apps Script"</strong> → bấm <strong>Dự án mới (New project)</strong> → xóa đoạn mã cũ trong khung soạn thảo và <strong>Dán (Ctrl+V)</strong> mã vừa sao chép vào → bấm biểu tượng Lưu 💾.
            </li>
            <li>
              Ở góc phải trên cùng, bấm <strong>Triển khai (Deploy)</strong> → <strong>Tùy chọn triển khai mới (New deployment)</strong> → chọn biểu tượng bánh răng ⚙️ kế bên "Chọn loại" → chọn <strong>Ứng dụng web (Web app)</strong>.
            </li>
            <li>
              Mục <em>"Ai có quyền truy cập (Who has access)"</em> chọn <strong>Bất kỳ ai (Anyone)</strong> → bấm <strong>Triển khai (Deploy)</strong> (cấp quyền truy cập Drive nếu Google hỏi).
            </li>
            <li>
              Copy đường dẫn <strong>URL ứng dụng web</strong> (có dạng <code className="text-amber-300">https://script.google.com/macros/s/.../exec</code>) dán vào ô bên trên rồi bấm <strong>Lưu &amp; Đồng Bộ Ngay</strong>!
            </li>
          </ol>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
        >
          Hủy
        </button>
        <button
          type="button"
          onClick={() => void onSave(driveInput)}
          className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-all shadow-md shadow-emerald-500/20"
        >
          Lưu &amp; Đồng Bộ Ngay
        </button>
      </div>
    </ModalShell>
  );
};

export default GoogleDriveSyncModal;

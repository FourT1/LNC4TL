import React, { useEffect, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import ModalShell from './shared/ModalShell';
import type { UpdateCheckResult } from '../core/updater';
import {
  retryApkInstall,
  startApkDownload,
  subscribeApkUpdateEvents,
  type ApkUpdateEvent,
} from '../core/android_updater';

type Phase =
  | { kind: 'ask' }
  | { kind: 'downloading'; percent: number }
  | { kind: 'need-permission' }
  | { kind: 'installing' }
  | { kind: 'error'; message: string };

interface UpdateDialogProps {
  update: UpdateCheckResult;
  /** "Để sau": đóng hộp thoại, lần mở app sau sẽ hỏi lại */
  onLater: () => void;
}

/**
 * Hộp thoại cập nhật trên Android: hỏi người dùng → tải APK trong app (có tiến độ) → mở trình cài.
 */
const UpdateDialog: React.FC<UpdateDialogProps> = ({ update, onLater }) => {
  const [phase, setPhase] = useState<Phase>({ kind: 'ask' });

  useEffect(
    () =>
      subscribeApkUpdateEvents((e: ApkUpdateEvent) => {
        if (e.type === 'progress') setPhase({ kind: 'downloading', percent: e.percent });
        else if (e.type === 'downloaded') setPhase({ kind: 'downloading', percent: 100 });
        else if (e.type === 'need-permission') setPhase({ kind: 'need-permission' });
        else if (e.type === 'installing') setPhase({ kind: 'installing' });
        else setPhase({ kind: 'error', message: e.message });
      }),
    []
  );

  const busy = phase.kind === 'downloading';
  const startDownload = () => {
    setPhase({ kind: 'downloading', percent: 0 });
    startApkDownload(update.downloadUrl);
  };

  return (
    <ModalShell isOpen onClose={onLater} busy={busy} closeOnBackdropClick={false} mobileVariant="sheet">
      <div className="p-5 space-y-4">
        <div className="flex items-center gap-3">
          <span className="p-2 rounded-xl bg-amber-500/15 text-amber-400 shrink-0">
            <Download className="w-5 h-5" strokeWidth={1.5} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-white leading-normal">Có bản cập nhật mới</h2>
            <p className="text-xs text-slate-400 num-tabular">
              v{update.currentVersion} → <span className="text-amber-300 font-semibold">v{update.latestVersion}</span>
            </p>
          </div>
        </div>

        {update.changelog && (
          <div className="max-h-[40dvh] overflow-y-auto rounded-xl bg-slate-950/60 border border-slate-800 p-3 text-[13px] text-slate-300 whitespace-pre-line leading-relaxed">
            {update.changelog}
          </div>
        )}

        {phase.kind === 'downloading' && (
          <div className="space-y-1.5" role="status" aria-live="polite">
            <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
              <div className="h-full bg-amber-400 transition-[width] duration-200" style={{ width: `${phase.percent}%` }} />
            </div>
            <p className="text-xs text-slate-400 num-tabular">Đang tải… {phase.percent}%</p>
          </div>
        )}
        {phase.kind === 'need-permission' && (
          <p className="text-xs text-amber-200/90 leading-relaxed">
            Hãy bật "Cho phép từ nguồn này" cho Lưu Nhật Các trong màn hình vừa mở, rồi quay lại bấm <b>Cài đặt</b>.
          </p>
        )}
        {phase.kind === 'installing' && (
          <p className="text-xs text-slate-400 leading-relaxed">
            Đã mở trình cài đặt của Android. Bấm <b>Cập nhật</b> ở đó để hoàn tất; dữ liệu của bạn được giữ nguyên.
          </p>
        )}
        {phase.kind === 'error' && (
          <p className="text-xs text-red-400 leading-relaxed" role="alert">
            Không cập nhật được: {phase.message}
          </p>
        )}

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={onLater}
            disabled={busy}
            className="btn-secondary min-h-[44px] text-sm disabled:opacity-50 focus-ring"
          >
            Để sau
          </button>
          {phase.kind === 'need-permission' || phase.kind === 'installing' ? (
            <button
              type="button"
              onClick={retryApkInstall}
              className="min-h-[44px] rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm focus-ring"
            >
              Cài đặt
            </button>
          ) : (
            <button
              type="button"
              onClick={startDownload}
              disabled={busy}
              className="min-h-[44px] rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-1.5 disabled:opacity-60 focus-ring"
            >
              {phase.kind === 'error' && <RefreshCw className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />}
              {phase.kind === 'error' ? 'Thử lại' : busy ? 'Đang tải…' : 'Cập nhật'}
            </button>
          )}
        </div>
      </div>
    </ModalShell>
  );
};

export default UpdateDialog;

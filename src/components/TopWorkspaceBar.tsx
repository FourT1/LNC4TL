import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Bell,
  ChevronRight,
  Database,
  Download,
  Upload,
} from 'lucide-react';
import type {
  TabId,
  CalendarSubView,
} from '../core/types';
import { exportDatabase, importDatabase } from '../data/db';

export interface TopWorkspaceBarProps {
  activeTab: TabId;
  calendarSubView: CalendarSubView;
  onCalendarSubViewChange: (sub: CalendarSubView) => void;
  onOpenReminder: () => void;
  reminderCount: number;
  isAdmin: boolean;
}

interface WorkspaceMeta {
  parentLabel?: string;
  onBackParent?: () => void;
  title: string;
  subtitle: string;
}

const TopWorkspaceBar: React.FC<TopWorkspaceBarProps> = ({
  activeTab,
  calendarSubView,
  onCalendarSubViewChange,
  onOpenReminder,
  reminderCount,
  isAdmin,
}) => {
  const [backupOpen, setBackupOpen] = useState(false);
  const [busyBackup, setBusyBackup] = useState(false);
  const [backupMsg, setBackupMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const backupWrapRef = useRef<HTMLDivElement | null>(null);

  const meta: WorkspaceMeta = useMemo(() => {
    if (activeTab === 'calendar') {
      if (calendarSubView === 'daily') {
        return {
          parentLabel: 'Lịch Tử Vi AI',
          onBackParent: () => onCalendarSubViewChange('month'),
          title: 'Chi Tiết Nhật Vận',
          subtitle: 'Thập nhị trực, giờ hoàng đạo & luận giải AI cá nhân',
        };
      }
      return {
        title: 'Lịch Tử Vi AI',
        subtitle: 'Tổng quan tháng, điểm ngày tốt xấu & sự kiện cá nhân',
      };
    }
    return {
      title: 'Tinh Bàn',
      subtitle: 'An sao 12 cung & Đại Sư Tử Vi AI',
    };
  }, [activeTab, calendarSubView, onCalendarSubViewChange]);

  useEffect(() => {
    if (!isAdmin && backupOpen) {
      setBackupOpen(false);
    }
  }, [isAdmin, backupOpen]);

  useEffect(() => {
    if (!backupOpen || !isAdmin) return;
    const onPointerDown = (e: MouseEvent) => {
      if (backupWrapRef.current && !backupWrapRef.current.contains(e.target as Node)) {
        setBackupOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBackupOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [backupOpen, isAdmin]);

  const runDataBackup = async (kind: 'export' | 'import') => {
    if (!isAdmin) return;
    setBusyBackup(true);
    setBackupMsg(null);
    try {
      if (kind === 'export') {
        if (await exportDatabase()) {
          setBackupMsg({ ok: true, text: 'Đã xuất bản sao lưu SQLite thành công.' });
        }
      } else if (await importDatabase()) {
        window.location.reload();
      }
    } catch (err) {
      setBackupMsg({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusyBackup(false);
    }
  };

  return (
    <header className="h-[52px] shrink-0 bg-[#0e1118]/95 border-b border-slate-800/80 px-4 lg:px-5 flex items-center justify-between gap-3 z-20">
      {/* Cụm Trái: Breadcrumb & Tên phân hệ */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            {meta.parentLabel && meta.onBackParent && (
              <>
                <button
                  type="button"
                  onClick={meta.onBackParent}
                  className="text-xs font-medium text-slate-400 hover:text-amber-300 transition-colors truncate leading-normal py-[0.08em] focus-ring rounded px-1 -ml-1"
                  title={`Quay lại ${meta.parentLabel}`}
                >
                  {meta.parentLabel}
                </button>
                <ChevronRight
                  className="w-4 h-4 text-slate-600 shrink-0"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              </>
            )}
            <h2 className="text-sm font-bold text-white tracking-wide truncate leading-normal py-[0.08em]">
              {meta.title}
            </h2>
            <span className="hidden xl:inline text-[11px] text-slate-400 truncate leading-normal py-[0.08em]">
              · {meta.subtitle}
            </span>
          </div>
        </div>
      </div>

      {/* Cụm Phải: Nút Thông báo hàng ngày + Popover Sao lưu SQLite (chỉ dành cho Admin) */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenReminder}
          title="Mở Thông báo hàng ngày (nhắc việc & thời tiết)"
          aria-label="Mở Thông báo hàng ngày"
          className="relative p-2 rounded-lg bg-[#131722] hover:bg-[#191f2e] border border-slate-700/60 hover:border-amber-500/40 text-amber-300 transition-all focus-ring"
        >
          <Bell className="w-4 h-4" strokeWidth={1.5} />
          {reminderCount > 0 && (
            <span className="num-tabular absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-[10px] font-bold text-white flex items-center justify-center shadow">
              {reminderCount > 9 ? '9+' : reminderCount}
            </span>
          )}
        </button>

        {isAdmin && (
          <div className="relative" ref={backupWrapRef}>
            <button
              type="button"
              onClick={() => {
                setBackupOpen((o) => !o);
                setBackupMsg(null);
              }}
              aria-expanded={backupOpen}
              title="Sao lưu & Khôi phục dữ liệu SQLite (Quản trị)"
              className={`p-2 rounded-lg border transition-all focus-ring flex items-center gap-1.5 text-xs font-medium ${
                backupOpen
                  ? 'bg-[#191f2e] border-amber-500/50 text-amber-300'
                  : 'bg-[#131722] hover:bg-[#191f2e] border-slate-700/60 text-slate-300 hover:text-white'
              }`}
            >
              <Database className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              <span className="hidden xl:inline">Sao lưu</span>
            </button>

            {backupOpen && (
              <div className="absolute right-0 mt-2 w-64 rounded-xl bg-[#191f2e] border border-slate-700/80 shadow-2xl p-3 space-y-2 z-50 animate-palette-in">
                <div className="pb-1.5 border-b border-slate-700/60">
                  <p className="text-xs font-bold text-white">Dữ liệu cục bộ (SQLite)</p>
                  <p className="text-[11px] text-slate-400">
                    Xuất bản sao lưu hoặc khôi phục từ tệp `.db`
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyBackup}
                  onClick={() => void runDataBackup('export')}
                  className="w-full px-3 py-2 rounded-lg bg-[#131722] hover:bg-amber-500/15 border border-slate-700/60 hover:border-amber-500/40 text-xs font-medium text-slate-200 hover:text-amber-300 flex items-center gap-2 transition-colors disabled:opacity-50 focus-ring"
                >
                  <Download className="w-4 h-4 text-amber-400" strokeWidth={1.5} aria-hidden="true" />
                  <span>Xuất tệp sao lưu (.db)</span>
                </button>
                <button
                  type="button"
                  disabled={busyBackup}
                  onClick={() => void runDataBackup('import')}
                  className="w-full px-3 py-2 rounded-lg bg-[#131722] hover:bg-sky-500/15 border border-slate-700/60 hover:border-sky-500/40 text-xs font-medium text-slate-200 hover:text-sky-300 flex items-center gap-2 transition-colors disabled:opacity-50 focus-ring"
                >
                  <Upload className="w-4 h-4 text-sky-400" strokeWidth={1.5} aria-hidden="true" />
                  <span>Nhập khôi phục từ (.db)</span>
                </button>
                {backupMsg && (
                  <p
                    className={`text-[11px] leading-relaxed pt-1 ${
                      backupMsg.ok ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    {backupMsg.text}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
};

export default TopWorkspaceBar;

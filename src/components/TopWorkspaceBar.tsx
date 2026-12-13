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
import {
  getMobileHeaderTitle,
  resolveMobileTab,
  type MobileTabId,
} from '../core/navigation/mobile_nav';
import { isTauriRuntime } from '../core/shared/runtime';
import { exportDatabase, importDatabase } from '../data/db';
import BrandEmblem from './shared/BrandEmblem';
import { useEscapeKey } from './shared/useKeyboardShortcut';

export interface TopWorkspaceBarProps {
  activeTab: TabId;
  calendarSubView: CalendarSubView;
  onCalendarSubViewChange: (sub: CalendarSubView) => void;
  onOpenReminder: () => void;
  reminderCount: number;
  isAdmin: boolean;
  /** Tab đang hoạt động trên Mobile (< 768px) để hiển thị tiêu đề ngắn & huy hiệu ADMIN. */
  mobileTab?: MobileTabId;
  /** Nút phụ chỉ hiện trên Mobile ở cụm phải (vd. nút ✦ đổi nền) — tránh nút nổi đè nội dung. */
  mobileExtraAction?: React.ReactNode;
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
  mobileTab,
  mobileExtraAction,
}) => {
  const [backupOpen, setBackupOpen] = useState(false);
  const [busyBackup, setBusyBackup] = useState(false);
  const [backupMsg, setBackupMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const backupWrapRef = useRef<HTMLDivElement | null>(null);

  const resolvedMobileTab =
    mobileTab ??
    resolveMobileTab({ activeTab, calendarSubView, mobileAccountOpen: false });
  const canBackupSqlite = isAdmin && isTauriRuntime();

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
    if (!canBackupSqlite && backupOpen) {
      setBackupOpen(false);
    }
  }, [canBackupSqlite, backupOpen]);

  useEffect(() => {
    if (!backupOpen || !isAdmin) return;
    const onPointerDown = (e: MouseEvent) => {
      if (backupWrapRef.current && !backupWrapRef.current.contains(e.target as Node)) {
        setBackupOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [backupOpen, isAdmin]);

  // Esc để đóng menu Sao lưu
  useEscapeKey(() => setBackupOpen(false), backupOpen && isAdmin, 'document');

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
    <header className="min-h-[48px] md:h-[52px] pt-[env(safe-area-inset-top)] md:pt-0 shrink-0 bg-obsidian-rail/95 md:bg-obsidian-rail/[0.96] max-md:backdrop-blur-lg border-b border-slate-800/80 px-3 md:px-4 lg:px-5 flex items-center justify-between gap-2 md:gap-3 z-20">
      {/* Cụm Trái Mobile (< 768px): BrandEmblem + Tiêu đề ngắn + Huy hiệu ADMIN ở tab Hồ Sơ */}
      <div className="flex md:hidden items-center gap-2 min-w-0">
        <BrandEmblem size={28} className="shrink-0" />
        <h2 className="text-sm font-bold text-white truncate leading-normal py-[0.08em]">
          {getMobileHeaderTitle(resolvedMobileTab)}
        </h2>
        {resolvedMobileTab === 'account' && isAdmin && (
          <span className="px-1.5 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/50 text-[11px] font-bold tracking-wider text-amber-300 leading-none shrink-0">
            ADMIN
          </span>
        )}
      </div>

      {/* Cụm Trái Desktop (>= 768px): Breadcrumb & Tên phân hệ */}
      <div className="hidden md:flex items-center gap-3 min-w-0">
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

      {/* Cụm Phải: Nút Chuông Chào Ngày Mới + Popover Sao lưu SQLite (Admin trên Tauri) */}
      <div className="flex items-center gap-1.5 md:gap-2 shrink-0">
        {mobileExtraAction && <div className="md:hidden flex">{mobileExtraAction}</div>}
        <button
          type="button"
          onClick={onOpenReminder}
          title="Mở Thông báo hàng ngày (nhắc việc & thời tiết)"
          aria-label="Mở Thông báo hàng ngày"
          className="relative min-w-[40px] min-h-[40px] md:min-w-0 md:min-h-0 p-2 rounded-lg bg-obsidian-card hover:bg-obsidian-elevated border border-slate-700/60 hover:border-amber-500/40 text-amber-300 transition-all focus-ring inline-flex items-center justify-center"
        >
          <Bell className="w-4 h-4" strokeWidth={1.5} />
          {reminderCount > 0 && (
            <span className="num-tabular absolute top-0.5 right-0.5 md:-top-1 md:-right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-[11px] md:text-[10px] font-bold text-white flex items-center justify-center shadow">
              {reminderCount > 9 ? '9+' : reminderCount}
            </span>
          )}
        </button>

        {canBackupSqlite && (
          <div className="relative" ref={backupWrapRef}>
            <button
              type="button"
              onClick={() => {
                setBackupOpen((o) => !o);
                setBackupMsg(null);
              }}
              aria-expanded={backupOpen}
              title="Sao lưu & Khôi phục dữ liệu SQLite (Quản trị)"
              className={`min-w-[40px] min-h-[40px] md:min-w-0 md:min-h-0 p-2 rounded-lg border transition-all focus-ring inline-flex items-center justify-center gap-1.5 text-xs font-medium ${
                backupOpen
                  ? 'bg-obsidian-elevated border-accent/60 text-accent-fg'
                  : 'bg-obsidian-card hover:bg-obsidian-elevated border-slate-700/60 text-slate-300 hover:text-white'
              }`}
            >
              <Database className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              <span className="hidden xl:inline">Sao lưu</span>
            </button>

            {backupOpen && (
              <div className="absolute right-0 mt-2 w-64 max-w-[calc(100vw-1.5rem)] rounded-xl bg-obsidian-elevated border border-slate-700/80 shadow-2xl p-3 space-y-2 z-50 animate-palette-in">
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
                  className="w-full min-h-[44px] md:min-h-0 px-3 py-2 rounded-lg bg-obsidian-card hover:bg-amber-500/15 border border-slate-700/60 hover:border-amber-500/40 text-xs font-medium text-slate-200 hover:text-amber-300 flex items-center gap-2 transition-colors disabled:opacity-50 focus-ring"
                >
                  <Download className="w-4 h-4 text-amber-400 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                  <span>Xuất tệp sao lưu (.db)</span>
                </button>
                <button
                  type="button"
                  disabled={busyBackup}
                  onClick={() => void runDataBackup('import')}
                  className="w-full min-h-[44px] md:min-h-0 px-3 py-2 rounded-lg bg-obsidian-card hover:bg-sky-500/15 border border-slate-700/60 hover:border-sky-500/40 text-xs font-medium text-slate-200 hover:text-sky-300 flex items-center gap-2 transition-colors disabled:opacity-50 focus-ring"
                >
                  <Upload className="w-4 h-4 text-sky-400 shrink-0" strokeWidth={1.5} aria-hidden="true" />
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

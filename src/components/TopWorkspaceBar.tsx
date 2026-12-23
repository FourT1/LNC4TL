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
    <header className="min-h-[48px] md:h-[52px] pt-[env(safe-area-inset-top)] md:pt-0 shrink-0 bg-paper-rail/95 md:bg-paper-rail/[0.96] max-md:backdrop-blur-lg border-b border-line/80 px-3 md:px-4 lg:px-5 flex items-center justify-between gap-2 md:gap-3 z-20">
      {/* Cụm Trái Mobile (< 768px): BrandEmblem + Tiêu đề ngắn + Huy hiệu ADMIN ở tab Hồ Sơ */}
      <div className="flex md:hidden items-center gap-2 min-w-0">
        <BrandEmblem size={28} className="shrink-0" />
        <h2 className="text-sm font-bold text-ink truncate leading-normal py-[0.08em]">
          {getMobileHeaderTitle(resolvedMobileTab)}
        </h2>
        {resolvedMobileTab === 'account' && isAdmin && (
          <span className="px-1.5 py-0.5 rounded-md bg-accent/20 border border-accent/50 text-[11px] max-md:text-[12px] font-bold tracking-wider text-accent-fg leading-none shrink-0">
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
                  className="text-xs font-medium text-ink-soft hover:text-accent-fg transition-colors truncate leading-normal py-[0.08em] focus-ring rounded px-1 -ml-1"
                  title={`Quay lại ${meta.parentLabel}`}
                >
                  {meta.parentLabel}
                </button>
                <ChevronRight
                  className="w-4 h-4 text-ink-mute shrink-0"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              </>
            )}
            <h2 className="text-sm font-bold text-ink tracking-wide truncate leading-normal py-[0.08em]">
              {meta.title}
            </h2>
            <span className="hidden xl:inline text-[11px] max-md:text-[12px] text-ink-soft truncate leading-normal py-[0.08em]">
              · {meta.subtitle}
            </span>
          </div>
        </div>
      </div>

      {/* Cụm Phải: Nút Chuông Chào Ngày Mới + Popover Sao lưu SQLite (Admin trên Tauri) */}
      <div className="flex items-center gap-1.5 md:gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenReminder}
          title="Mở Thông báo hàng ngày (nhắc việc & thời tiết)"
          aria-label="Mở Thông báo hàng ngày"
          className="relative min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 p-2 rounded-lg bg-paper-card hover:bg-paper-raised border border-line/60 hover:border-accent/40 text-accent-fg transition-all focus-ring inline-flex items-center justify-center"
        >
          <Bell className="w-4 h-4" strokeWidth={1.5} />
          {reminderCount > 0 && (
            <span className="num-tabular absolute top-0.5 right-0.5 md:-top-1 md:-right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-[10px] max-md:text-[12px] font-bold text-accent-on flex items-center justify-center shadow">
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
              className={`min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 p-2 rounded-lg border transition-all focus-ring inline-flex items-center justify-center gap-1.5 text-xs font-medium ${
                backupOpen
                  ? 'bg-paper-raised border-accent/60 text-accent-fg'
                  : 'bg-paper-card hover:bg-paper-raised border-line/60 text-ink-soft hover:text-ink'
              }`}
            >
              <Database className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              <span className="hidden xl:inline">Sao lưu</span>
            </button>

            {backupOpen && (
              <div className="absolute right-0 mt-2 w-64 max-w-[calc(100vw-1.5rem)] rounded-xl bg-paper-raised border border-line/80 shadow-2xl p-3 space-y-2 z-50 animate-palette-in">
                <div className="pb-1.5 border-b border-line/60">
                  <p className="text-xs font-bold text-ink">Dữ liệu cục bộ (SQLite)</p>
                  <p className="text-[11px] max-md:text-[12px] text-ink-soft">
                    Xuất bản sao lưu hoặc khôi phục từ tệp `.db`
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyBackup}
                  onClick={() => void runDataBackup('export')}
                  className="w-full min-h-[44px] md:min-h-0 px-3 py-2 rounded-lg bg-paper-card hover:bg-accent/15 border border-line/60 hover:border-accent/40 text-xs font-medium text-ink hover:text-accent-fg flex items-center gap-2 transition-colors disabled:opacity-50 focus-ring"
                >
                  <Download className="w-4 h-4 text-accent-fg shrink-0" strokeWidth={1.5} aria-hidden="true" />
                  <span>Xuất tệp sao lưu (.db)</span>
                </button>
                <button
                  type="button"
                  disabled={busyBackup}
                  onClick={() => void runDataBackup('import')}
                  className="w-full min-h-[44px] md:min-h-0 px-3 py-2 rounded-lg bg-paper-card hover:bg-sky-600/15 border border-line/60 hover:border-sky-600/40 text-xs font-medium text-ink hover:text-sky-700 flex items-center gap-2 transition-colors disabled:opacity-50 focus-ring"
                >
                  <Upload className="w-4 h-4 text-sky-700 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                  <span>Nhập khôi phục từ (.db)</span>
                </button>
                {backupMsg && (
                  <p
                    className={`text-[11px] max-md:text-[12px] leading-relaxed pt-1 ${
                      backupMsg.ok ? 'text-emerald-700' : 'text-red-700'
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

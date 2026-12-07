import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Bell,
  Database,
  Download,
  Upload,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
} from 'lucide-react';
import type {
  TabId,
  CalendarSubView,
} from '../core/types';
import { getLunarDateInfo, formatDMY } from '../core/calendar_engine';
import { exportDatabase, importDatabase } from '../data/db';

export interface TopWorkspaceBarProps {
  activeTab: TabId;
  calendarSubView: CalendarSubView;
  onCalendarSubViewChange: (sub: CalendarSubView) => void;
  selectedDate: Date;
  onDateChange: (date: Date) => void;
  onOpenReminder: () => void;
  reminderCount: number;
}

interface WorkspaceMeta {
  parentLabel?: string;
  onBackParent?: () => void;
  title: string;
  subtitle: string;
  showDateNav: boolean;
}

const isSameCalendarDay = (a: Date, b: Date): boolean =>
  a.getDate() === b.getDate() &&
  a.getMonth() === b.getMonth() &&
  a.getFullYear() === b.getFullYear();

const TopWorkspaceBar: React.FC<TopWorkspaceBarProps> = ({
  activeTab,
  calendarSubView,
  onCalendarSubViewChange,
  selectedDate,
  onDateChange,
  onOpenReminder,
  reminderCount,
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
          showDateNav: true,
        };
      }
      return {
        title: 'Lịch Tử Vi AI',
        subtitle: 'Tổng quan tháng, điểm ngày tốt xấu & sự kiện cá nhân',
        showDateNav: true,
      };
    }
    return {
      title: 'Tinh Bàn',
      subtitle: 'An sao 12 cung & Đại Sư Tử Vi AI',
      showDateNav: true,
    };
  }, [activeTab, calendarSubView, onCalendarSubViewChange]);

  const today = new Date();
  const isToday = isSameCalendarDay(selectedDate, today);

  const lunarSummary = useMemo(() => {
    try {
      const info = getLunarDateInfo(
        selectedDate.getFullYear(),
        selectedDate.getMonth() + 1,
        selectedDate.getDate()
      );
      return `${info.lunarDayName} ${info.lunarMonthName}${info.isLeapMonth ? ' (nhuận)' : ''} • ${info.dayCanChi}`;
    } catch {
      return '';
    }
  }, [selectedDate]);

  useEffect(() => {
    if (!backupOpen) return;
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
  }, [backupOpen]);

  const shiftDate = (delta: number) => {
    const next = new Date(selectedDate);
    next.setDate(next.getDate() + delta);
    onDateChange(next);
  };

  const runDataBackup = async (kind: 'export' | 'import') => {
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
      {/* Cụm Trái: Breadcrumb/Tên phân hệ + Điều hướng ngày Âm/Dương */}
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

        {meta.showDateNav && (
          <div className="hidden sm:flex items-center gap-1 pl-2 border-l border-slate-800/90 shrink-0">
            <button
              type="button"
              onClick={() => shiftDate(-1)}
              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors focus-ring"
              title="Lùi 1 ngày"
              aria-label="Lùi 1 ngày"
            >
              <ChevronLeft className="w-4 h-4" strokeWidth={1.5} />
            </button>
            <button
              type="button"
              onClick={() => onDateChange(new Date())}
              className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors focus-ring ${
                isToday
                  ? 'bg-slate-800/90 text-amber-300 border border-amber-500/30'
                  : 'bg-amber-500/15 text-amber-300 border border-amber-500/40 hover:bg-amber-500/25'
              }`}
              title={
                lunarSummary
                  ? `Âm lịch: ${lunarSummary}${!isToday ? ' (Bấm để về Hôm nay)' : ''}`
                  : 'Về ngày hôm nay'
              }
            >
              <CalendarDays
                className="w-4 h-4 text-amber-400 shrink-0"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <span className="num-tabular font-semibold">{formatDMY(selectedDate)}</span>
              {!isToday && <span className="text-[10px] text-amber-200 underline">Hôm nay</span>}
            </button>
            <button
              type="button"
              onClick={() => shiftDate(1)}
              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors focus-ring"
              title="Tiến 1 ngày"
              aria-label="Tiến 1 ngày"
            >
              <ChevronRight className="w-4 h-4" strokeWidth={1.5} />
            </button>
            {lunarSummary && (
              <span className="hidden lg:inline text-[11px] text-slate-400 ml-1.5 truncate leading-normal py-[0.08em] max-w-[260px]">
                {lunarSummary}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Cụm Phải: Nút Nhắc việc & Thời tiết + Popover Sao lưu/Khôi phục SQLite */}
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

        <div className="relative" ref={backupWrapRef}>
          <button
            type="button"
            onClick={() => {
              setBackupOpen((o) => !o);
              setBackupMsg(null);
            }}
            aria-expanded={backupOpen}
            title="Sao lưu & Khôi phục dữ liệu SQLite"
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
      </div>
    </header>
  );
};

export default TopWorkspaceBar;

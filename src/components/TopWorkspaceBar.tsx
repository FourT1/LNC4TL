import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Search,
  Bell,
  Database,
  Download,
  Upload,
  ChevronLeft,
  ChevronRight,
  UserPlus,
  CalendarDays,
} from 'lucide-react';
import type {
  TabId,
  CalendarSubView,
  ChartSubView,
  PersonId,
  FamilyMember,
  AccountSpaceMode,
} from '../core/types';
import { getLunarDateInfo, formatDMY } from '../core/calendar_engine';
import { exportDatabase, importDatabase } from '../data/db';
import profiles from '../data/profiles.json';

interface TopWorkspaceBarProps {
  activeTab: TabId;
  calendarSubView: CalendarSubView;
  chartSubView: ChartSubView;
  onCalendarSubViewChange: (sub: CalendarSubView) => void;
  onChartSubViewChange: (sub: ChartSubView) => void;
  selectedDate: Date;
  onDateChange: (date: Date) => void;
  selectedPeople: PersonId[];
  onTogglePerson: (person: PersonId) => void;
  familyMembers: FamilyMember[];
  accountMode: AccountSpaceMode;
  selectedMemberIds: string[];
  onToggleMember: (memberId: string) => void;
  onOpenCommandPalette: () => void;
  onOpenReminder: () => void;
  reminderCount: number;
  onOpenAccountModal: () => void;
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
  chartSubView,
  onCalendarSubViewChange,
  onChartSubViewChange,
  selectedDate,
  onDateChange,
  selectedPeople,
  onTogglePerson,
  familyMembers,
  accountMode,
  selectedMemberIds,
  onToggleMember,
  onOpenCommandPalette,
  onOpenReminder,
  reminderCount,
  onOpenAccountModal,
}) => {
  const [backupOpen, setBackupOpen] = useState(false);
  const [busyBackup, setBusyBackup] = useState(false);
  const [backupMsg, setBackupMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const backupWrapRef = useRef<HTMLDivElement | null>(null);

  const meta: WorkspaceMeta = useMemo(() => {
    if (activeTab === 'calendar') {
      if (calendarSubView === 'daily') {
        return {
          parentLabel: 'Lịch Trạch Cát',
          onBackParent: () => onCalendarSubViewChange('month'),
          title: 'Trạch Nhật',
          subtitle: 'Chi tiết nhật vận, nghi kỵ & luận giải AI',
          showDateNav: true,
        };
      }
      return {
        title: 'Lịch Trạch Cát',
        subtitle: 'Tổng quan tháng, điểm ngày tốt xấu & sự kiện',
        showDateNav: true,
      };
    }
    if (activeTab === 'chart') {
      if (chartSubView === 'synastry') {
        return {
          parentLabel: 'Tinh Bàn Tử Vi',
          onBackParent: () => onChartSubViewChange('natal'),
          title: 'Duyên Phận',
          subtitle: 'Đối chiếu tương hợp Ngũ hành, Mệnh – Thê & Phi Tinh',
          showDateNav: false,
        };
      }
      return {
        title: 'Tinh Bàn Tử Vi',
        subtitle: 'An sao 12 cung & Đại Sư Tử Vi AI',
        showDateNav: true,
      };
    }
    if (activeTab === 'expense') {
      return {
        title: 'Quản Lý Chi Tiêu',
        subtitle: 'Dòng tiền Thu – Chi, Kho Vàng & Đồng bộ Cloud',
        showDateNav: true,
      };
    }
    return {
      title: 'Giá Vàng Trực Tiếp',
      subtitle: 'Biểu đồ & bảng giá vàng cập nhật theo phiên',
      showDateNav: false,
    };
  }, [activeTab, calendarSubView, chartSubView, onCalendarSubViewChange, onChartSubViewChange]);
  const profileT = profiles.T;
  const profileL = profiles.L;
  const hasT = selectedPeople.includes('T');
  const hasL = selectedPeople.includes('L');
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
    <header className="h-[52px] shrink-0 bg-[#0e1118]/90 backdrop-blur-md border-b border-slate-800/80 px-4 lg:px-5 flex items-center justify-between gap-3 z-20">
      {/* Cụm Trái: Breadcrumb/Tên phân hệ + Điều hướng ngày nhanh toàn cục */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            {meta.parentLabel && meta.onBackParent && (
              <>
                <button
                  type="button"
                  onClick={meta.onBackParent}
                  className="text-xs font-medium text-slate-400 hover:text-amber-300 transition-colors truncate focus-ring rounded px-1 -ml-1"
                  title={`Quay lại ${meta.parentLabel}`}
                >
                  {meta.parentLabel}
                </button>
                <ChevronRight className="w-3.5 h-3.5 text-slate-600 shrink-0" />
              </>
            )}
            <h2 className="text-sm font-bold text-white tracking-wide truncate">{meta.title}</h2>
            <span className="hidden xl:inline text-[11px] text-slate-400 truncate">
              · {meta.subtitle}
            </span>
          </div>
        </div>

        {meta.showDateNav && (
          <div className="hidden sm:flex items-center gap-1 pl-2 border-l border-slate-800/90 shrink-0">
            <button
              type="button"
              onClick={() => shiftDate(-1)}
              className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors focus-ring"
              title="Lùi 1 ngày"
              aria-label="Lùi 1 ngày"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDateChange(new Date())}
              className={`px-2 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors focus-ring ${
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
              <CalendarDays className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="num-tabular font-semibold">{formatDMY(selectedDate)}</span>
              {!isToday && <span className="text-[10px] text-amber-200 underline">Hôm nay</span>}
            </button>
            <button
              type="button"
              onClick={() => shiftDate(1)}
              className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors focus-ring"
              title="Tiến 1 ngày"
              aria-label="Tiến 1 ngày"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            {lunarSummary && (
              <span className="hidden 2xl:inline text-[11px] text-slate-400 ml-1 truncate max-w-[230px]">
                {lunarSummary}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Cụm Giữa: Nút kích hoạt Command Palette Ctrl+K */}
      <button
        type="button"
        onClick={onOpenCommandPalette}
        title="Mở bảng lệnh nhanh (Ctrl+K)"
        className="hidden md:flex items-center justify-between gap-4 w-56 lg:w-64 px-2.5 py-1.5 rounded-lg bg-[#131722] hover:bg-[#191f2e] border border-slate-700/60 hover:border-amber-500/40 text-xs text-slate-400 transition-all focus-ring"
      >
        <span className="flex items-center gap-2 truncate">
          <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="truncate">Tìm lệnh, chuyển tab...</span>
        </span>
        <span className="kbd-chip shrink-0">Ctrl K</span>
      </button>

      {/* Cụm Phải: Bộ lọc Thành viên + Thông báo + Popover Sao lưu */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Segmented Pill lọc Thành viên Gia đình */}
        <div
          className="flex items-center gap-1 bg-[#131722] border border-slate-800 rounded-lg p-0.5"
          role="group"
          aria-label="Lọc hiển thị theo thành viên"
        >
          {familyMembers.length === 1 ? (
            <div
              className="px-2 py-1 rounded-md text-xs font-medium bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1"
              title={`Đang hiển thị hồ sơ của ${familyMembers[0].name}`}
            >
              <span>{familyMembers[0].avatar}</span>
              <span className="max-w-[96px] truncate">{familyMembers[0].name}</span>
            </div>
          ) : familyMembers.length === 2 ? (
            <>
              <button
                type="button"
                aria-pressed={hasT}
                onClick={() => onTogglePerson('T')}
                title={
                  hasT && !hasL
                    ? `Đang hiển thị riêng ${profileT.name}`
                    : `Bật/tắt hiển thị của ${profileT.name}`
                }
                className={`px-2 py-1 rounded-md text-xs font-medium transition-all flex items-center gap-1 focus-ring ${
                  hasT
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                <span>{profileT.avatar}</span>
                <span className="max-w-[68px] truncate">{profileT.name}</span>
              </button>
              <button
                type="button"
                aria-pressed={hasL}
                onClick={() => onTogglePerson('L')}
                title={
                  hasL && !hasT
                    ? `Đang hiển thị riêng ${profileL.name}`
                    : `Bật/tắt hiển thị của ${profileL.name}`
                }
                className={`px-2 py-1 rounded-md text-xs font-medium transition-all flex items-center gap-1 focus-ring ${
                  hasL
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                <span>{profileL.avatar}</span>
                <span className="max-w-[68px] truncate">{profileL.name}</span>
              </button>
            </>
          ) : (
            <div className="flex items-center gap-1 max-w-[340px] overflow-x-auto">
              {familyMembers.map((member, idx) => {
                const isSelected = selectedMemberIds.includes(member.id);
                const isRose = member.slotKey === 'L' || idx % 2 === 1;
                return (
                  <button
                    key={member.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onToggleMember(member.id)}
                    title={`Bật/tắt hiển thị của ${member.name}`}
                    className={`px-2 py-1 rounded-md text-xs font-medium transition-all flex items-center gap-1 shrink-0 focus-ring ${
                      isSelected
                        ? isRose
                          ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                          : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    <span>{member.avatar}</span>
                    <span className="max-w-[60px] truncate">{member.name}</span>
                  </button>
                );
              })}
            </div>
          )}

          {familyMembers.length < 5 && (
            <button
              type="button"
              onClick={onOpenAccountModal}
              title={
                accountMode === 'solo'
                  ? 'Lập Gia Đình / Thêm Người Yêu · Vợ'
                  : `Thêm thành viên gia đình (${familyMembers.length}/5)`
              }
              aria-label={
                accountMode === 'solo'
                  ? 'Lập Gia Đình hoặc thêm Người Yêu'
                  : 'Thêm thành viên gia đình'
              }
              className="p-1 rounded-md text-slate-400 hover:text-amber-300 hover:bg-slate-800/80 transition-colors focus-ring"
            >
              <UserPlus className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Nút Thông báo Chào Ngày Mới */}
        <button
          type="button"
          onClick={onOpenReminder}
          title="Mở Thông báo hàng ngày (nhắc nhở, tin sáng, giá vàng)"
          aria-label="Mở Thông báo hàng ngày"
          className="relative p-2 rounded-lg bg-[#131722] hover:bg-[#191f2e] border border-slate-700/60 hover:border-amber-500/40 text-amber-300 transition-all focus-ring"
        >
          <Bell className="w-4 h-4" />
          {reminderCount > 0 && (
            <span className="num-tabular absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-[10px] font-bold text-white flex items-center justify-center shadow">
              {reminderCount > 9 ? '9+' : reminderCount}
            </span>
          )}
        </button>

        {/* Nút Command Palette bản gọn cho cửa sổ nhỏ (< md) */}
        <button
          type="button"
          onClick={onOpenCommandPalette}
          title="Tìm lệnh nhanh (Ctrl+K)"
          aria-label="Tìm lệnh nhanh"
          className="md:hidden p-2 rounded-lg bg-[#131722] hover:bg-[#191f2e] border border-slate-700/60 text-slate-300 transition-all focus-ring"
        >
          <Search className="w-4 h-4" />
        </button>

        {/* Popover Sao lưu Xuất / Nhập SQLite */}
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
            <Database className="w-4 h-4" />
            <span className="hidden xl:inline">Sao lưu</span>
          </button>

          {backupOpen && (
            <div className="absolute right-0 mt-2 w-64 rounded-xl bg-[#191f2e] border border-slate-700/80 shadow-2xl p-3 space-y-2 z-50 animate-palette-in">
              <div className="pb-1.5 border-b border-slate-700/60">
                <p className="text-xs font-bold text-white">Dữ liệu cục bộ (SQLite)</p>
                <p className="text-[11px] text-slate-400">Xuất bản sao lưu hoặc khôi phục từ tệp `.db`</p>
              </div>
              <button
                type="button"
                disabled={busyBackup}
                onClick={() => void runDataBackup('export')}
                className="w-full px-3 py-2 rounded-lg bg-slate-900/80 hover:bg-amber-500/15 border border-slate-700/60 hover:border-amber-500/40 text-xs font-medium text-slate-200 hover:text-amber-300 flex items-center gap-2 transition-colors disabled:opacity-50 focus-ring"
              >
                <Download className="w-3.5 h-3.5 text-amber-400" />
                <span>Xuất tệp sao lưu (.db)</span>
              </button>
              <button
                type="button"
                disabled={busyBackup}
                onClick={() => void runDataBackup('import')}
                className="w-full px-3 py-2 rounded-lg bg-slate-900/80 hover:bg-sky-500/15 border border-slate-700/60 hover:border-sky-500/40 text-xs font-medium text-slate-200 hover:text-sky-300 flex items-center gap-2 transition-colors disabled:opacity-50 focus-ring"
              >
                <Upload className="w-3.5 h-3.5 text-sky-400" />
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

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search,
  Sun,
  Calendar,
  Compass,
  Heart,
  Wallet,
  TrendingUp,
  Bell,
  Users,
  PanelLeft,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CornerDownLeft,
} from 'lucide-react';
import type {
  TabId,
  CalendarSubView,
  ChartSubView,
  PersonId,
  FamilyMember,
  AccountSpaceMode,
} from '../core/types';

interface CommandItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  shortcut?: string;
  icon: React.ReactNode;
  run: () => void;
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onTabChange: (tab: TabId) => void;
  onNavigateCalendar: (sub: CalendarSubView) => void;
  onNavigateChart: (sub: ChartSubView) => void;
  selectedDate: Date;
  onDateChange: (date: Date) => void;
  familyMembers: FamilyMember[];
  accountMode: AccountSpaceMode;
  onTogglePerson: (person: PersonId) => void;
  onToggleMember: (memberId: string) => void;
  onOpenReminder: () => void;
  onOpenAccountModal: () => void;
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
}

/** Chuẩn hóa chuỗi tìm kiếm không dấu tiếng Việt để gõ nhanh không cần bỏ dấu */
function normalizeSearch(s: string): string {
  return (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onTabChange,
  onNavigateCalendar,
  onNavigateChart,
  selectedDate,
  onDateChange,
  familyMembers,
  accountMode,
  onTogglePerson,
  onToggleMember,
  onOpenReminder,
  onOpenAccountModal,
  sidebarCollapsed,
  onToggleSidebar,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const items = useMemo<CommandItem[]>(() => {
    const goTab = (tab: TabId) => () => {
      onTabChange(tab);
      onClose();
    };
    const shiftDate = (delta: number) => () => {
      const next = new Date(selectedDate);
      next.setDate(next.getDate() + delta);
      onDateChange(next);
      onClose();
    };

    const list: CommandItem[] = [
      {
        id: 'tab-calendar-month',
        group: 'Chuyển phân hệ',
        label: 'Mở Lịch Trạch Cát (Tổng quan tháng)',
        shortcut: 'Alt+1',
        icon: <Calendar className="w-4 h-4 text-sky-400" />,
        run: () => {
          onNavigateCalendar('month');
          onClose();
        },
      },
      {
        id: 'tab-calendar-daily',
        group: 'Chuyển phân hệ',
        label: 'Mở Trạch Nhật (Chi tiết nhật vận ngày)',
        icon: <Sun className="w-4 h-4 text-amber-400" />,
        run: () => {
          onNavigateCalendar('daily');
          onClose();
        },
      },
      {
        id: 'tab-chart-natal',
        group: 'Chuyển phân hệ',
        label: 'Mở Tinh Bàn Tử Vi (12 cung & Đại Sư AI)',
        shortcut: 'Alt+2',
        icon: <Compass className="w-4 h-4 text-amber-300" />,
        run: () => {
          onNavigateChart('natal');
          onClose();
        },
      },
      {
        id: 'tab-chart-synastry',
        group: 'Chuyển phân hệ',
        label:
          accountMode === 'solo'
            ? 'Mở Duyên Phận (Chấm điểm đối tượng)'
            : 'Mở Duyên Phận (Đối chiếu cặp đôi)',
        icon: <Heart className="w-4 h-4 text-rose-400" />,
        run: () => {
          onNavigateChart('synastry');
          onClose();
        },
      },
      {
        id: 'tab-expense',
        group: 'Chuyển phân hệ',
        label: 'Mở Chi Tiêu & Kho Vàng',
        shortcut: 'Alt+3',
        icon: <Wallet className="w-4 h-4 text-emerald-400" />,
        run: goTab('expense'),
      },
      {
        id: 'tab-gold',
        group: 'Chuyển phân hệ',
        label: 'Mở Giá Vàng Trực Tiếp',
        shortcut: 'Alt+4',
        icon: <TrendingUp className="w-4 h-4 text-amber-400" />,
        run: goTab('gold'),
      },
      {
        id: 'date-today',
        group: 'Ngày & Thời gian',
        label: 'Chuyển về ngày Hôm nay',
        icon: <CalendarDays className="w-4 h-4 text-amber-400" />,
        run: () => {
          onDateChange(new Date());
          onClose();
        },
      },
      {
        id: 'date-prev',
        group: 'Ngày & Thời gian',
        label: 'Lùi 1 ngày (Hôm qua)',
        icon: <ChevronLeft className="w-4 h-4 text-slate-400" />,
        run: shiftDate(-1),
      },
      {
        id: 'date-next',
        group: 'Ngày & Thời gian',
        label: 'Tiến 1 ngày (Ngày mai)',
        icon: <ChevronRight className="w-4 h-4 text-slate-400" />,
        run: shiftDate(1),
      },
      {
        id: 'util-reminder',
        group: 'Tiện ích & Cài đặt',
        label: 'Mở Thông Báo Chào Ngày Mới',
        icon: <Bell className="w-4 h-4 text-amber-400" />,
        run: () => {
          onClose();
          onOpenReminder();
        },
      },
      {
        id: 'util-account',
        group: 'Tiện ích & Cài đặt',
        label:
          accountMode === 'solo'
            ? 'Mở Cài Đặt Tài Khoản & AI Gateway'
            : 'Mở Cài Đặt Tài Khoản, Gia Đình & AI Gateway',
        icon: <Users className="w-4 h-4 text-sky-400" />,
        run: () => {
          onClose();
          onOpenAccountModal();
        },
      },
      {
        id: 'util-sidebar',
        group: 'Tiện ích & Cài đặt',
        label: sidebarCollapsed ? 'Mở rộng thanh bên (Sidebar)' : 'Thu gọn thanh bên (Sidebar)',
        shortcut: 'Ctrl+B',
        icon: <PanelLeft className="w-4 h-4 text-slate-300" />,
        run: () => {
          onToggleSidebar();
          onClose();
        },
      },
    ];

    if (accountMode === 'family' && familyMembers.length === 2) {
      list.push(
        {
          id: 'member-T',
          group: 'Thành viên gia đình',
          label: 'Bật / tắt góc nhìn của T',
          icon: <span className="text-sm">🐉</span>,
          run: () => {
            onTogglePerson('T');
            onClose();
          },
        },
        {
          id: 'member-L',
          group: 'Thành viên gia đình',
          label: 'Bật / tắt góc nhìn của L',
          icon: <span className="text-sm">🦋</span>,
          run: () => {
            onTogglePerson('L');
            onClose();
          },
        }
      );
    } else if (accountMode === 'family' && familyMembers.length > 2) {
      for (const m of familyMembers) {
        list.push({
          id: `member-${m.id}`,
          group: 'Thành viên gia đình',
          label: `Bật / tắt hiển thị của ${m.name}`,
          icon: <span className="text-sm">{m.avatar}</span>,
          run: () => {
            onToggleMember(m.id);
            onClose();
          },
        });
      }
    }

    return list;
  }, [
    onTabChange,
    onNavigateCalendar,
    onNavigateChart,
    onClose,
    selectedDate,
    onDateChange,
    onOpenReminder,
    onOpenAccountModal,
    sidebarCollapsed,
    onToggleSidebar,
    familyMembers,
    accountMode,
    onTogglePerson,
    onToggleMember,
  ]);

  const filtered = useMemo(() => {
    const q = normalizeSearch(query);
    if (!q) return items;
    return items.filter(
      (item) =>
        normalizeSearch(item.label).includes(q) ||
        normalizeSearch(item.group).includes(q) ||
        (item.shortcut && normalizeSearch(item.shortcut).includes(q))
    );
  }, [items, query]);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [isOpen]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!isOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0
      );
    } else if (e.key === 'Enter' && filtered[activeIndex]) {
      e.preventDefault();
      filtered[activeIndex].run();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] bg-black/65 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-[#191f2e] border border-slate-700/80 shadow-2xl overflow-hidden animate-palette-in"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-700/60">
          <Search className="w-4 h-4 text-amber-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Nhập lệnh, tên phân hệ, ngày hoặc cài đặt..."
            className="flex-1 bg-transparent text-sm text-white placeholder-slate-400 focus:outline-none"
          />
          <span className="kbd-chip">Esc</span>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">
              Không tìm thấy lệnh phù hợp với &ldquo;{query}&rdquo;.
            </p>
          ) : (
            filtered.map((item, idx) => {
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={item.run}
                  className={`w-full px-3 py-2 rounded-lg text-left flex items-center justify-between gap-3 transition-colors ${
                    isSelected
                      ? 'bg-amber-500/15 text-amber-200 border border-amber-500/35'
                      : 'text-slate-200 hover:bg-slate-800/60 border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="shrink-0">{item.icon}</span>
                    <div className="min-w-0">
                      <p className="text-xs font-medium truncate">{item.label}</p>
                      <p className="text-[10px] text-slate-400 truncate">{item.group}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {item.shortcut && <span className="kbd-chip">{item.shortcut}</span>}
                    {isSelected && <CornerDownLeft className="w-3.5 h-3.5 text-amber-400" />}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 border-t border-slate-700/60 bg-[#0e1118]/70 flex items-center justify-between text-[11px] text-slate-400">
          <span>↑↓ Di chuyển • Enter Chọn • Esc Đóng</span>
          <span>Lưu Nhật Các Desktop</span>
        </div>
      </div>
    </div>
  );
};

export default CommandPalette;

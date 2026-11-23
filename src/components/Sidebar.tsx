import React, { useState, useEffect } from 'react';
import {
  Calendar,
  Compass,
  Wallet,
  Sparkles,
  TrendingUp,
  Users,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import type {
  TabId,
  AuthSession,
  FamilyMember,
  AccountSpaceMode,
} from '../core/types';
import { CURRENT_APP_VERSION } from '../core/version';
import { checkForAppUpdate, openUpdateDownload, type UpdateCheckResult } from '../core/updater';

interface SidebarProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  authSession: AuthSession;
  accountMode: AccountSpaceMode;
  familyMembers: FamilyMember[];
  onOpenAccountModal: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

interface NavGroup {
  groupLabel: string;
  items: {
    id: TabId;
    label: string;
    shortcut: string;
    icon: React.FC<{ className?: string }>;
  }[];
}

// Tổ chức 4 phân hệ thành 2 cụm theo luồng Tổng thể -> Chi tiết (Mệnh Lý -> Tài Chính)
const NAV_GROUPS: NavGroup[] = [
  {
    groupLabel: 'Mệnh Lý & Lịch Pháp',
    items: [
      { id: 'calendar', label: 'Lịch & Trạch Nhật', shortcut: 'Alt+1', icon: Calendar },
      { id: 'chart', label: 'Tinh Bàn & Duyên Phận', shortcut: 'Alt+2', icon: Compass },
    ],
  },
  {
    groupLabel: 'Tài Chính & Tích Sản',
    items: [
      { id: 'expense', label: 'Chi Tiêu', shortcut: 'Alt+3', icon: Wallet },
      { id: 'gold', label: 'Giá Vàng', shortcut: 'Alt+4', icon: TrendingUp },
    ],
  },
];

const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onTabChange,
  authSession,
  accountMode,
  familyMembers,
  onOpenAccountModal,
  collapsed,
  onToggleCollapse,
}) => {
  const [updateInfo, setUpdateInfo] = useState<UpdateCheckResult | null>(null);

  const activeMemberObj =
    familyMembers.find((m) => m.id === authSession.memberId) || familyMembers[0];

  useEffect(() => {
    // Tự động kiểm tra cập nhật ngầm khi mở app
    void checkForAppUpdate().then((res) => {
      if (res && res.hasUpdate) {
        setUpdateInfo(res);
      }
    });
  }, []);

  return (
    <aside
      className={`${
        collapsed ? 'w-[68px]' : 'w-[232px]'
      } flex-shrink-0 h-full bg-[#0e1118] border-r border-slate-800/80 flex flex-col transition-[width] duration-200 select-none`}
    >
      {/* Đầu Sidebar: Thương hiệu + Nút thu gọn/mở rộng (Ctrl+B) */}
      <div
        className={`h-[52px] px-3 border-b border-slate-800/80 flex items-center ${
          collapsed ? 'justify-center' : 'justify-between'
        } gap-2 shrink-0`}
      >
        {!collapsed && (
          <div className="min-w-0 pl-1">
            <h1 className="text-sm font-bold text-amber-400 tracking-wide truncate flex items-center gap-1.5">
              <span className="text-amber-500/80 text-xs">✦</span>
              <span>Lưu Nhật Các</span>
            </h1>
            <p className="text-[10px] text-slate-400 truncate">
              {accountMode === 'solo'
                ? 'Không gian cá nhân'
                : authSession.familyName || 'Không gian gia đình'}
            </p>
          </div>
        )}
        <button
          type="button"
          onClick={onToggleCollapse}
          title={collapsed ? 'Mở rộng thanh bên (Ctrl+B)' : 'Thu gọn thanh bên (Ctrl+B)'}
          aria-label={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
          className="p-1.5 rounded-lg text-slate-400 hover:text-amber-300 hover:bg-slate-800/70 transition-colors focus-ring shrink-0"
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
      </div>

      {/* Điều hướng 2 cụm chức năng */}
      <nav className="flex-1 px-2.5 py-3 space-y-4 overflow-y-auto">
        {NAV_GROUPS.map((group) => (
          <div key={group.groupLabel} className="space-y-1">
            {!collapsed && (
              <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400/80">
                {group.groupLabel}
              </p>
            )}
            {group.items.map(({ id, label, shortcut, icon: Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onTabChange(id)}
                  title={`${label} (${shortcut})`}
                  className={`w-full flex items-center ${
                    collapsed ? 'justify-center px-2' : 'justify-between px-2.5'
                  } py-2 rounded-lg text-sm font-medium transition-all duration-150 focus-ring ${
                    isActive
                      ? 'bg-amber-500/15 text-amber-300 border-l-2 border-amber-400 shadow-[inset_0_1px_0_0_rgba(251,191,36,0.12)]'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-[#191f2e]/70 border-l-2 border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-amber-400' : ''}`} />
                    {!collapsed && <span className="truncate">{label}</span>}
                  </span>
                  {!collapsed && (
                    <span
                      className={`text-[10px] font-mono ${
                        isActive ? 'text-amber-400/80' : 'text-slate-500'
                      }`}
                    >
                      {shortcut}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Chân Sidebar: Thẻ Tài Khoản/Gia Đình & Phiên bản */}
      <div className="p-2.5 border-t border-slate-800/80 space-y-2 shrink-0">
        <button
          type="button"
          onClick={onOpenAccountModal}
          title={
            accountMode === 'solo'
              ? 'Quản lý Hồ sơ Cá nhân, Lập Gia Đình & Cài Đặt AI Gateway'
              : 'Quản lý Tài khoản, Thành viên (tối đa 5) & Cài Đặt AI Gateway'
          }
          className={`w-full ${
            collapsed ? 'p-2 justify-center' : 'px-2.5 py-2 justify-between'
          } rounded-xl bg-[#131722] hover:bg-[#191f2e] border border-slate-700/60 hover:border-amber-500/40 flex items-center gap-2 text-left transition-all focus-ring`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-base shrink-0">{activeMemberObj?.avatar || '👤'}</span>
            {!collapsed && (
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-200 truncate">
                  {authSession.displayName}
                </p>
                <p className="text-[10px] text-amber-400/85 truncate">
                  {accountMode === 'solo'
                    ? 'Tài khoản cá nhân • AI & Cài đặt'
                    : `Gia đình (${familyMembers.length}/5) • AI & Cài đặt`}
                </p>
              </div>
            )}
          </div>
          {!collapsed && <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
        </button>

        {!collapsed ? (
          <div className="px-1 flex items-center justify-between text-[11px] text-slate-400">
            <span className="num-tabular">LNC4TL v{CURRENT_APP_VERSION}</span>
            {updateInfo && updateInfo.hasUpdate ? (
              <button
                type="button"
                onClick={() => openUpdateDownload(updateInfo.downloadUrl)}
                className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold hover:bg-amber-500/30 transition-all animate-pulse flex items-center gap-1"
                title={`Có bản mới v${updateInfo.latestVersion}: ${updateInfo.changelog}. Bấm để tải cập nhật!`}
              >
                <Sparkles className="w-3 h-3 text-amber-400" />
                <span>v{updateInfo.latestVersion}</span>
              </button>
            ) : (
              <span className="text-[10px] text-emerald-400/80">✓ Mới nhất</span>
            )}
          </div>
        ) : (
          <div className="text-center text-[10px] text-slate-500 font-mono num-tabular">
            v{CURRENT_APP_VERSION}
          </div>
        )}
      </div>
    </aside>
  );
};

export default Sidebar;

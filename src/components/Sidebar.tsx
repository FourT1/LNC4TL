import React, { useState, useEffect } from 'react';
import {
  Calendar,
  Compass,
  Sparkles,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import type {
  TabId,
  AuthSession,
  PersonProfile,
} from '../core/types';
import { CURRENT_APP_VERSION } from '../core/version';
import { checkForAppUpdate, openUpdateDownload, type UpdateCheckResult } from '../core/updater';
import BrandEmblem from './shared/BrandEmblem';

export interface SidebarProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  authSession: AuthSession;
  profile: PersonProfile | null;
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
    icon: React.ComponentType<{ className?: string; strokeWidth?: string | number }>;
  }[];
}

// Tổ chức 2 phân hệ chính theo nhóm Mệnh Lý & Lịch Pháp
const NAV_GROUPS: NavGroup[] = [
  {
    groupLabel: 'Mệnh Lý & Lịch Pháp',
    items: [
      { id: 'calendar', label: 'Lịch Tử Vi AI', shortcut: 'Alt+1', icon: Calendar },
      { id: 'chart', label: 'Tinh Bàn', shortcut: 'Alt+2', icon: Compass },
    ],
  },
];

const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onTabChange,
  authSession,
  profile,
  onOpenAccountModal,
  collapsed,
  onToggleCollapse,
}) => {
  const [updateInfo, setUpdateInfo] = useState<UpdateCheckResult | null>(null);

  useEffect(() => {
    // Tự động kiểm tra cập nhật ngầm khi mở app
    void checkForAppUpdate().then((res) => {
      if (res && res.hasUpdate) {
        setUpdateInfo(res);
      }
    });
  }, []);

  const isAdmin = authSession.role === 'admin';
  const displayAvatar = profile?.avatar || authSession.avatar || '🐉';
  const displayName =
    profile?.name || authSession.displayName || authSession.email || authSession.username;
  const accountSubtitle = isAdmin
    ? 'Quản trị • AI & Cài đặt'
    : 'Hồ sơ cá nhân & Mật khẩu';
  const accountButtonTitle = isAdmin
    ? 'Quản trị Hồ sơ cá nhân, AI Gateway, Mật khẩu & Supabase'
    : 'Quản lý Hồ sơ cá nhân & Mật khẩu';

  return (
    <aside
      className={`${
        collapsed ? 'w-[68px]' : 'w-[232px]'
      } flex-shrink-0 h-full bg-obsidian-rail/[0.96] border-r border-slate-800/80 hidden md:flex flex-col transition-[width] duration-200 select-none`}
    >
      {/* Đầu Sidebar: Biểu tượng gốc + Thương hiệu + Nút thu gọn/mở rộng (Ctrl+B) */}
      <div
        className={`h-[52px] ${
          collapsed ? 'px-1.5 justify-between gap-1' : 'px-3 justify-between gap-2'
        } border-b border-slate-800/80 flex items-center shrink-0`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <BrandEmblem size={28} className="shrink-0" />
          {!collapsed && (
            <div className="min-w-0">
              <h1 className="text-sm font-bold text-amber-400 tracking-wide truncate leading-normal py-[0.08em]">
                Lưu Nhật Các
              </h1>
              <p className="text-[10px] text-slate-400 truncate leading-normal py-[0.08em]">
                Không gian cá nhân
              </p>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={onToggleCollapse}
          title={collapsed ? 'Mở rộng thanh bên (Ctrl+B)' : 'Thu gọn thanh bên (Ctrl+B)'}
          aria-label={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
          className={`${
            collapsed ? 'p-1' : 'p-1.5'
          } rounded-lg text-slate-400 hover:text-amber-300 hover:bg-slate-800/70 transition-colors focus-ring shrink-0`}
        >
          {collapsed ? (
            <PanelLeftOpen className="w-4 h-4" strokeWidth={1.5} />
          ) : (
            <PanelLeftClose className="w-4 h-4" strokeWidth={1.5} />
          )}
        </button>
      </div>

      {/* Điều hướng phân hệ */}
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
                      ? 'bg-accent/15 text-accent-fg border-l-2 border-accent shadow-[inset_0_1px_0_0_rgb(var(--accent-rgb)/0.12)]'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-obsidian-elevated/70 border-l-2 border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-accent-fg' : ''}`}
                      strokeWidth={1.5}
                    />
                    {!collapsed && (
                      <span className="truncate leading-normal py-[0.08em]">{label}</span>
                    )}
                  </span>
                  {!collapsed && (
                    <span
                      className={`text-[10px] font-mono num-tabular ${
                        isActive ? 'text-accent-fg/80' : 'text-slate-500'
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

      {/* Chân Sidebar: Thẻ Hồ Sơ Cá Nhân & Phiên bản */}
      <div className="p-2.5 border-t border-slate-800/80 space-y-2 shrink-0">
        <button
          type="button"
          onClick={onOpenAccountModal}
          title={accountButtonTitle}
          className={`w-full ${
            collapsed ? 'p-2 justify-center' : 'px-2.5 py-2 justify-between'
          } rounded-xl bg-obsidian-card hover:bg-obsidian-elevated border border-slate-700/60 hover:border-amber-500/40 flex items-center gap-2 text-left transition-all focus-ring`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-base shrink-0">{displayAvatar}</span>
            {!collapsed && (
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <p className="text-xs font-bold text-slate-200 truncate leading-normal py-[0.08em]">
                    {displayName}
                  </p>
                  {isAdmin && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-[9px] font-bold tracking-wider text-amber-300 shrink-0 leading-none">
                      ADMIN
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-amber-400/85 truncate leading-normal py-[0.08em]">
                  {accountSubtitle}
                </p>
              </div>
            )}
          </div>
          {!collapsed && (
            <Settings className="w-4 h-4 text-slate-400 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          )}
        </button>

        {!collapsed ? (
          <div className="px-1 flex items-center justify-between text-[11px] text-slate-400">
            <span className="num-tabular">LNC4TL v{CURRENT_APP_VERSION}</span>
            {updateInfo && updateInfo.hasUpdate ? (
              <button
                type="button"
                onClick={() => openUpdateDownload(updateInfo.downloadUrl)}
                className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold hover:bg-amber-500/30 transition-all animate-pulse flex items-center gap-1 num-tabular"
                title={`Có bản mới v${updateInfo.latestVersion}: ${updateInfo.changelog}. Bấm để tải cập nhật!`}
              >
                <Sparkles className="w-3 h-3 text-amber-400" strokeWidth={1.5} aria-hidden="true" />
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

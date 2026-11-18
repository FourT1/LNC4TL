import React, { useState, useEffect } from 'react';
import {
  Sun,
  Heart,
  Calendar,
  Compass,
  Wallet,
  Download,
  Upload,
  Sparkles,
  Bell,
  TrendingUp,
  Users,
} from 'lucide-react';
import type { TabId, PersonId, AuthSession, FamilyMember } from '../core/types';
import profiles from '../data/profiles.json';
import { exportDatabase, importDatabase } from '../data/db';
import { CURRENT_APP_VERSION } from '../core/version';
import { checkForAppUpdate, openUpdateDownload, type UpdateCheckResult } from '../core/updater';

interface SidebarProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  selectedPeople: PersonId[];
  onTogglePerson: (person: PersonId) => void;
  /** Mở lại Pop-up Thông báo hàng ngày */
  onOpenReminder: () => void;
  /** Phiên đăng nhập hiện tại & danh sách thành viên gia đình (tối đa 5 người) */
  authSession: AuthSession;
  familyMembers: FamilyMember[];
  selectedMemberIds: string[];
  onToggleMember: (memberId: string) => void;
  onOpenAccountModal: () => void;
}

const tabs: { id: TabId; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'daily', label: 'Trạch Nhật', icon: Sun },
  { id: 'synastry', label: 'Duyên Phận', icon: Heart },
  { id: 'calendar', label: 'Lịch Trạch Cát', icon: Calendar },
  { id: 'chart', label: 'Tinh Bàn', icon: Compass },
  { id: 'expense', label: 'Chi Tiêu', icon: Wallet },
  { id: 'gold', label: 'Giá Vàng', icon: TrendingUp },
];

const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onTabChange,
  selectedPeople,
  onTogglePerson,
  onOpenReminder,
  authSession,
  familyMembers,
  selectedMemberIds,
  onToggleMember,
  onOpenAccountModal,
}) => {
  const profileT = profiles.T;
  const profileL = profiles.L;
  const hasT = selectedPeople.includes('T');
  const hasL = selectedPeople.includes('L');
  const [busy, setBusy] = useState(false);
  const [dataMsg, setDataMsg] = useState<{ ok: boolean; text: string } | null>(null);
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

  const runData = async (kind: 'export' | 'import') => {
    setBusy(true);
    setDataMsg(null);
    try {
      if (kind === 'export') {
        if (await exportDatabase()) setDataMsg({ ok: true, text: 'Đã xuất dữ liệu.' });
      } else if (await importDatabase()) {
        window.location.reload();
      }
    } catch (err) {
      setDataMsg({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <aside className="w-[220px] flex-shrink-0 h-full bg-zinc-900/80 border-r border-slate-700/50 flex flex-col">
      {/* Logo */}
      <div className="px-5 pt-5 pb-3">
        <div className="text-center">
          <p className="text-xs text-amber-500/60 tracking-[0.3em] mb-1">✦ ✦ ✦</p>
          <h1 className="text-lg font-bold text-amber-400 tracking-wide">
            Lưu Nhật Các
          </h1>
          <p className="text-[10px] text-slate-500 mt-0.5 tracking-wider truncate">
            {authSession.familyName || 'LNC4TL'}
          </p>
        </div>
      </div>

      {/* Separator */}
      <div className="mx-4 border-t border-slate-700/40" />

      {/* Avatars + Thẻ Tài Khoản Đang Đăng Nhập */}
      <div className="px-3 py-3 space-y-2.5">
        <div className="flex items-center justify-center gap-3">
          <div className="text-center">
            <div className="text-2xl mb-0.5">{profileT.avatar}</div>
            <p className="text-xs font-medium text-amber-400 truncate max-w-[75px]">
              {profileT.name}
            </p>
          </div>
          <span className="text-rose-400 text-sm">♥</span>
          <div className="text-center">
            <div className="text-2xl mb-0.5">{profileL.avatar}</div>
            <p className="text-xs font-medium text-rose-400 truncate max-w-[75px]">
              {profileL.name}
            </p>
          </div>
        </div>

        {/* Nút Tài khoản đang đăng nhập & Quản lý Gia đình */}
        <button
          type="button"
          onClick={onOpenAccountModal}
          title="Quản lý Tài khoản, Thành viên gia đình (tối đa 5 người) & Đăng xuất"
          className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950/80 hover:bg-slate-800/90 border border-slate-700/60 hover:border-amber-500/40 flex items-center justify-between gap-2 text-left transition-all"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-base shrink-0">{activeMemberObj?.avatar || '👤'}</span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-slate-200 truncate">
                {authSession.displayName} ({authSession.username})
              </p>
              <p className="text-[10px] text-amber-400/80 truncate">
                Gia đình ({familyMembers.length}/5) • Đổi TK
              </p>
            </div>
          </div>
          <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        </button>
      </div>

      {/* Separator */}
      <div className="mx-4 border-t border-slate-700/40" />

      {/* Nút mở lại Pop-up Thông báo hàng ngày bất kỳ lúc nào */}
      <div className="px-3 pt-3">
        <button
          type="button"
          onClick={onOpenReminder}
          title="Mở Thông báo hàng ngày (nhắc nhở, tin công nghệ, giá vàng)"
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold text-amber-300 bg-amber-500/10 border border-amber-500/40 hover:bg-amber-500/20 hover:text-amber-200 transition-all duration-200"
        >
          <Bell className="w-4 h-4" />
          Thông báo
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto">
        {tabs.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => onTabChange(id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
                isActive
                  ? 'bg-amber-500/20 text-amber-400 border-l-2 border-amber-400'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 border-l-2 border-transparent'
              }`}
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              {label}
            </button>
          );
        })}
      </nav>

      {/* Separator */}
      <div className="mx-4 border-t border-slate-700/40" />

      {/* Person Filter (hỗ trợ từ 2 đến 5 thành viên trong gia đình) */}
      <div className="px-4 py-3">
        <div className="flex items-center justify-between mb-2">
          <p className="text-[10px] text-slate-500 uppercase tracking-wider">
            Hiển thị cho ({familyMembers.length})
          </p>
          {familyMembers.length < 5 && (
            <button
              type="button"
              onClick={onOpenAccountModal}
              className="text-[10px] text-amber-400/80 hover:text-amber-300"
              title="Thêm thành viên gia đình (tối đa 5 người)"
            >
              + Thành viên
            </button>
          )}
        </div>

        {familyMembers.length <= 2 ? (
          <div className="flex gap-1">
            <button
              type="button"
              aria-pressed={hasT}
              onClick={() => onTogglePerson('T')}
              title={hasT && !hasL ? `Đang hiển thị riêng ${profileT.name}` : `Bật/tắt hiển thị của ${profileT.name}`}
              className={`flex-1 py-1.5 px-1 rounded-lg text-xs font-medium truncate transition-all duration-200 ${
                hasT
                  ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                  : 'text-slate-500 hover:text-slate-300 border border-slate-700/40'
              }`}
            >
              {profileT.avatar} {profileT.name}
            </button>
            <button
              type="button"
              aria-pressed={hasL}
              onClick={() => onTogglePerson('L')}
              title={hasL && !hasT ? `Đang hiển thị riêng ${profileL.name}` : `Bật/tắt hiển thị của ${profileL.name}`}
              className={`flex-1 py-1.5 px-1 rounded-lg text-xs font-medium truncate transition-all duration-200 ${
                hasL
                  ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                  : 'text-slate-500 hover:text-slate-300 border border-slate-700/40'
              }`}
            >
              {profileL.avatar} {profileL.name}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-1">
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
                  className={`py-1.5 px-1.5 rounded-lg text-xs font-medium truncate transition-all duration-200 ${
                    isSelected
                      ? isRose
                        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                        : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                      : 'text-slate-500 hover:text-slate-300 border border-slate-700/40'
                  }`}
                >
                  {member.avatar} {member.name}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Data Export/Import & App Version */}
      <div className="px-4 pb-4 space-y-2">
        <div className="flex gap-1">
          <button
            disabled={busy}
            onClick={() => void runData('export')}
            className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-xs text-slate-400 hover:text-amber-400 border border-slate-700/40 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" /> Xuất
          </button>
          <button
            disabled={busy}
            onClick={() => void runData('import')}
            className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-xs text-slate-400 hover:text-amber-400 border border-slate-700/40 disabled:opacity-50"
          >
            <Upload className="w-3.5 h-3.5" /> Nhập
          </button>
        </div>
        {dataMsg && (
          <p className={`mt-1 text-[10px] break-words ${dataMsg.ok ? 'text-amber-400' : 'text-red-400'}`}>
            {dataMsg.text}
          </p>
        )}

        {/* Hiển thị số phiên bản & Nút cập nhật tự động nếu có bản mới */}
        <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500">
          <span>LNC4TL v{CURRENT_APP_VERSION}</span>
          {updateInfo && updateInfo.hasUpdate ? (
            <button
              type="button"
              onClick={() => openUpdateDownload(updateInfo.downloadUrl)}
              className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold hover:bg-amber-500/30 transition-all animate-pulse flex items-center gap-1"
              title={`Có bản mới v${updateInfo.latestVersion}: ${updateInfo.changelog}. Bấm để tải cập nhật!`}
            >
              <Sparkles className="w-3 h-3 text-amber-400" />
              <span>v{updateInfo.latestVersion} mới!</span>
            </button>
          ) : (
            <span className="text-[10px] text-emerald-500/70">✓ Mới nhất</span>
          )}
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;

// ============================================================================
// account/AccountSettingsContent.tsx — Nội dung Hồ sơ & Cài đặt tài khoản dùng chung:
//  - mode === 'modal': Hộp thoại Desktop (AccountSwitchModal) có Header đóng (X),
//    lưới 3/5 tab, vùng cuộn nội bộ và Footer 2 nút tài khoản.
//  - mode === 'page': Trang Tab 4 "Hồ Sơ" trên Mobile (6B-ii) không lặp Header X,
//    thanh sub-tab cuộn ngang mượt (min-h 44px), thân thẻ kính mờ 88% bo 18px và
//    2 nút thao tác tài khoản full-touch cuối trang.
// ============================================================================
import React, { useState, useEffect, useCallback } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  KeyRound,
  LogOut,
  Palette,
  Sparkles,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import type { AuthSession, PersonProfile } from '../../core/types';
import { isTauriRuntime } from '../../core/shared/runtime';
import SupabaseConfigPanel from '../shared/SupabaseConfigPanel';
import PersonalProfileSection from './PersonalProfileSection';
import AiGatewaySettingsSection from './AiGatewaySettingsSection';
import AccountPasswordSection from './AccountPasswordSection';
import AppearanceSettingsSection from './AppearanceSettingsSection';
import DataBackupSection from './DataBackupSection';

export interface AccountSettingsContentProps {
  mode: 'modal' | 'page';
  session: AuthSession;
  profile: PersonProfile | null;
  onProfileUpdated: (profile: PersonProfile, session: AuthSession) => void;
  onLogout: () => void;
  onStartRegisterNewAccount: () => void;
  onClose?: () => void;
  onBusyChange?: (busy: boolean) => void;
}

type ModalSection = 'profile' | 'ai_gateway' | 'password' | 'appearance' | 'supabase';

export const AccountSettingsContent: React.FC<AccountSettingsContentProps> = ({
  mode,
  session,
  profile,
  onProfileUpdated,
  onLogout,
  onStartRegisterNewAccount,
  onClose,
  onBusyChange,
}) => {
  const isAdmin = session.role === 'admin';
  const [section, setSection] = useState<ModalSection>('profile');
  const [busy, setBusyState] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const setBusy = useCallback(
    (next: boolean) => {
      setBusyState(next);
      onBusyChange?.(next);
    },
    [onBusyChange]
  );

  useEffect(() => {
    if (!isAdmin && (section === 'ai_gateway' || section === 'supabase')) {
      setSection('profile');
    }
  }, [isAdmin, section]);

  // Giữ nguyên quy tắc phân quyền: chỉ ai_gateway & supabase dành riêng cho Admin;
  // appearance mở cho cả User thường (3 tab) và Admin (5 tab) — Q6=B.
  const effectiveSection: ModalSection =
    !isAdmin && (section === 'ai_gateway' || section === 'supabase')
      ? 'profile'
      : section;

  const displayEmail = session.email || session.username;

  const selectTab = (target: ModalSection) => {
    setSection(target);
    setMsg(null);
  };

  const tabButtonBase =
    mode === 'page'
      ? 'min-h-[44px] flex-1 shrink-0 px-2.5 rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors focus-ring'
      : 'py-2 px-2 max-sm:min-h-[44px] max-sm:shrink-0 max-sm:px-3 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-colors focus-ring';

  /** Mục đang chọn: trang điện thoại dùng chung màu nhấn, cửa sổ desktop giữ màu riêng từng mục */
  const tabActive = (desktopClass: string) =>
    mode === 'page' ? 'bg-accent/15 text-accent-fg border border-accent/50' : desktopClass;

  const renderTabButtons = () => (
    <>
      <button
        type="button"
        onClick={() => selectTab('profile')}
        className={`${tabButtonBase} ${
          effectiveSection === 'profile'
            ? 'bg-accent/15 text-accent-fg border border-accent/50'
            : 'text-ink-soft hover:text-ink border border-transparent'
        }`}
      >
        <UserCheck className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
        <span className="truncate leading-normal py-[0.08em]">{mode === 'page' ? 'Hồ sơ' : 'Hồ sơ cá nhân'}</span>
      </button>

      {isAdmin && (
        <button
          type="button"
          onClick={() => selectTab('ai_gateway')}
          className={`${tabButtonBase} ${
            effectiveSection === 'ai_gateway'
              ? tabActive('bg-sky-600/20 text-sky-700 border border-sky-600/40')
              : 'text-ink-soft hover:text-ink border border-transparent'
          }`}
        >
          <Sparkles className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <span className="truncate leading-normal py-[0.08em]">{mode === 'page' ? 'AI' : 'AI Gateway'}</span>
        </button>
      )}

      <button
        type="button"
        onClick={() => selectTab('password')}
        className={`${tabButtonBase} ${
          effectiveSection === 'password'
            ? tabActive('bg-rose-600/20 text-rose-700 border border-rose-600/40')
            : 'text-ink-soft hover:text-ink border border-transparent'
        }`}
      >
        <KeyRound className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
        <span className="truncate leading-normal py-[0.08em]">{mode === 'page' ? 'Mật khẩu' : 'Đổi mật khẩu'}</span>
      </button>

      <button
        type="button"
        onClick={() => selectTab('appearance')}
        className={`${tabButtonBase} ${
          effectiveSection === 'appearance'
            ? 'bg-accent/15 text-accent-fg border border-accent/50'
            : 'text-ink-soft hover:text-ink border border-transparent'
        }`}
      >
        <Palette className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
        <span className="truncate leading-normal py-[0.08em]">Giao diện</span>
      </button>

      {isAdmin && (
        <button
          type="button"
          onClick={() => selectTab('supabase')}
          className={`${tabButtonBase} ${
            effectiveSection === 'supabase'
              ? tabActive('bg-emerald-600/20 text-emerald-700 border border-emerald-600/40')
              : 'text-ink-soft hover:text-ink border border-transparent'
          }`}
        >
          <Database className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <span className="truncate leading-normal py-[0.08em]">Supabase</span>
        </button>
      )}
    </>
  );

  const renderActiveSection = () => (
    <>
      {msg && (
        <div
          className={`px-3.5 py-2.5 rounded-xl text-xs border flex items-center gap-2 ${
            msg.ok
              ? 'bg-emerald-600/15 border-emerald-600/40 text-emerald-700'
              : 'bg-red-600/15 border-red-600/40 text-red-700'
          }`}
        >
          {msg.ok ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          )}
          <span>{msg.text}</span>
        </div>
      )}

      {effectiveSection === 'profile' && (
        <PersonalProfileSection
          session={session}
          profile={profile}
          busy={busy}
          onBusyChange={setBusy}
          onFeedback={setMsg}
          onProfileUpdated={onProfileUpdated}
        />
      )}

      {isAdmin && effectiveSection === 'ai_gateway' && (
        <AiGatewaySettingsSection
          busy={busy}
          onBusyChange={setBusy}
          onFeedback={setMsg}
        />
      )}

      {effectiveSection === 'password' && (
        <AccountPasswordSection
          accountId={session.accountId}
          email={displayEmail}
          busy={busy}
          onBusyChange={setBusy}
          onFeedback={setMsg}
        />
      )}

      {effectiveSection === 'appearance' && (
        <AppearanceSettingsSection busy={busy} onBusyChange={setBusy} onFeedback={setMsg} />
      )}

      {isAdmin && effectiveSection === 'supabase' && (
        <SupabaseConfigPanel
          onSaved={(enabled) =>
            setMsg({
              ok: true,
              text: enabled
                ? 'Đã lưu cấu hình đồng bộ Supabase PostgreSQL.'
                : 'Đã tắt đồng bộ Supabase.',
            })
          }
        />
      )}
    </>
  );

  // ---------------------------------------------------------------- Chế độ Trang Mobile (6B-ii)
  if (mode === 'page') {
    return (
      <div className="w-full max-w-3xl mx-auto px-3 py-3 space-y-3 min-w-0 animate-fade-in">
        {/* Dải định danh: bỏ trên mobile (ADMIN đã ở thanh trên, email ở thẻ hồ sơ) */}
        <div className="hidden px-3.5 py-2.5 rounded-[18px] bg-paper-rail/90 border border-line flex items-center justify-between gap-2 text-xs min-w-0">
          <p className="text-ink-soft truncate leading-normal py-[0.08em] min-w-0">
            Đang đăng nhập:{' '}
            <strong className="text-accent-fg">
              {profile?.name || session.displayName}
            </strong>{' '}
            <span className="text-ink-soft">({displayEmail})</span>
          </p>
          {isAdmin && (
            <span className="px-2 py-0.5 rounded-md bg-accent/20 border border-accent/50 text-[11px] max-md:text-[12px] font-bold tracking-wider text-accent-fg leading-none shrink-0">
              ADMIN
            </span>
          )}
        </div>

        {/* Thanh sub-tab cuộn ngang mượt */}
        <div
          role="tablist"
          aria-label="Mục cài đặt tài khoản"
          className="flex overflow-x-auto no-scrollbar gap-1 p-1.5 rounded-[16px] bg-paper-rail/90 border border-line"
        >
          {renderTabButtons()}
        </div>

        {/* Thân thẻ bán đặc; mọi nút và ô nhập bên trong cao tối thiểu 44px */}
        <div className="bg-paper-card/[0.88] backdrop-blur-md rounded-[16px] p-3 border border-line/80 space-y-3 min-w-0 [&_button]:min-h-[44px] [&_select]:min-h-[44px] [&_input:not([type=checkbox])]:min-h-[44px] [&_label:has(input[type=checkbox])]:min-h-[44px]">
          {renderActiveSection()}
          {isAdmin && effectiveSection === 'profile' && isTauriRuntime() && <DataBackupSection />}
        </div>

        {/* 2 nút thao tác tài khoản full-touch cuối trang */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onStartRegisterNewAccount}
            className="w-full min-h-[44px] px-3 py-2 rounded-[14px] bg-paper-card/90 hover:bg-paper-sunk text-accent-fg border border-accent/50 text-xs font-semibold flex items-center justify-center gap-2 transition-all focus-ring disabled:opacity-50"
          >
            <UserPlus className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            <span className="truncate py-[0.08em]">Đăng ký mới</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onLogout}
            className="w-full min-h-[44px] px-3 py-2 rounded-[14px] bg-paper-card/90 hover:bg-red-600/10 text-red-700 border border-red-600/50 text-xs font-semibold flex items-center justify-center gap-2 transition-all focus-ring disabled:opacity-50"
          >
            <LogOut className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            <span className="truncate py-[0.08em]">Đăng xuất</span>
          </button>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------- Chế độ Modal Desktop
  return (
    <>
      {/* Header */}
      <div className="px-6 py-4 bg-paper-card border-b border-line flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-ink flex items-center gap-2 flex-wrap leading-normal">
            <UserCheck className="w-5 h-5 text-accent-fg shrink-0" strokeWidth={1.5} aria-hidden="true" />
            <span>
              {isAdmin
                ? 'Hồ Sơ Cá Nhân & Cài Đặt AI Gateway'
                : 'Tài Khoản & Hồ Sơ Cá Nhân'}
            </span>
            {isAdmin && (
              <span className="px-2 py-0.5 rounded-md bg-accent/20 border border-accent/50 text-[10px] max-md:text-[12px] font-bold tracking-wider text-accent-fg leading-none">
                ADMIN
              </span>
            )}
          </h2>
          <p className="text-xs text-ink-soft mt-0.5 leading-normal truncate py-[0.08em]">
            Đang đăng nhập:{' '}
            <strong className="text-accent-fg">
              {profile?.name || session.displayName}
            </strong>{' '}
            <span className="text-ink-soft">({displayEmail})</span>
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cài đặt tài khoản"
            className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 p-1.5 rounded-lg text-ink-soft hover:text-ink hover:bg-paper-sunk transition-colors focus-ring shrink-0 inline-flex items-center justify-center"
          >
            <X className="w-5 h-5" strokeWidth={1.5} />
          </button>
        )}
      </div>

      {/* Sub-navigation: 3 tab cho User thường, 5 tab cho Admin (cuộn ngang nếu khung hẹp) */}
      <div
        className={`grid ${
          isAdmin ? 'grid-cols-5' : 'grid-cols-3'
        } max-sm:flex max-sm:overflow-x-auto no-scrollbar gap-1 p-2 bg-paper-rail border-b border-line text-xs`}
      >
        {renderTabButtons()}
      </div>

      {/* Body */}
      <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-4 bg-paper">
        {renderActiveSection()}
      </div>

      {/* Footer */}
      <div className="px-4 sm:px-6 py-3.5 bg-paper-rail border-t border-line flex items-center justify-between gap-3 flex-wrap">
        <span className="text-[11px] max-md:text-[12px] text-ink-mute">
          Không gian cá nhân • Lưu Nhật Các &amp; Đại Sư Tử Vi AI
        </span>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            disabled={busy}
            onClick={onStartRegisterNewAccount}
            className="min-h-[44px] md:min-h-0 px-3.5 py-1.5 rounded-xl bg-accent/15 hover:bg-accent/25 text-accent-fg border border-accent/40 text-xs font-semibold flex items-center gap-1.5 transition-all focus-ring disabled:opacity-50"
          >
            <UserPlus className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            <span>Đăng Ký Tài Khoản Mới</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onLogout}
            className="min-h-[44px] md:min-h-0 px-3.5 py-1.5 rounded-xl bg-red-600/15 hover:bg-red-600/25 text-red-700 border border-red-600/40 text-xs font-semibold flex items-center gap-1.5 transition-all focus-ring disabled:opacity-50"
          >
            <LogOut className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            <span>Đăng Xuất / Đổi Tài Khoản</span>
          </button>
        </div>
      </div>
    </>
  );
};

export default AccountSettingsContent;

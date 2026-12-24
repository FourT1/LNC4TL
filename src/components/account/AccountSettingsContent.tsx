// ============================================================================
// account/AccountSettingsContent.tsx — Trang "Hồ Sơ": thanh mục cuộn ngang, thân thẻ kính mờ,
// 2 nút tài khoản cuối trang.
// ============================================================================
import React, { useState, useEffect } from 'react';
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
  session: AuthSession;
  profile: PersonProfile | null;
  onProfileUpdated: (profile: PersonProfile, session: AuthSession) => void;
  onLogout: () => void;
  onStartRegisterNewAccount: () => void;
}

type ModalSection = 'profile' | 'ai_gateway' | 'password' | 'appearance' | 'supabase';

export const AccountSettingsContent: React.FC<AccountSettingsContentProps> = ({
  session,
  profile,
  onProfileUpdated,
  onLogout,
  onStartRegisterNewAccount,
}) => {
  const isAdmin = session.role === 'admin';
  const [section, setSection] = useState<ModalSection>('profile');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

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
    'min-h-[44px] flex-1 shrink-0 px-2.5 rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors focus-ring';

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
        <span className="truncate leading-normal py-[0.08em]">Hồ sơ</span>
      </button>

      {isAdmin && (
        <button
          type="button"
          onClick={() => selectTab('ai_gateway')}
          className={`${tabButtonBase} ${
            effectiveSection === 'ai_gateway'
              ? 'bg-accent/15 text-accent-fg border border-accent/50'
              : 'text-ink-soft hover:text-ink border border-transparent'
          }`}
        >
          <Sparkles className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <span className="truncate leading-normal py-[0.08em]">AI</span>
        </button>
      )}

      <button
        type="button"
        onClick={() => selectTab('password')}
        className={`${tabButtonBase} ${
          effectiveSection === 'password'
            ? 'bg-accent/15 text-accent-fg border border-accent/50'
            : 'text-ink-soft hover:text-ink border border-transparent'
        }`}
      >
        <KeyRound className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
        <span className="truncate leading-normal py-[0.08em]">Mật khẩu</span>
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
              ? 'bg-accent/15 text-accent-fg border border-accent/50'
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

  return (
    <div className="w-full max-w-3xl mx-auto px-3 pt-6 pb-3 space-y-3 min-w-0 animate-fade-in">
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
};

export default AccountSettingsContent;

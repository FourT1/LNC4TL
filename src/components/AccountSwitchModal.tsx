import React, { useState, useEffect } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  KeyRound,
  LogOut,
  Sparkles,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import type { AuthSession, PersonProfile } from '../core/types';
import ModalShell from './shared/ModalShell';
import SupabaseConfigPanel from './shared/SupabaseConfigPanel';
import PersonalProfileSection from './account/PersonalProfileSection';
import AiGatewaySettingsSection from './account/AiGatewaySettingsSection';
import AccountPasswordSection from './account/AccountPasswordSection';

export interface AccountSwitchModalProps {
  isOpen: boolean;
  onClose: () => void;
  session: AuthSession;
  profile: PersonProfile | null;
  onProfileUpdated: (profile: PersonProfile, session: AuthSession) => void;
  onLogout: () => void;
  onStartRegisterNewAccount: () => void;
}

type ModalSection = 'profile' | 'ai_gateway' | 'password' | 'supabase';

const AccountSwitchModal: React.FC<AccountSwitchModalProps> = ({
  isOpen,
  onClose,
  session,
  profile,
  onProfileUpdated,
  onLogout,
  onStartRegisterNewAccount,
}) => {
  const [section, setSection] = useState<ModalSection>('profile');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setMsg(null);
  }, [isOpen]);

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      busy={busy}
      maxWidthClass="max-w-3xl"
      panelClassName="bg-[#191f2e] border border-amber-500/35 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
    >
      {/* Header */}
      <div className="px-6 py-4 bg-[#131722] border-b border-slate-800 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2 leading-normal">
            <UserCheck className="w-5 h-5 text-amber-400" strokeWidth={1.5} aria-hidden="true" />
            <span>Hồ Sơ Cá Nhân &amp; Cài Đặt AI Gateway</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5 leading-normal">
            Đang đăng nhập:{' '}
            <strong className="text-amber-300">
              {profile?.name || session.displayName} (@{session.username})
            </strong>
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng cài đặt tài khoản"
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors focus-ring"
        >
          <X className="w-5 h-5" strokeWidth={1.5} />
        </button>
      </div>

      {/* Sub-navigation: 4 mục trong Cài Đặt Tài Khoản Cá Nhân */}
      <div className="grid grid-cols-4 gap-1 p-2 bg-[#0e1118] border-b border-slate-800 text-xs">
        <button
          type="button"
          onClick={() => {
            setSection('profile');
            setMsg(null);
          }}
          className={`py-2 px-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-colors focus-ring ${
            section === 'profile'
              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
              : 'text-slate-400 hover:text-slate-200 border border-transparent'
          }`}
        >
          <UserCheck className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <span className="truncate">Hồ sơ cá nhân</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setSection('ai_gateway');
            setMsg(null);
          }}
          className={`py-2 px-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-colors focus-ring ${
            section === 'ai_gateway'
              ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
              : 'text-slate-400 hover:text-slate-200 border border-transparent'
          }`}
        >
          <Sparkles className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <span className="truncate">AI Gateway</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setSection('password');
            setMsg(null);
          }}
          className={`py-2 px-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-colors focus-ring ${
            section === 'password'
              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
              : 'text-slate-400 hover:text-slate-200 border border-transparent'
          }`}
        >
          <KeyRound className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <span className="truncate">Đổi mật khẩu</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setSection('supabase');
            setMsg(null);
          }}
          className={`py-2 px-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-colors focus-ring ${
            section === 'supabase'
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
              : 'text-slate-400 hover:text-slate-200 border border-transparent'
          }`}
        >
          <Database className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <span className="truncate">Supabase</span>
        </button>
      </div>

      {/* Body */}
      <div className="p-6 overflow-y-auto flex-1 space-y-4 bg-[#090b10]">
        {msg && (
          <div
            className={`px-3.5 py-2.5 rounded-xl text-xs border flex items-center gap-2 ${
              msg.ok
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-red-500/15 border-red-500/40 text-red-300'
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

        {section === 'profile' && (
          <PersonalProfileSection
            session={session}
            profile={profile}
            busy={busy}
            onBusyChange={setBusy}
            onFeedback={setMsg}
            onProfileUpdated={onProfileUpdated}
          />
        )}

        {section === 'ai_gateway' && (
          <AiGatewaySettingsSection
            busy={busy}
            onBusyChange={setBusy}
            onFeedback={setMsg}
          />
        )}

        {section === 'password' && (
          <AccountPasswordSection
            accountId={session.accountId}
            username={session.username}
            busy={busy}
            onBusyChange={setBusy}
            onFeedback={setMsg}
          />
        )}

        {section === 'supabase' && (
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
      </div>

      {/* Footer */}
      <div className="px-6 py-3.5 bg-[#0e1118] border-t border-slate-800 flex items-center justify-between gap-3 flex-wrap">
        <span className="text-[11px] text-slate-500">
          Không gian cá nhân • Lưu Nhật Các &amp; Đại Sư Tử Vi AI
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onStartRegisterNewAccount}
            className="px-3.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/40 text-xs font-semibold flex items-center gap-1.5 transition-all focus-ring"
          >
            <UserPlus className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            <span>Đăng Ký Tài Khoản Mới</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="px-3.5 py-1.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 text-red-300 border border-red-500/40 text-xs font-semibold flex items-center gap-1.5 transition-all focus-ring"
          >
            <LogOut className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            <span>Đăng Xuất / Đổi Tài Khoản</span>
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

export default AccountSwitchModal;

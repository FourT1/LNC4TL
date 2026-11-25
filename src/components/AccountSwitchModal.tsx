import React, { useState, useEffect } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Database,
  KeyRound,
  LogOut,
  Sparkles,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  AccountSpaceMode,
  AuthSession,
  FamilyMember,
} from '../core/types';
import { MAX_FAMILY_MEMBERS } from '../core/auth';
import { getFamilyMembersByFamilyId } from '../data/db';
import ModalShell from './shared/ModalShell';
import SupabaseConfigPanel from './shared/SupabaseConfigPanel';
import FamilyMembersSection from './account/FamilyMembersSection';
import AiGatewaySettingsSection from './account/AiGatewaySettingsSection';
import AccountPasswordSection from './account/AccountPasswordSection';

interface AccountSwitchModalProps {
  isOpen: boolean;
  onClose: () => void;
  session: AuthSession;
  accountMode: AccountSpaceMode;
  onLogout: () => void;
  onStartRegisterNewAccount: () => void;
  onMembersChanged: (members: FamilyMember[]) => void;
}

type ModalSection = 'members' | 'ai_gateway' | 'password' | 'supabase';

const AccountSwitchModal: React.FC<AccountSwitchModalProps> = ({
  isOpen,
  onClose,
  session,
  accountMode,
  onLogout,
  onStartRegisterNewAccount,
  onMembersChanged,
}) => {
  const [section, setSection] = useState<ModalSection>('members');
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setMsg(null);
    void getFamilyMembersByFamilyId(session.familyId).then(setMembers);
  }, [isOpen, session.familyId]);

  const copyInviteCode = async () => {
    try {
      await navigator.clipboard.writeText(session.inviteCode);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      busy={busy}
      maxWidthClass="max-w-3xl"
      panelClassName="bg-slate-900 border border-amber-500/35 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
    >
      {/* Header */}
      <div className="px-6 py-4 bg-gradient-to-r from-amber-950/50 via-slate-900 to-rose-950/50 border-b border-slate-800 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-amber-400" />
            <span>
              {accountMode === 'solo'
                ? 'Hồ Sơ Cá Nhân & Cài Đặt AI Gateway'
                : `${session.familyName} — Cài Đặt Tài Khoản, Gia Đình & AI Gateway`}
            </span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Đang đăng nhập:{' '}
            <strong className="text-amber-300">
              {session.displayName} ({session.username})
            </strong>
            {accountMode === 'family' && (
              <>
                {' '}
                • Mã Gia Đình:{' '}
                <button
                  type="button"
                  onClick={() => void copyInviteCode()}
                  className="inline-flex items-center gap-1 font-mono font-bold text-rose-300 hover:text-rose-200 underline"
                  title="Bấm để sao chép Mã Gia Đình"
                >
                  <span>{session.inviteCode}</span>
                  {copiedInvite ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                </button>
              </>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Sub-navigation: 4 mục trong Cài Đặt Tài Khoản */}
      <div className="grid grid-cols-4 gap-1 p-2 bg-slate-950/60 border-b border-slate-800 text-xs">
        <button
          type="button"
          onClick={() => {
            setSection('members');
            setMsg(null);
          }}
          className={`py-2 px-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 ${
            section === 'members'
              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>
            {accountMode === 'solo'
              ? 'Hồ Sơ Cá Nhân'
              : `Thành Viên (${members.length}/${MAX_FAMILY_MEMBERS})`}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setSection('ai_gateway');
            setMsg(null);
          }}
          className={`py-2 px-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 ${
            section === 'ai_gateway'
              ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Tài Khoản &amp; Gateway AI</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setSection('password');
            setMsg(null);
          }}
          className={`py-2 px-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 ${
            section === 'password'
              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>Đổi Mật Khẩu</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setSection('supabase');
            setMsg(null);
          }}
          className={`py-2 px-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 ${
            section === 'supabase'
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Database className="w-3.5 h-3.5" />
          <span>Supabase Cloud</span>
        </button>
      </div>

      {/* Body */}
      <div className="p-6 overflow-y-auto flex-1 space-y-4">
        {msg && (
          <div
            className={`px-3.5 py-2.5 rounded-xl text-xs border flex items-center gap-2 ${
              msg.ok
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-red-500/15 border-red-500/40 text-red-300'
            }`}
          >
            {msg.ok ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{msg.text}</span>
          </div>
        )}

        {section === 'members' && (
          <FamilyMembersSection
            session={session}
            accountMode={accountMode}
            members={members}
            busy={busy}
            onBusyChange={setBusy}
            onMembersUpdated={(updated) => {
              setMembers(updated);
              onMembersChanged(updated);
            }}
            onFeedback={setMsg}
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
                  ? 'Đã lưu cấu hình Supabase Auth & Postgres.'
                  : 'Đã tắt đồng bộ Supabase.',
              })
            }
          />
        )}
      </div>

      {/* Footer */}
      <div className="px-6 py-3.5 bg-slate-950/90 border-t border-slate-800 flex items-center justify-between gap-3 flex-wrap">
        <span className="text-[11px] text-slate-500">
          Cài đặt Tài khoản, Gia đình &amp; Chuyên Gia Tử Vi AI
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onStartRegisterNewAccount}
            className="px-3.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/40 text-xs font-semibold flex items-center gap-1.5 transition-all"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Đăng Ký Tài Khoản Mới</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="px-3.5 py-1.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 text-red-300 border border-red-500/40 text-xs font-semibold flex items-center gap-1.5 transition-all"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Đăng Xuất / Đổi Tài Khoản</span>
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

export default AccountSwitchModal;

import React, { useState, useEffect } from 'react';
import { Database, KeyRound, User, Users } from 'lucide-react';
import type { AuthSession, RememberedAccount } from '../core/types';
import { validateSolarBirthDate, validateUsername } from '../core/auth';
import {
  getRememberedAccounts,
  joinFamilyWithInviteCode,
  loginWithCredentials,
  registerNewFamilyAndAccount,
  removeRememberedAccount,
} from '../data/db';
import SupabaseConfigPanel from './shared/SupabaseConfigPanel';
import LoginFormPanel from './auth/LoginFormPanel';
import RegisterAccountPanel, { type FamilyRegisterMode } from './auth/RegisterAccountPanel';
import RelationshipPromptModal from './auth/RelationshipPromptModal';

interface LoginScreenProps {
  onAuthenticated: (session: AuthSession) => void;
  initialRegisterPrompt?: boolean;
}

type AuthTab = 'login' | 'register_solo' | 'register_family' | 'supabase';

const LoginScreen: React.FC<LoginScreenProps> = ({
  onAuthenticated,
  initialRegisterPrompt = false,
}) => {
  const [activeTab, setActiveTab] = useState<AuthTab>('login');
  const [rememberedList, setRememberedList] = useState<RememberedAccount[]>([]);
  const [registerPromptOpen, setRegisterPromptOpen] = useState<boolean>(
    Boolean(initialRegisterPrompt)
  );

  // Đăng nhập
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

  // Đăng ký
  const [familySubMode, setFamilySubMode] = useState<FamilyRegisterMode>('create');
  const [familyName, setFamilyName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regMemberName, setRegMemberName] = useState('');
  const [regAvatar, setRegAvatar] = useState('🐉');
  const [regBirthDate, setRegBirthDate] = useState('');
  const [regBirthHour, setRegBirthHour] = useState(6);
  const [regGender, setRegGender] = useState<'男' | '女'>('男');

  // Vợ / Chồng / Người yêu
  const [includePartner, setIncludePartner] = useState(true);
  const [partnerName, setPartnerName] = useState('');
  const [partnerGender, setPartnerGender] = useState<'男' | '女'>('女');
  const [partnerBirthDate, setPartnerBirthDate] = useState('');
  const [partnerBirthTimeIndex, setPartnerBirthTimeIndex] = useState(6);
  const [partnerAvatar, setPartnerAvatar] = useState('🦋');

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    const saved = getRememberedAccounts();
    setRememberedList(saved);
    if (saved.length > 0) {
      setLoginUsername(saved[0].username);
      setRememberMe(true);
    }
  }, []);

  useEffect(() => {
    if (initialRegisterPrompt) {
      setRegisterPromptOpen(true);
    }
  }, [initialRegisterPrompt]);

  const switchAuthTab = (tab: AuthTab) => {
    setActiveTab(tab);
    setErrorMsg(null);
    setInfoMsg(null);
  };

  const handleSelectRemembered = (acc: RememberedAccount) => {
    setErrorMsg(null);
    setLoginUsername(acc.username);
    setLoginPassword('');
    setRememberMe(true);
  };

  const handleRemoveRemembered = (uname: string, e: React.MouseEvent) => {
    e.stopPropagation();
    removeRememberedAccount(uname);
    setRememberedList(getRememberedAccounts());
  };

  const validateRegisterCommon = (): string | null => {
    const uErr = validateUsername(regUsername);
    if (uErr) return uErr;
    if (!regPassword || regPassword.length < 6) {
      return 'Mật khẩu phải có ít nhất 6 ký tự.';
    }
    if (regPassword !== regConfirmPassword) {
      return 'Mật khẩu nhập lại chưa khớp.';
    }
    const cleanBirth = regBirthDate.trim();
    if (cleanBirth && !validateSolarBirthDate(cleanBirth)) {
      return 'Ngày sinh Dương lịch chưa đúng định dạng dd/mm/yyyy (VD: 05/01/2000).';
    }
    return null;
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    try {
      const session = await loginWithCredentials(loginUsername, loginPassword, rememberMe);
      onAuthenticated(session);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSoloRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    const errText = validateRegisterCommon();
    if (errText) {
      setErrorMsg(errText);
      return;
    }

    setBusy(true);
    try {
      const session = await registerNewFamilyAndAccount({
        familyName: '',
        username: regUsername,
        password: regPassword,
        memberName: regMemberName.trim() || regUsername.trim(),
        gender: regGender,
        solarBirthDate: regBirthDate.trim(),
        birthTimeIndex: regBirthHour,
        avatar: regAvatar,
        rememberMe,
      });
      onAuthenticated(session);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleFamilyRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    const errText = validateRegisterCommon();
    if (errText) {
      setErrorMsg(errText);
      return;
    }

    if (familySubMode === 'create' && includePartner) {
      if (!partnerName.trim()) {
        setErrorMsg(
          'Vui lòng nhập tên Vợ / Chồng / Người yêu (hoặc bỏ tích để mời bằng Mã Gia Đình sau).'
        );
        return;
      }
      if (partnerBirthDate.trim() && !validateSolarBirthDate(partnerBirthDate.trim())) {
        setErrorMsg('Ngày sinh của Vợ / Chồng / Người yêu chưa đúng định dạng dd/mm/yyyy.');
        return;
      }
    }

    setBusy(true);
    try {
      if (familySubMode === 'create') {
        const session = await registerNewFamilyAndAccount({
          familyName: familyName.trim(),
          username: regUsername,
          password: regPassword,
          memberName: regMemberName.trim() || regUsername.trim(),
          gender: regGender,
          solarBirthDate: regBirthDate.trim(),
          birthTimeIndex: regBirthHour,
          avatar: regAvatar,
          partnerName: includePartner ? partnerName.trim() : undefined,
          partnerGender: includePartner ? partnerGender : undefined,
          partnerBirthDate: includePartner ? partnerBirthDate.trim() : undefined,
          partnerBirthTimeIndex: includePartner ? partnerBirthTimeIndex : undefined,
          partnerAvatar: includePartner ? partnerAvatar : undefined,
          rememberMe,
        });
        onAuthenticated(session);
      } else {
        const session = await joinFamilyWithInviteCode({
          inviteCode,
          username: regUsername,
          password: regPassword,
          memberName: regMemberName.trim() || regUsername.trim(),
          gender: regGender,
          solarBirthDate: regBirthDate.trim(),
          birthTimeIndex: regBirthHour,
          avatar: regAvatar,
          rememberMe,
        });
        onAuthenticated(session);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="h-screen w-full bg-slate-950 text-slate-200 flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-xl bg-slate-900/90 border border-amber-500/30 rounded-2xl shadow-2xl overflow-hidden backdrop-blur-md my-auto">
        {/* Header thương hiệu */}
        <div className="px-6 pt-7 pb-5 text-center bg-gradient-to-b from-amber-500/10 via-slate-900/60 to-transparent border-b border-slate-800">
          <p className="text-xs text-amber-400/70 tracking-[0.35em] mb-1">✦ ✦ ✦</p>
          <h1 className="text-2xl font-bold text-amber-400 tracking-wide">Lưu Nhật Các</h1>
          <p className="text-xs text-slate-400 mt-1">
            Tử Vi Đẩu Số • Lịch Vạn Niên • Quản Lý Tài Chính Cá Nhân &amp; Gia Đình
          </p>
        </div>

        {/* Thanh chuyển chế độ */}
        <div className="grid grid-cols-4 gap-1 p-2 bg-slate-950/70 border-b border-slate-800 text-xs">
          <button
            type="button"
            onClick={() => switchAuthTab('login')}
            className={`py-2 px-1.5 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'login'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Đăng Nhập</span>
          </button>

          <button
            type="button"
            onClick={() => switchAuthTab('register_solo')}
            className={`py-2 px-1.5 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'register_solo'
                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <User className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Đăng ký mình ên</span>
          </button>

          <button
            type="button"
            onClick={() => switchAuthTab('register_family')}
            className={`py-2 px-1.5 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'register_family'
                ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Đăng Ký Gia Đình</span>
          </button>

          <button
            type="button"
            onClick={() => switchAuthTab('supabase')}
            className={`py-2 px-1.5 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'supabase'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Database className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Supabase</span>
          </button>
        </div>

        {/* Nội dung chính */}
        <div className="p-6 max-h-[75vh] overflow-y-auto space-y-4">
          {errorMsg && (
            <div className="px-3.5 py-2.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-300 text-xs">
              ⚠ {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div className="px-3.5 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs">
              ✓ {infoMsg}
            </div>
          )}

          {activeTab === 'login' && (
            <LoginFormPanel
              rememberedList={rememberedList}
              loginUsername={loginUsername}
              onLoginUsernameChange={setLoginUsername}
              loginPassword={loginPassword}
              onLoginPasswordChange={setLoginPassword}
              rememberMe={rememberMe}
              onRememberMeChange={setRememberMe}
              busy={busy}
              onSelectRemembered={handleSelectRemembered}
              onRemoveRemembered={handleRemoveRemembered}
              onSubmit={handleLoginSubmit}
              onOpenRegisterPrompt={() => {
                setErrorMsg(null);
                setInfoMsg(null);
                setRegisterPromptOpen(true);
              }}
            />
          )}

          {(activeTab === 'register_solo' || activeTab === 'register_family') && (
            <RegisterAccountPanel
              mode={activeTab === 'register_solo' ? 'solo' : 'family'}
              familySubMode={familySubMode}
              onFamilySubModeChange={setFamilySubMode}
              familyName={familyName}
              onFamilyNameChange={setFamilyName}
              inviteCode={inviteCode}
              onInviteCodeChange={setInviteCode}
              regUsername={regUsername}
              onRegUsernameChange={setRegUsername}
              regPassword={regPassword}
              onRegPasswordChange={setRegPassword}
              regConfirmPassword={regConfirmPassword}
              onRegConfirmPasswordChange={setRegConfirmPassword}
              regMemberName={regMemberName}
              onRegMemberNameChange={setRegMemberName}
              regAvatar={regAvatar}
              onRegAvatarChange={setRegAvatar}
              regBirthDate={regBirthDate}
              onRegBirthDateChange={setRegBirthDate}
              regBirthHour={regBirthHour}
              onRegBirthHourChange={setRegBirthHour}
              regGender={regGender}
              onRegGenderChange={setRegGender}
              includePartner={includePartner}
              onIncludePartnerChange={setIncludePartner}
              partnerName={partnerName}
              onPartnerNameChange={setPartnerName}
              partnerGender={partnerGender}
              onPartnerGenderChange={setPartnerGender}
              partnerBirthDate={partnerBirthDate}
              onPartnerBirthDateChange={setPartnerBirthDate}
              partnerBirthTimeIndex={partnerBirthTimeIndex}
              onPartnerBirthTimeIndexChange={setPartnerBirthTimeIndex}
              partnerAvatar={partnerAvatar}
              onPartnerAvatarChange={setPartnerAvatar}
              rememberMe={rememberMe}
              onRememberMeChange={setRememberMe}
              busy={busy}
              onSubmit={
                activeTab === 'register_solo'
                  ? handleSoloRegisterSubmit
                  : handleFamilyRegisterSubmit
              }
              onClearError={() => setErrorMsg(null)}
            />
          )}

          {activeTab === 'supabase' && (
            <SupabaseConfigPanel
              showGuideBanner
              onSaved={(enabled) => {
                setErrorMsg(null);
                setInfoMsg(
                  enabled
                    ? 'Đã lưu cấu hình Supabase Auth & Postgres (Phương án A).'
                    : 'Đã tắt đồng bộ Supabase (đang dùng SQLite cục bộ).'
                );
              }}
            />
          )}
        </div>
      </div>

      <RelationshipPromptModal
        isOpen={registerPromptOpen}
        onClose={() => setRegisterPromptOpen(false)}
        onSelectSolo={() => {
          setRegisterPromptOpen(false);
          switchAuthTab('register_solo');
        }}
        onSelectFamily={() => {
          setRegisterPromptOpen(false);
          switchAuthTab('register_family');
        }}
      />
    </div>
  );
};

export default LoginScreen;

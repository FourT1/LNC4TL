import React, { useState, useEffect } from 'react';
import {
  Lock,
  User,
  Eye,
  EyeOff,
  Sparkles,
  Users,
  UserPlus,
  KeyRound,
  Check,
  Database,
  Copy,
  Trash2,
  Heart,
  X,
} from 'lucide-react';
import type { AuthSession, RememberedAccount } from '../core/types';
import {
  BIRTH_HOUR_OPTIONS,
  SUGGESTED_AVATARS,
  MAX_FAMILY_MEMBERS,
  validateUsername,
  validateSolarBirthDate,
  getSupabaseConfig,
  saveSupabaseConfig,
  SUPABASE_SCHEMA_SQL,
} from '../core/auth';
import {
  loginWithCredentials,
  registerNewFamilyAndAccount,
  joinFamilyWithInviteCode,
  getRememberedAccounts,
  removeRememberedAccount,
} from '../data/db';

interface LoginScreenProps {
  onAuthenticated: (session: AuthSession) => void;
  /** Mở sẵn popup hỏi "Bạn đã có vợ/người yêu chưa?" (VD khi chuyển từ trong app sang đăng ký mới) */
  initialRegisterPrompt?: boolean;
}

type AuthTab = 'login' | 'register_solo' | 'register_family' | 'supabase';
type FamilyRegisterMode = 'create' | 'join';

const LoginScreen: React.FC<LoginScreenProps> = ({
  onAuthenticated,
  initialRegisterPrompt = false,
}) => {
  const [activeTab, setActiveTab] = useState<AuthTab>('login');
  const [rememberedList, setRememberedList] = useState<RememberedAccount[]>([]);
  const [registerPromptOpen, setRegisterPromptOpen] = useState<boolean>(
    Boolean(initialRegisterPrompt)
  );

  // State riêng cho Tab Đăng nhập
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // State riêng cho Đăng ký (Mình ên & Gia đình)
  const [familySubMode, setFamilySubMode] = useState<FamilyRegisterMode>('create');
  const [familyName, setFamilyName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);

  // Hồ sơ bản thân (chỉ Avatar mặc định chọn sẵn; tên hiển thị & thông tin lá số không bắt buộc)
  const [regMemberName, setRegMemberName] = useState('');
  const [regAvatar, setRegAvatar] = useState('🐉');
  const [regBirthDate, setRegBirthDate] = useState('');
  const [regBirthHour, setRegBirthHour] = useState(6);
  const [regGender, setRegGender] = useState<'男' | '女'>('男');

  // Thông tin Vợ / Chồng / Người yêu (chỉ dùng trong Đăng Ký Gia Đình -> Tạo mới)
  const [includePartner, setIncludePartner] = useState(true);
  const [partnerName, setPartnerName] = useState('');
  const [partnerGender, setPartnerGender] = useState<'男' | '女'>('女');
  const [partnerBirthDate, setPartnerBirthDate] = useState('');
  const [partnerBirthTimeIndex, setPartnerBirthTimeIndex] = useState(6);
  const [partnerAvatar, setPartnerAvatar] = useState('🦋');

  // Cấu hình Supabase (Phương án A)
  const [sbUrl, setSbUrl] = useState('');
  const [sbKey, setSbKey] = useState('');
  const [sbEnabled, setSbEnabled] = useState(true);
  const [copiedSql, setCopiedSql] = useState(false);

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    const saved = getRememberedAccounts();
    setRememberedList(saved);
    if (saved.length > 0) {
      // Chỉ tự điền tên đăng nhập ở tab Đăng nhập, tuyệt đối không lưu hay tự điền mật khẩu
      setLoginUsername(saved[0].username);
      setRememberMe(true);
    }

    const sb = getSupabaseConfig();
    setSbUrl(sb.url);
    setSbKey(sb.anonKey);
    setSbEnabled(sb.enabled);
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
        setErrorMsg(
          'Ngày sinh của Vợ / Chồng / Người yêu chưa đúng định dạng dd/mm/yyyy.'
        );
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

  const handleSaveSupabase = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const saved = saveSupabaseConfig({
      url: sbUrl,
      anonKey: sbKey,
      enabled: sbEnabled,
    });
    setInfoMsg(
      saved.enabled
        ? 'Đã lưu cấu hình Supabase Auth & Postgres (Phương án A).'
        : 'Đã tắt đồng bộ Supabase (đang dùng SQLite cục bộ).'
    );
  };

  const copySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_SCHEMA_SQL);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2500);
    } catch {
      // ignore
    }
  };

  /** Khối trường thông tin tài khoản + hồ sơ lá số (tuỳ chọn) dùng chung cho cả 2 tab Đăng ký */
  const renderRegistrationAccountFields = () => (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-slate-300 mb-1">
            Tên đăng nhập *
          </label>
          <input
            type="text"
            value={regUsername}
            onChange={(e) => setRegUsername(e.target.value)}
            placeholder="Ít nhất 3 ký tự (VD: minh_lnc)"
            className="input-field text-sm"
            required
          />
        </div>

        <div>
          <label className="block text-xs text-slate-300 mb-1">
            Tên hiển thị &amp; Biểu tượng *
          </label>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={regMemberName}
              onChange={(e) => setRegMemberName(e.target.value)}
              placeholder="Trống sẽ lấy theo tên đăng nhập"
              className="input-field text-xs flex-1"
            />
            <select
              value={regAvatar}
              onChange={(e) => setRegAvatar(e.target.value)}
              className="input-field text-sm w-16 text-center px-1"
              title="Chọn biểu tượng đại diện"
              required
            >
              {SUGGESTED_AVATARS.map((av) => (
                <option key={av} value={av}>
                  {av}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-slate-300 mb-1">Mật khẩu *</label>
          <div className="relative">
            <input
              type={showRegPassword ? 'text' : 'password'}
              value={regPassword}
              onChange={(e) => setRegPassword(e.target.value)}
              placeholder="Ít nhất 6 ký tự"
              className="input-field pr-9 text-sm"
              required
            />
            <button
              type="button"
              onClick={() => setShowRegPassword((prev) => !prev)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-amber-300"
              title={showRegPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              tabIndex={-1}
            >
              {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs text-slate-300 mb-1">
            Nhập lại mật khẩu *
          </label>
          <input
            type={showRegPassword ? 'text' : 'password'}
            value={regConfirmPassword}
            onChange={(e) => setRegConfirmPassword(e.target.value)}
            placeholder="Nhập lại mật khẩu"
            className="input-field text-sm"
            required
          />
        </div>
      </div>

      {/* Hồ sơ lá số không bắt buộc: có thể để trống và bổ sung khi mở Tinh Bàn / Trạch Nhật / Duyên Phận */}
      <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-1">
          <p className="text-xs font-semibold text-amber-300">
            Hồ sơ lá số (Tuỳ chọn — có thể nhập sau)
          </p>
          <span className="text-[11px] text-slate-400">
            Sẽ hỏi bổ sung khi bạn dùng Tử Vi / Trạch Nhật / Duyên Phận
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              Ngày sinh Dương lịch
            </label>
            <input
              type="text"
              value={regBirthDate}
              onChange={(e) => setRegBirthDate(e.target.value)}
              placeholder="dd/mm/yyyy (nhập sau được)"
              className="input-field text-xs num-tabular"
            />
          </div>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              Giờ sinh Âm lịch
            </label>
            <select
              value={regBirthHour}
              onChange={(e) => setRegBirthHour(Number(e.target.value))}
              className="input-field text-xs"
            >
              {BIRTH_HOUR_OPTIONS.map((h) => (
                <option key={h.index} value={h.index}>
                  {h.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Giới tính</label>
            <select
              value={regGender}
              onChange={(e) => setRegGender(e.target.value as '男' | '女')}
              className="input-field text-xs"
            >
              <option value="男">Nam (男)</option>
              <option value="女">Nữ (女)</option>
            </select>
          </div>
        </div>
      </div>
    </>
  );

  return (
    <div className="h-screen w-full bg-slate-950 text-slate-200 flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-xl bg-slate-900/90 border border-amber-500/30 rounded-2xl shadow-2xl overflow-hidden backdrop-blur-md my-auto">
        {/* Header thương hiệu Lưu Nhật Các */}
        <div className="px-6 pt-7 pb-5 text-center bg-gradient-to-b from-amber-500/10 via-slate-900/60 to-transparent border-b border-slate-800">
          <p className="text-xs text-amber-400/70 tracking-[0.35em] mb-1">✦ ✦ ✦</p>
          <h1 className="text-2xl font-bold text-amber-400 tracking-wide">
            Lưu Nhật Các
          </h1>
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

          {/* TAB 1: ĐĂNG NHẬP */}
          {activeTab === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              {rememberedList.length > 0 && (
                <div>
                  <p className="text-[11px] text-slate-400 uppercase tracking-wider mb-2">
                    Tài khoản đã lưu trên thiết bị này
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {rememberedList.map((item) => {
                      const isSelected =
                        loginUsername.trim().toLowerCase() === item.username.toLowerCase();
                      return (
                        <div
                          key={item.username}
                          onClick={() => handleSelectRemembered(item)}
                          className={`cursor-pointer p-2.5 rounded-xl border flex items-center justify-between gap-2 transition-all ${
                            isSelected
                              ? 'bg-amber-500/15 border-amber-400/50 text-amber-200'
                              : 'bg-slate-950/60 border-slate-800 hover:border-slate-700 text-slate-300'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="text-xl shrink-0">{item.avatar || '🐉'}</span>
                            <div className="min-w-0">
                              <p className="text-xs font-bold truncate">
                                {item.displayName} ({item.username})
                              </p>
                              <p className="text-[10px] text-slate-400 truncate">
                                {item.familyName}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => handleRemoveRemembered(item.username, e)}
                            title="Quên tài khoản này"
                            className="p-1 rounded-md text-slate-500 hover:text-red-400 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Tên đăng nhập
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={loginUsername}
                    onChange={(e) => setLoginUsername(e.target.value)}
                    placeholder="Nhập tên tài khoản (VD: Four hoặc Nyra)"
                    className="input-field pl-10 text-sm"
                    autoFocus
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Mật khẩu
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showLoginPassword ? 'text' : 'password'}
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Nhập mật khẩu"
                    className="input-field pl-10 pr-10 text-sm"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-amber-300"
                    title={showLoginPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    {showLoginPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-600 bg-slate-800 text-amber-500 focus:ring-amber-500/40"
                  />
                  <span className="text-xs font-medium text-amber-300">
                    Nhớ tui (Lưu tài khoản &amp; tự động đăng nhập lần sau)
                  </span>
                </label>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-slate-950 font-bold text-sm shadow-lg shadow-amber-500/15 transition-all disabled:opacity-50"
              >
                {busy ? 'Đang xác thực...' : 'Vào Lưu Nhật Các'}
              </button>

              <div className="pt-2 border-t border-slate-800/80 text-center text-xs text-slate-400">
                Chưa có tài khoản?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setInfoMsg(null);
                    setRegisterPromptOpen(true);
                  }}
                  className="text-amber-300 hover:text-amber-200 font-semibold underline"
                >
                  Đăng ký ngay
                </button>
              </div>
            </form>
          )}

          {/* TAB 2: ĐĂNG KÝ MÌNH ÊN (CÁ NHÂN 1 NGƯỜI) */}
          {activeTab === 'register_solo' && (
            <form onSubmit={handleSoloRegisterSubmit} className="space-y-3.5">
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
                Tạo tài khoản cá nhân dùng riêng cho bản thân (không gian riêng tư, có thể lập gia đình hoặc so sánh Duyên Phận bất kỳ lúc nào).
              </div>

              {renderRegistrationAccountFields()}

              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-600 bg-slate-800 text-amber-500"
                />
                <span className="text-xs text-amber-300">Nhớ tui trên thiết bị này</span>
              </label>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 hover:from-rose-400 hover:to-amber-400 text-slate-950 font-bold text-sm shadow-lg transition-all disabled:opacity-50"
              >
                {busy ? 'Đang tạo tài khoản...' : 'Đăng Ký Mình Ên & Vào App'}
              </button>
            </form>
          )}

          {/* TAB 3: ĐĂNG KÝ GIA ĐÌNH (TẠO GIA ĐÌNH MỚI HOẶC NHẬP MÃ GIA ĐÌNH) */}
          {activeTab === 'register_family' && (
            <form onSubmit={handleFamilyRegisterSubmit} className="space-y-3.5">
              {/* Chọn tạo gia đình mới hay tham gia bằng mã mời */}
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-950 border border-slate-800 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setFamilySubMode('create');
                    setErrorMsg(null);
                  }}
                  className={`py-2 px-3 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-all ${
                    familySubMode === 'create'
                      ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Tạo Gia Đình Mới</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFamilySubMode('join');
                    setErrorMsg(null);
                  }}
                  className={`py-2 px-3 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-all ${
                    familySubMode === 'join'
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Nhập Mã Gia Đình</span>
                </button>
              </div>

              {familySubMode === 'create' ? (
                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    Tên Cặp đôi / Gia đình (Tuỳ chọn)
                  </label>
                  <input
                    type="text"
                    value={familyName}
                    onChange={(e) => setFamilyName(e.target.value)}
                    placeholder="VD: Gia đình Minh & Lan (trống sẽ tự đặt)"
                    className="input-field text-sm"
                  />
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-500/30 text-xs text-sky-200">
                    Nhập <strong>Mã Gia Đình</strong> để thêm tài khoản của bạn vào gia đình đã có (tối đa {MAX_FAMILY_MEMBERS} thành viên).
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">
                      Mã Gia Đình (Invite Code) *
                    </label>
                    <input
                      type="text"
                      value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                      placeholder="VD: TL2000 hoặc LNC-XXXX"
                      className="input-field text-sm font-mono uppercase"
                      required
                    />
                  </div>
                </div>
              )}

              {renderRegistrationAccountFields()}

              {familySubMode === 'create' && (
                <div className="pt-2 border-t border-slate-800">
                  <label className="inline-flex items-center gap-2 cursor-pointer text-xs text-rose-300 font-medium mb-2">
                    <input
                      type="checkbox"
                      checked={includePartner}
                      onChange={(e) => setIncludePartner(e.target.checked)}
                      className="rounded border-slate-600 bg-slate-800 text-rose-500"
                    />
                    <span>
                      Nhập luôn thông tin Vợ / Chồng / Người yêu (hoặc mời qua Mã Gia Đình sau)
                    </span>
                  </label>

                  {includePartner && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3 rounded-xl bg-slate-950/60 border border-slate-800">
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Tên Vợ / Người yêu *
                        </label>
                        <input
                          type="text"
                          value={partnerName}
                          onChange={(e) => setPartnerName(e.target.value)}
                          placeholder="VD: Lan"
                          className="input-field text-xs py-1.5"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Ngày sinh (nhập sau được)
                        </label>
                        <input
                          type="text"
                          value={partnerBirthDate}
                          onChange={(e) => setPartnerBirthDate(e.target.value)}
                          placeholder="dd/mm/yyyy"
                          className="input-field text-xs py-1.5 num-tabular"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Giờ sinh &amp; Giới tính
                        </label>
                        <div className="flex gap-1">
                          <select
                            value={partnerBirthTimeIndex}
                            onChange={(e) => setPartnerBirthTimeIndex(Number(e.target.value))}
                            className="input-field text-[11px] py-1.5 flex-1"
                          >
                            {BIRTH_HOUR_OPTIONS.map((h) => (
                              <option key={h.index} value={h.index}>
                                {h.label}
                              </option>
                            ))}
                          </select>
                          <select
                            value={partnerGender}
                            onChange={(e) => setPartnerGender(e.target.value as '男' | '女')}
                            className="input-field text-[11px] py-1.5 w-16 px-1"
                          >
                            <option value="女">Nữ</option>
                            <option value="男">Nam</option>
                          </select>
                          <select
                            value={partnerAvatar}
                            onChange={(e) => setPartnerAvatar(e.target.value)}
                            className="input-field text-xs py-1.5 w-12 px-1"
                          >
                            {SUGGESTED_AVATARS.map((av) => (
                              <option key={av} value={av}>
                                {av}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-600 bg-slate-800 text-amber-500"
                />
                <span className="text-xs text-amber-300">Nhớ tui trên thiết bị này</span>
              </label>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm shadow-lg transition-all disabled:opacity-50"
              >
                {busy
                  ? 'Đang khởi tạo...'
                  : familySubMode === 'create'
                  ? 'Tạo Không Gian Gia Đình & Đăng Nhập'
                  : 'Tham Gia Gia Đình & Đăng Nhập'}
              </button>
            </form>
          )}

          {/* TAB 4: CẤU HÌNH SUPABASE AUTH & POSTGRES (PHƯƠNG ÁN A) */}
          {activeTab === 'supabase' && (
            <form onSubmit={handleSaveSupabase} className="space-y-3.5">
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 space-y-1">
                <p className="font-bold flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Phương án A: Đồng bộ Tài khoản &amp; Gia đình qua Supabase PostgreSQL
                </p>
                <p className="text-slate-300">
                  Khi điền Project URL &amp; Anon Key của Supabase, tài khoản và danh sách thành viên
                  gia đình sẽ tự động đồng bộ giữa PC, Android (ColorOS 17) và iPhone (iOS). Khi chưa
                  điền hoặc mất mạng, ứng dụng vẫn chạy hoàn toàn bình thường trên SQLite cục bộ.
                </p>
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  Supabase Project URL
                </label>
                <input
                  type="url"
                  value={sbUrl}
                  onChange={(e) => setSbUrl(e.target.value)}
                  placeholder="https://xxxx.supabase.co"
                  className="input-field text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  Supabase Anon Public Key
                </label>
                <input
                  type="password"
                  value={sbKey}
                  onChange={(e) => setSbKey(e.target.value)}
                  placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                  className="input-field text-xs font-mono"
                />
              </div>

              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-2 cursor-pointer text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={sbEnabled}
                    onChange={(e) => setSbEnabled(e.target.checked)}
                    className="rounded border-slate-600 bg-slate-800 text-emerald-500"
                  />
                  <span>Bật đồng bộ Supabase Cloud</span>
                </label>

                <button
                  type="button"
                  onClick={() => void copySql()}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-amber-300 flex items-center gap-1.5"
                >
                  {copiedSql ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedSql ? 'Đã copy SQL Schema' : 'Copy SQL Tạo Bảng'}</span>
                </button>
              </div>

              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-all"
              >
                Lưu Cấu Hình Supabase
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Popup hỏi phân luồng đăng ký */}
      {registerPromptOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setRegisterPromptOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-slate-900 border border-amber-500/40 shadow-2xl overflow-hidden animate-palette-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-2 bg-gradient-to-r from-rose-950/40 via-slate-900 to-amber-950/35">
              <div className="flex items-center gap-2">
                <Heart className="w-4 h-4 text-rose-400" />
                <h3 className="text-sm font-bold text-white">Đăng Ký Tài Khoản</h3>
              </div>
              <button
                type="button"
                onClick={() => setRegisterPromptOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-center">
              <p className="text-base font-bold text-amber-200">
                Bạn đã có vợ/người yêu chưa?
              </p>
              <p className="text-xs text-slate-400 leading-relaxed">
                Chọn đúng tình trạng để Lưu Nhật Các mở không gian cá nhân hoặc không gian gia đình phù hợp cho bạn.
              </p>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setRegisterPromptOpen(false);
                    switchAuthTab('register_solo');
                  }}
                  className="py-2.5 px-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 text-rose-200 font-bold text-xs flex flex-col items-center gap-1 transition-all"
                >
                  <User className="w-4 h-4 text-rose-400" />
                  <span>Chưa có</span>
                  <span className="text-[10px] font-normal text-slate-400">
                    Vào Đăng ký mình ên
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setRegisterPromptOpen(false);
                    switchAuthTab('register_family');
                  }}
                  className="py-2.5 px-3 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-sky-200 font-bold text-xs flex flex-col items-center gap-1 transition-all"
                >
                  <Users className="w-4 h-4 text-sky-400" />
                  <span>Đã có rồi</span>
                  <span className="text-[10px] font-normal text-slate-400">
                    Vào Đăng Ký Gia Đình
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LoginScreen;

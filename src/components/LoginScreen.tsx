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
} from 'lucide-react';
import type { AuthSession, RememberedAccount } from '../core/types';
import {
  BIRTH_HOUR_OPTIONS,
  SUGGESTED_AVATARS,
  MAX_FAMILY_MEMBERS,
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
}

type AuthTab = 'login' | 'register' | 'join' | 'supabase';

const LoginScreen: React.FC<LoginScreenProps> = ({ onAuthenticated }) => {
  const [activeTab, setActiveTab] = useState<AuthTab>('login');
  const [rememberedList, setRememberedList] = useState<RememberedAccount[]>([]);

  // Form Đăng nhập
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // Form Tạo Gia đình / Tham gia Gia đình
  const [familyName, setFamilyName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [memberName, setMemberName] = useState('');
  const [gender, setGender] = useState<'男' | '女'>('男');
  const [solarBirthDate, setSolarBirthDate] = useState('05/01/2000');
  const [birthTimeIndex, setBirthTimeIndex] = useState(1);
  const [avatar, setAvatar] = useState('🐉');

  // Thành viên thứ 2 (tuỳ chọn khi tạo cặp đôi mới)
  const [includePartner, setIncludePartner] = useState(true);
  const [partnerName, setPartnerName] = useState('');
  const [partnerGender, setPartnerGender] = useState<'男' | '女'>('女');
  const [partnerBirthDate, setPartnerBirthDate] = useState('11/02/2003');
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
      // Chỉ tự điền tên đăng nhập đã nhớ, tuyệt đối không lưu hay tự điền mật khẩu dạng rõ từ localStorage
      setUsername(saved[0].username);
      setRememberMe(true);
    }

    const sb = getSupabaseConfig();
    setSbUrl(sb.url);
    setSbKey(sb.anonKey);
    setSbEnabled(sb.enabled);
  }, []);

  const handleSelectRemembered = (acc: RememberedAccount) => {
    setErrorMsg(null);
    setUsername(acc.username);
    setPassword('');
    setRememberMe(true);
  };

  const handleRemoveRemembered = (uname: string, e: React.MouseEvent) => {
    e.stopPropagation();
    removeRememberedAccount(uname);
    setRememberedList(getRememberedAccounts());
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    try {
      const session = await loginWithCredentials(username, password, rememberMe);
      onAuthenticated(session);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    try {
      const session = await registerNewFamilyAndAccount({
        familyName: familyName || `Gia đình ${memberName || username}`,
        username,
        password,
        memberName: memberName || username,
        gender,
        solarBirthDate,
        birthTimeIndex,
        avatar,
        partnerName: includePartner ? partnerName : undefined,
        partnerGender: includePartner ? partnerGender : undefined,
        partnerBirthDate: includePartner ? partnerBirthDate : undefined,
        partnerBirthTimeIndex: includePartner ? partnerBirthTimeIndex : undefined,
        partnerAvatar: includePartner ? partnerAvatar : undefined,
        rememberMe,
      });
      onAuthenticated(session);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    try {
      const session = await joinFamilyWithInviteCode({
        inviteCode,
        username,
        password,
        memberName: memberName || username,
        gender,
        solarBirthDate,
        birthTimeIndex,
        avatar,
        rememberMe,
      });
      onAuthenticated(session);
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
            Tử Vi Đẩu Số • Lịch Vạn Niên • Quản Lý Tài Chính Cặp Đôi &amp; Gia Đình
          </p>
        </div>

        {/* Thanh chuyển chế độ */}
        <div className="grid grid-cols-4 gap-1 p-2 bg-slate-950/70 border-b border-slate-800 text-xs">
          <button
            type="button"
            onClick={() => {
              setActiveTab('login');
              setErrorMsg(null);
              setInfoMsg(null);
            }}
            className={`py-2 px-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'login'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Đăng Nhập</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('register');
              setErrorMsg(null);
              setInfoMsg(null);
            }}
            className={`py-2 px-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'register'
                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Tạo Gia Đình</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('join');
              setErrorMsg(null);
              setInfoMsg(null);
            }}
            className={`py-2 px-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'join'
                ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Mã Gia Đình</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('supabase');
              setErrorMsg(null);
              setInfoMsg(null);
            }}
            className={`py-2 px-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'supabase'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            <span>Supabase</span>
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
              {/* Danh sách tài khoản đã lưu ("Nhớ tui") */}
              {rememberedList.length > 0 && (
                <div>
                  <p className="text-[11px] text-slate-400 uppercase tracking-wider mb-2">
                    Tài khoản đã lưu trên thiết bị này
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {rememberedList.map((item) => {
                      const isSelected =
                        username.trim().toLowerCase() === item.username.toLowerCase();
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
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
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
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Nhập mật khẩu"
                    className="input-field pl-10 pr-10 text-sm"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-amber-300"
                    title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Checkbox "Nhớ tui" */}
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
            </form>
          )}

          {/* TAB 2: TẠO CẶP ĐÔI / GIA ĐÌNH MỚI */}
          {activeTab === 'register' && (
            <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
                Tạo một không gian cặp đôi / gia đình mới (hỗ trợ tối đa{' '}
                <strong>{MAX_FAMILY_MEMBERS} thành viên</strong>). Sau khi tạo xong bạn sẽ có{' '}
                <strong>Mã Gia Đình</strong> để mời người thương hoặc người thân cùng tham gia.
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    Tên Cặp đôi / Gia đình
                  </label>
                  <input
                    type="text"
                    value={familyName}
                    onChange={(e) => setFamilyName(e.target.value)}
                    placeholder="VD: Gia đình Minh & Lan"
                    className="input-field text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    Tên hiển thị của bạn
                  </label>
                  <input
                    type="text"
                    value={memberName}
                    onChange={(e) => setMemberName(e.target.value)}
                    placeholder="VD: Minh"
                    className="input-field text-sm"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Tên đăng nhập</label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="VD: minh_lnc"
                    className="input-field text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Mật khẩu</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Tối thiểu 4 ký tự"
                    className="input-field text-sm"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    Ngày sinh Dương lịch
                  </label>
                  <input
                    type="text"
                    value={solarBirthDate}
                    onChange={(e) => setSolarBirthDate(e.target.value)}
                    placeholder="dd/mm/yyyy"
                    className="input-field text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Giờ sinh</label>
                  <select
                    value={birthTimeIndex}
                    onChange={(e) => setBirthTimeIndex(Number(e.target.value))}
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
                  <label className="block text-xs text-slate-300 mb-1">Giới tính &amp; Biểu tượng</label>
                  <div className="flex gap-1.5">
                    <select
                      value={gender}
                      onChange={(e) => setGender(e.target.value as '男' | '女')}
                      className="input-field text-xs flex-1"
                    >
                      <option value="男">Nam (男)</option>
                      <option value="女">Nữ (女)</option>
                    </select>
                    <select
                      value={avatar}
                      onChange={(e) => setAvatar(e.target.value)}
                      className="input-field text-sm w-16 text-center px-1"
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

              {/* Tuỳ chọn khai báo luôn thành viên thứ 2 */}
              <div className="pt-2 border-t border-slate-800">
                <label className="inline-flex items-center gap-2 cursor-pointer text-xs text-rose-300 font-medium mb-2">
                  <input
                    type="checkbox"
                    checked={includePartner}
                    onChange={(e) => setIncludePartner(e.target.checked)}
                    className="rounded border-slate-600 bg-slate-800 text-rose-500"
                  />
                  <span>
                    Đã có Người yêu / Vợ / Chồng (nhập luôn để tự động xem Duyên Phận)
                  </span>
                </label>

                {includePartner && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3 rounded-xl bg-slate-950/60 border border-slate-800">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Tên Bạn Đời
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
                        Ngày sinh (dd/mm/yyyy)
                      </label>
                      <input
                        type="text"
                        value={partnerBirthDate}
                        onChange={(e) => setPartnerBirthDate(e.target.value)}
                        placeholder="11/02/2003"
                        className="input-field text-xs py-1.5"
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
                {busy ? 'Đang khởi tạo...' : 'Tạo Không Gian Gia Đình & Đăng Nhập'}
              </button>
            </form>
          )}

          {/* TAB 3: THAM GIA GIA ĐÌNH BẰNG MÃ MỜI */}
          {activeTab === 'join' && (
            <form onSubmit={handleJoinSubmit} className="space-y-3.5">
              <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-500/30 text-xs text-sky-200">
                Nhập <strong>Mã Gia Đình</strong> để thêm hồ sơ và tài khoản của bạn vào gia đình
                đã có (tối đa {MAX_FAMILY_MEMBERS} thành viên/gia đình).
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    Mã Gia Đình (Invite Code)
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
                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    Tên hiển thị của bạn
                  </label>
                  <input
                    type="text"
                    value={memberName}
                    onChange={(e) => setMemberName(e.target.value)}
                    placeholder="Tên thành viên"
                    className="input-field text-sm"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    Tên đăng nhập mới
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Tên đăng nhập"
                    className="input-field text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Mật khẩu</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Tối thiểu 4 ký tự"
                    className="input-field text-sm"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    Ngày sinh Dương lịch
                  </label>
                  <input
                    type="text"
                    value={solarBirthDate}
                    onChange={(e) => setSolarBirthDate(e.target.value)}
                    placeholder="dd/mm/yyyy"
                    className="input-field text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Giờ sinh</label>
                  <select
                    value={birthTimeIndex}
                    onChange={(e) => setBirthTimeIndex(Number(e.target.value))}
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
                  <label className="block text-xs text-slate-300 mb-1">Giới tính &amp; Avatar</label>
                  <div className="flex gap-1.5">
                    <select
                      value={gender}
                      onChange={(e) => setGender(e.target.value as '男' | '女')}
                      className="input-field text-xs flex-1"
                    >
                      <option value="男">Nam</option>
                      <option value="女">Nữ</option>
                    </select>
                    <select
                      value={avatar}
                      onChange={(e) => setAvatar(e.target.value)}
                      className="input-field text-sm w-16 px-1"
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
                {busy ? 'Đang kết nối...' : 'Tham Gia Gia Đình & Đăng Nhập'}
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
    </div>
  );
};

export default LoginScreen;

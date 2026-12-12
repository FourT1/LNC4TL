import React, { useState, useEffect } from 'react';
import { KeyRound, UserPlus } from 'lucide-react';
import type { AuthSession, RememberedAccount } from '../core/types';
import {
  isEmailNotConfirmedError,
  normalizeEmail,
  validateEmail,
  validatePassword,
} from '../core/auth';
import {
  getRememberedAccounts,
  loginWithEmail,
  registerWithEmail,
  removeRememberedAccount,
  resendSignupOtp,
  verifySignupOtp,
} from '../data/db';
import LoginFormPanel from './auth/LoginFormPanel';
import RegisterAccountPanel from './auth/RegisterAccountPanel';
import OtpVerifyPanel from './auth/OtpVerifyPanel';
import ForgotPasswordPanel from './auth/ForgotPasswordPanel';
import BrandEmblem from './shared/BrandEmblem';
import { ErrorBanner, SuccessBanner } from './shared/StatusBanner';
import { defaultAssetUrl, monthSlot } from '../core/theme';
import { useOptionalTheme } from './theme/ThemeProvider';
import { useIsMobileViewport } from './theme/useThemeAssets';

interface LoginScreenProps {
  onAuthenticated: (session: AuthSession) => void;
  initialRegisterPrompt?: boolean;
}

type AuthTab = 'login' | 'register';

const LoginScreen: React.FC<LoginScreenProps> = ({
  onAuthenticated,
  initialRegisterPrompt = false,
}) => {
  const [activeTab, setActiveTab] = useState<AuthTab>(
    initialRegisterPrompt ? 'register' : 'login'
  );
  const [rememberedList, setRememberedList] = useState<RememberedAccount[]>([]);

  // Đăng nhập bằng Email
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

  // Đăng ký bằng Email
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');

  // Luồng xác thực OTP đăng ký & Quên mật khẩu
  const [pendingSignupOtpEmail, setPendingSignupOtpEmail] = useState<string | null>(null);
  const [signupOtpBanner, setSignupOtpBanner] = useState<string | null>(null);
  const [forgotPasswordOpen, setForgotPasswordOpen] = useState(false);

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    const saved = getRememberedAccounts();
    setRememberedList(saved);
    if (saved.length > 0) {
      setLoginEmail(saved[0].email || saved[0].username || '');
      setRememberMe(true);
    }
  }, []);

  useEffect(() => {
    if (initialRegisterPrompt) {
      setActiveTab('register');
      setPendingSignupOtpEmail(null);
      setForgotPasswordOpen(false);
      setErrorMsg(null);
      setInfoMsg(null);
    }
  }, [initialRegisterPrompt]);

  const switchAuthTab = (tab: AuthTab) => {
    setActiveTab(tab);
    setPendingSignupOtpEmail(null);
    setSignupOtpBanner(null);
    setForgotPasswordOpen(false);
    setErrorMsg(null);
    if (tab === 'register') {
      setInfoMsg(null);
    }
  };

  const handleSelectRemembered = (acc: RememberedAccount) => {
    setErrorMsg(null);
    setInfoMsg(null);
    setLoginEmail(acc.email || acc.username || '');
    setLoginPassword('');
    setRememberMe(true);
  };

  const handleRemoveRemembered = (email: string, e: React.MouseEvent) => {
    e.stopPropagation();
    removeRememberedAccount(email);
    setRememberedList(getRememberedAccounts());
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const cleanEmail = normalizeEmail(loginEmail);
    const eErr = validateEmail(cleanEmail);
    if (eErr) {
      setErrorMsg(eErr);
      return;
    }

    setBusy(true);
    try {
      const session = await loginWithEmail({
        email: cleanEmail,
        password: loginPassword,
        rememberMe,
      });
      onAuthenticated(session);
    } catch (err) {
      if (isEmailNotConfirmedError(err)) {
        try {
          await resendSignupOtp(cleanEmail);
        } catch {
          // Bắt êm lỗi cooldown 60s nếu mã OTP vừa được gửi trước đó
        }
        setErrorMsg(null);
        setSignupOtpBanner(
          `Tài khoản ${cleanEmail} chưa xác thực email. Vui lòng nhập mã OTP 6 số đã gửi tới hộp thư để kích hoạt và vào ngay ứng dụng.`
        );
        setPendingSignupOtpEmail(cleanEmail);
        return;
      }
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const cleanEmail = normalizeEmail(regEmail);
    const eErr = validateEmail(cleanEmail);
    if (eErr) {
      setErrorMsg(eErr);
      return;
    }

    const pErr = validatePassword(regPassword);
    if (pErr) {
      setErrorMsg(pErr);
      return;
    }

    if (regPassword !== regConfirmPassword) {
      setErrorMsg('Mật khẩu nhập lại chưa khớp.');
      return;
    }

    setBusy(true);
    try {
      const res = await registerWithEmail({
        email: cleanEmail,
        password: regPassword,
        rememberMe,
      });
      if (res.status === 'authenticated') {
        onAuthenticated(res.session);
        return;
      }

      setLoginEmail(res.email);
      setRegPassword('');
      setRegConfirmPassword('');
      setSignupOtpBanner(
        `Đã gửi mã xác thực OTP 6 số tới ${res.email}. Vui lòng kiểm tra hộp thư và nhập mã bên dưới để kích hoạt tài khoản.`
      );
      setPendingSignupOtpEmail(res.email);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleVerifySignupOtp = async (token: string) => {
    if (!pendingSignupOtpEmail) return;
    setBusy(true);
    try {
      const session = await verifySignupOtp({
        email: pendingSignupOtpEmail,
        token,
        rememberMe,
      });
      onAuthenticated(session);
    } finally {
      setBusy(false);
    }
  };

  const handleResendSignupOtp = async () => {
    if (!pendingSignupOtpEmail) return;
    await resendSignupOtp(pendingSignupOtpEmail);
  };

  const inSubFlow = Boolean(pendingSignupOtpEmail) || forgotPasswordOpen;

  // Nền phong cảnh của tháng hiện tại (M-CH4): dùng ThemeProvider nếu có, fallback ảnh mặc định
  const theme = useOptionalTheme();
  const isMobile = useIsMobileViewport();
  const nowMonth0 = theme?.viewMonth.month0 ?? new Date().getMonth();
  const currentMonthSlot = monthSlot(nowMonth0);
  const backdropVariant =
    isMobile && theme?.hasCustomSlot(currentMonthSlot, 'mobile') ? 'mobile' : 'main';

  useEffect(() => {
    theme?.ensureSlotImage(currentMonthSlot, backdropVariant);
  }, [theme, currentMonthSlot, backdropVariant]);

  const backdropSrc =
    (theme ? theme.getMonthImageSrc(nowMonth0, backdropVariant) : null) ??
    defaultAssetUrl(currentMonthSlot);

  return (
    <div className="relative min-h-screen supports-[min-height:100dvh]:min-h-[100dvh] w-full bg-obsidian-canvas text-slate-200 flex items-center justify-center px-3.5 py-6 sm:p-4 overflow-y-auto">
      <img
        src={backdropSrc}
        alt=""
        aria-hidden="true"
        draggable={false}
        decoding="async"
        className="fixed inset-0 z-0 w-full h-full object-cover object-[center_40%] md:object-[center_45%] pointer-events-none select-none"
        style={{ opacity: 'var(--backdrop-opacity, 0.45)' }}
      />

      <div className="relative z-10 w-full max-w-lg bg-obsidian-card/[0.90] backdrop-blur-md border border-slate-700/70 border-t-[3px] border-t-accent rounded-[18px] md:rounded-2xl shadow-2xl overflow-hidden my-auto">
        {/* Header thương hiệu */}
        <div className="px-5 sm:px-6 pt-6 pb-5 text-center bg-obsidian-rail/75 border-b border-slate-800/90">
          <BrandEmblem size={52} className="mx-auto mb-2.5 rounded-xl shadow-md" />
          <h1 className="text-2xl font-bold text-amber-400 tracking-wide leading-normal">
            Lưu Nhật Các
          </h1>
          <p className="text-xs text-slate-400 mt-1 leading-normal">
            Tử Vi Đẩu Số • Lịch Vạn Niên Cá Nhân
          </p>
        </div>

        {/* Thanh chuyển 2 tab: Đăng Nhập & Đăng Ký */}
        <div className="grid grid-cols-2 gap-1.5 p-2 bg-obsidian-canvas/80 border-b border-slate-800 text-xs">
          <button
            type="button"
            disabled={busy}
            onClick={() => switchAuthTab('login')}
            className={`min-h-[44px] md:min-h-0 py-2 px-3 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-all focus-ring disabled:opacity-50 ${
              !inSubFlow && activeTab === 'login'
                ? 'bg-accent/15 text-accent-fg border border-accent/45'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            <KeyRound className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            <span>Đăng Nhập</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => switchAuthTab('register')}
            className={`min-h-[44px] md:min-h-0 py-2 px-3 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-all focus-ring disabled:opacity-50 ${
              !inSubFlow && activeTab === 'register'
                ? 'bg-accent/15 text-accent-fg border border-accent/45'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            <UserPlus className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            <span>Đăng Ký</span>
          </button>
        </div>

        {/* Nội dung chính */}
        <div className="p-4 sm:p-6 md:max-h-[75vh] md:overflow-y-auto space-y-4">
          {!inSubFlow && infoMsg && <SuccessBanner>{infoMsg}</SuccessBanner>}

          {!inSubFlow && errorMsg && <ErrorBanner>{errorMsg}</ErrorBanner>}

          {pendingSignupOtpEmail ? (
            <OtpVerifyPanel
              purpose="signup"
              email={pendingSignupOtpEmail}
              busy={busy}
              initialCooldownSec={60}
              infoBanner={signupOtpBanner}
              onVerifyCode={handleVerifySignupOtp}
              onResendCode={handleResendSignupOtp}
              onBack={() => {
                setLoginEmail(pendingSignupOtpEmail);
                setPendingSignupOtpEmail(null);
                setSignupOtpBanner(null);
                setErrorMsg(null);
              }}
              backLabel="Đổi email / Quay lại"
            />
          ) : forgotPasswordOpen ? (
            <ForgotPasswordPanel
              initialEmail={loginEmail}
              rememberMe={rememberMe}
              busy={busy}
              onBusyChange={setBusy}
              onAuthenticated={onAuthenticated}
              onBackToLogin={(prefillEmail) => {
                if (prefillEmail) setLoginEmail(prefillEmail);
                setForgotPasswordOpen(false);
                setActiveTab('login');
                setErrorMsg(null);
              }}
            />
          ) : activeTab === 'login' ? (
            <LoginFormPanel
              rememberedList={rememberedList}
              loginEmail={loginEmail}
              onLoginEmailChange={setLoginEmail}
              loginPassword={loginPassword}
              onLoginPasswordChange={setLoginPassword}
              rememberMe={rememberMe}
              onRememberMeChange={setRememberMe}
              busy={busy}
              onSelectRemembered={handleSelectRemembered}
              onRemoveRemembered={handleRemoveRemembered}
              onSubmit={handleLoginSubmit}
              onSwitchToRegister={() => switchAuthTab('register')}
              onForgotPassword={() => {
                setErrorMsg(null);
                setInfoMsg(null);
                setForgotPasswordOpen(true);
              }}
            />
          ) : (
            <RegisterAccountPanel
              regEmail={regEmail}
              onRegEmailChange={setRegEmail}
              regPassword={regPassword}
              onRegPasswordChange={setRegPassword}
              regConfirmPassword={regConfirmPassword}
              onRegConfirmPasswordChange={setRegConfirmPassword}
              rememberMe={rememberMe}
              onRememberMeChange={setRememberMe}
              busy={busy}
              onSubmit={handleRegisterSubmit}
              onSwitchToLogin={() => switchAuthTab('login')}
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default LoginScreen;

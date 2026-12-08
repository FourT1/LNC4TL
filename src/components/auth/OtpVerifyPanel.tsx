import React, { useState, useEffect, useRef } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Mail,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';

export interface OtpVerifyPanelProps {
  purpose: 'signup' | 'recovery';
  email: string;
  busy: boolean;
  initialCooldownSec?: number;
  infoBanner?: string | null;
  onVerifyCode: (token: string) => Promise<void>;
  onResendCode: () => Promise<void>;
  onBack: () => void;
  backLabel?: string;
}

const OTP_LENGTH = 6;
const MAX_CONSECUTIVE_FAILURES = 5;
const RESEND_COOLDOWN_SECONDS = 60;

/**
 * Bảng nhập mã OTP 6 chữ số dùng chung cho Xác thực đăng ký (`signup`) và Khôi phục mật khẩu (`recovery`).
 * Hỗ trợ tự nhảy ô, Backspace, phím mũi tên, dán nhanh 6 số tự submit, đếm ngược gửi lại 60s
 * và khoá chống dò mã sau 5 lần nhập sai liên tiếp (O5).
 */
const OtpVerifyPanel: React.FC<OtpVerifyPanelProps> = ({
  purpose,
  email,
  busy,
  initialCooldownSec = RESEND_COOLDOWN_SECONDS,
  infoBanner,
  onVerifyCode,
  onResendCode,
  onBack,
  backLabel = 'Đổi email / Quay lại',
}) => {
  const [digits, setDigits] = useState<string[]>(() => Array(OTP_LENGTH).fill(''));
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [cooldownSec, setCooldownSec] = useState(initialCooldownSec);
  const [resending, setResending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const submittingRef = useRef(false);

  const isLocked = failedAttempts >= MAX_CONSECUTIVE_FAILURES;

  // Tự focus ô đầu tiên khi mở bảng OTP
  useEffect(() => {
    const timer = window.setTimeout(() => {
      inputRefs.current[0]?.focus();
    }, 40);
    return () => window.clearTimeout(timer);
  }, [email, purpose]);

  // Bộ đếm ngược 60 giây cho nút Gửi lại mã
  useEffect(() => {
    if (cooldownSec <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSec]);

  const submitOtpCode = async (rawCode: string) => {
    const code = rawCode.trim();
    if (!/^\d{6}$/.test(code)) return;
    if (isLocked || busy || resending || submittingRef.current) return;

    submittingRef.current = true;
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      await onVerifyCode(code);
    } catch (err) {
      const nextFailures = failedAttempts + 1;
      setFailedAttempts(nextFailures);
      setDigits(Array(OTP_LENGTH).fill(''));

      if (nextFailures >= MAX_CONSECUTIVE_FAILURES) {
        setErrorMsg(
          'Bạn đã nhập sai mã 5 lần liên tiếp. Vui lòng bấm Gửi lại mã để nhận mã mới.'
        );
      } else {
        const baseErr = err instanceof Error ? err.message : String(err);
        setErrorMsg(
          `${baseErr} (Còn ${MAX_CONSECUTIVE_FAILURES - nextFailures} lần thử trước khi tạm khoá)`
        );
        window.setTimeout(() => {
          inputRefs.current[0]?.focus();
        }, 30);
      }
    } finally {
      submittingRef.current = false;
    }
  };

  const applyPastedString = (rawText: string, startIndex = 0) => {
    if (isLocked || busy || resending) return;
    const onlyDigits = rawText.replace(/\D/g, '');
    if (!onlyDigits) return;

    // Khi dán chuỗi đủ 6 chữ số vào bất kỳ ô nào -> điền đủ 6 ô và tự submit ngay
    if (onlyDigits.length >= OTP_LENGTH) {
      const fullSix = onlyDigits.slice(0, OTP_LENGTH).split('');
      setDigits(fullSix);
      inputRefs.current[OTP_LENGTH - 1]?.focus();
      void submitOtpCode(fullSix.join(''));
      return;
    }

    const next = [...digits];
    let cursor = startIndex;
    for (let i = 0; i < onlyDigits.length && cursor < OTP_LENGTH; i += 1) {
      next[cursor] = onlyDigits[i];
      cursor += 1;
    }
    setDigits(next);

    const nextFocusIdx = Math.min(cursor, OTP_LENGTH - 1);
    inputRefs.current[nextFocusIdx]?.focus();

    if (next.every((d) => /^\d$/.test(d))) {
      void submitOtpCode(next.join(''));
    }
  };

  const handleDigitChange = (index: number, rawValue: string) => {
    if (isLocked || busy || resending) return;
    setErrorMsg(null);

    const cleaned = rawValue.replace(/\D/g, '');
    if (!cleaned) {
      const next = [...digits];
      next[index] = '';
      setDigits(next);
      return;
    }

    // Trường hợp trình duyệt / hệ điều hành tự điền chuỗi nhiều số vào 1 ô
    if (cleaned.length > 1) {
      applyPastedString(cleaned, cleaned.length >= OTP_LENGTH ? 0 : index);
      return;
    }

    const next = [...digits];
    next[index] = cleaned;
    setDigits(next);

    if (index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }

    // Khi gõ đủ chữ số thứ 6 (hoặc hoàn tất đủ cả 6 ô) -> tự submit ngay
    if (next.every((d) => /^\d$/.test(d))) {
      void submitOtpCode(next.join(''));
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (isLocked || busy || resending) return;

    if (e.key === 'Backspace') {
      if (digits[index]) {
        e.preventDefault();
        const next = [...digits];
        next[index] = '';
        setDigits(next);
      } else if (index > 0) {
        e.preventDefault();
        const next = [...digits];
        next[index - 1] = '';
        setDigits(next);
        inputRefs.current[index - 1]?.focus();
      }
      return;
    }

    if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
      return;
    }

    if (e.key === 'ArrowRight' && index < OTP_LENGTH - 1) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (index: number, e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const text = e.clipboardData.getData('text') || '';
    applyPastedString(text, index);
  };

  const handleResendClick = async () => {
    if (busy || resending || cooldownSec > 0) return;
    setResending(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      await onResendCode();
      // Khi gửi lại mã thành công: mở khoá chống dò mã, xoá 6 ô và đếm ngược lại 60s
      setFailedAttempts(0);
      setDigits(Array(OTP_LENGTH).fill(''));
      setCooldownSec(RESEND_COOLDOWN_SECONDS);
      setSuccessMsg(`Đã gửi mã OTP 6 số mới tới ${email}.`);
      window.setTimeout(() => {
        inputRefs.current[0]?.focus();
      }, 40);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setResending(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const joined = digits.join('');
    if (joined.length === OTP_LENGTH) {
      void submitOtpCode(joined);
    }
  };

  const joinedCode = digits.join('');
  const headingText =
    purpose === 'signup'
      ? 'Xác thực Email kích hoạt tài khoản'
      : 'Nhập mã OTP khôi phục mật khẩu';

  return (
    <form onSubmit={handleFormSubmit} className="space-y-4">
      <div className="p-3.5 rounded-xl bg-[#131722] border border-slate-800 space-y-1.5">
        <div className="flex items-center gap-2 text-amber-300 text-xs font-bold">
          <ShieldCheck className="w-4 h-4 shrink-0 text-amber-400" strokeWidth={1.5} aria-hidden="true" />
          <span>{headingText}</span>
        </div>
        <p className="text-xs text-slate-300 leading-relaxed flex items-center gap-1.5 flex-wrap">
          <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <span>Mã OTP 6 số gửi tới:</span>
          <strong className="text-amber-200 break-all">{email}</strong>
        </p>
        <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-amber-400/80 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <span>Mã có hiệu lực trong 10 phút. Bạn có thể gõ trực tiếp hoặc dán cả 6 chữ số.</span>
        </p>
      </div>

      {infoBanner && !successMsg && (
        <div className="px-3.5 py-2.5 rounded-xl bg-sky-500/10 border border-sky-500/35 text-sky-200 text-xs flex items-start gap-2 leading-relaxed">
          <CheckCircle2
            className="w-4 h-4 text-sky-400 shrink-0 mt-0.5"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <span>{infoBanner}</span>
        </div>
      )}

      {successMsg && (
        <div className="px-3.5 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-xs flex items-start gap-2 leading-relaxed">
          <CheckCircle2
            className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="px-3.5 py-2.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-200 text-xs flex items-start gap-2 leading-relaxed">
          <AlertCircle
            className="w-4 h-4 text-red-400 shrink-0 mt-0.5"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <span>
            {isLocked
              ? 'Bạn đã nhập sai mã 5 lần liên tiếp. Vui lòng bấm Gửi lại mã để nhận mã mới.'
              : errorMsg}
          </span>
        </div>
      )}

      {/* 6 ô nhập chữ số OTP */}
      <div className="grid grid-cols-6 gap-2 sm:gap-2.5 pt-1" role="group" aria-label="Mã xác thực OTP 6 chữ số">
        {digits.map((digit, idx) => (
          <input
            key={idx}
            ref={(el) => {
              inputRefs.current[idx] = el;
            }}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete={idx === 0 ? 'one-time-code' : 'off'}
            maxLength={6}
            value={digit}
            disabled={busy || resending || isLocked}
            onChange={(e) => handleDigitChange(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            onPaste={(e) => handlePaste(idx, e)}
            onFocus={(e) => e.currentTarget.select()}
            aria-label={`Chữ số OTP thứ ${idx + 1}`}
            className={`num-tabular h-12 w-full rounded-xl text-center text-lg font-bold tracking-normal transition-all focus-ring disabled:opacity-45 disabled:cursor-not-allowed ${
              digit
                ? 'bg-amber-500/15 border border-amber-400/60 text-amber-200'
                : 'bg-[#131722] border border-slate-700/80 text-white hover:border-slate-600'
            }`}
          />
        ))}
      </div>

      <button
        type="submit"
        disabled={busy || resending || isLocked || joinedCode.length < OTP_LENGTH}
        className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm shadow-lg shadow-amber-500/15 transition-all disabled:opacity-50 focus-ring"
      >
        {busy
          ? 'Đang xác thực mã OTP...'
          : purpose === 'signup'
          ? 'Xác Thực & Vào Lưu Nhật Các'
          : 'Xác Thực Mã OTP'}
      </button>

      <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2 flex-wrap text-xs">
        <button
          type="button"
          onClick={onBack}
          disabled={busy || resending}
          className="inline-flex items-center gap-1.5 text-slate-400 hover:text-slate-200 transition-colors disabled:opacity-50 focus-ring rounded px-1.5 py-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
          <span>{backLabel}</span>
        </button>

        <button
          type="button"
          onClick={() => void handleResendClick()}
          disabled={busy || resending || cooldownSec > 0}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg font-semibold transition-all focus-ring disabled:opacity-50 ${
            isLocked && cooldownSec === 0
              ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
              : 'bg-[#131722] hover:bg-[#191f2e] text-amber-300 border border-slate-700/80 hover:border-amber-500/40'
          }`}
        >
          <RotateCcw
            className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`}
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <span className="num-tabular">
            {resending
              ? 'Đang gửi lại...'
              : cooldownSec > 0
              ? `Gửi lại mã (${cooldownSec}s)`
              : 'Gửi lại mã'}
          </span>
        </button>
      </div>
    </form>
  );
};

export default OtpVerifyPanel;

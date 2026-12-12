import React from 'react';

/** Số chữ số của mã OTP. */
export const OTP_LENGTH = 6;

/** Mảng rỗng đủ OTP_LENGTH ô. */
export const emptyOtpDigits = (): string[] => Array(OTP_LENGTH).fill('');

interface OtpCodeInputProps {
  digits: string[];
  onDigitsChange: (next: string[]) => void;
  inputRefs: React.MutableRefObject<Array<HTMLInputElement | null>>;
  /** Khoá toàn bộ ô (đang gửi / đang xác thực / bị khoá chống dò mã). */
  disabled: boolean;
  /** Gọi khi đủ 6 chữ số (gõ tay hoặc dán) để tự submit. */
  onComplete: (code: string) => void;
  /** Gọi mỗi khi người dùng gõ vào một ô (vd. xoá thông báo lỗi). */
  onUserInput?: () => void;
}

/**
 * 6 ô nhập chữ số OTP: tự nhảy ô, Backspace lùi ô, phím mũi tên,
 * dán nhanh chuỗi số (đủ 6 số thì tự submit).
 */
const OtpCodeInput: React.FC<OtpCodeInputProps> = ({
  digits,
  onDigitsChange,
  inputRefs,
  disabled,
  onComplete,
  onUserInput,
}) => {
  const applyPastedString = (rawText: string, startIndex = 0) => {
    if (disabled) return;
    const onlyDigits = rawText.replace(/\D/g, '');
    if (!onlyDigits) return;

    // Khi dán chuỗi đủ 6 chữ số vào bất kỳ ô nào -> điền đủ 6 ô và tự submit ngay
    if (onlyDigits.length >= OTP_LENGTH) {
      const fullSix = onlyDigits.slice(0, OTP_LENGTH).split('');
      onDigitsChange(fullSix);
      inputRefs.current[OTP_LENGTH - 1]?.focus();
      onComplete(fullSix.join(''));
      return;
    }

    const next = [...digits];
    let cursor = startIndex;
    for (let i = 0; i < onlyDigits.length && cursor < OTP_LENGTH; i += 1) {
      next[cursor] = onlyDigits[i];
      cursor += 1;
    }
    onDigitsChange(next);

    const nextFocusIdx = Math.min(cursor, OTP_LENGTH - 1);
    inputRefs.current[nextFocusIdx]?.focus();

    if (next.every((d) => /^\d$/.test(d))) {
      onComplete(next.join(''));
    }
  };

  const handleDigitChange = (index: number, rawValue: string) => {
    if (disabled) return;
    onUserInput?.();

    const cleaned = rawValue.replace(/\D/g, '');
    if (!cleaned) {
      const next = [...digits];
      next[index] = '';
      onDigitsChange(next);
      return;
    }

    // Trường hợp trình duyệt / hệ điều hành tự điền chuỗi nhiều số vào 1 ô
    if (cleaned.length > 1) {
      applyPastedString(cleaned, cleaned.length >= OTP_LENGTH ? 0 : index);
      return;
    }

    const next = [...digits];
    next[index] = cleaned;
    onDigitsChange(next);

    if (index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }

    // Khi gõ đủ chữ số thứ 6 (hoặc hoàn tất đủ cả 6 ô) -> tự submit ngay
    if (next.every((d) => /^\d$/.test(d))) {
      onComplete(next.join(''));
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;

    if (e.key === 'Backspace') {
      if (digits[index]) {
        e.preventDefault();
        const next = [...digits];
        next[index] = '';
        onDigitsChange(next);
      } else if (index > 0) {
        e.preventDefault();
        const next = [...digits];
        next[index - 1] = '';
        onDigitsChange(next);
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

  return (
    <div
      className="flex items-center justify-center gap-1.5 sm:gap-2.5 pt-1"
      role="group"
      aria-label="Mã xác thực OTP 6 chữ số"
    >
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
          disabled={disabled}
          onChange={(e) => handleDigitChange(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onPaste={(e) => handlePaste(idx, e)}
          onFocus={(e) => e.currentTarget.select()}
          aria-label={`Chữ số OTP thứ ${idx + 1}`}
          className={`num-tabular tabular-nums w-10 h-12 max-[360px]:w-9 sm:w-12 sm:h-14 shrink-0 rounded-xl text-center text-base sm:text-lg font-bold tracking-normal transition-all focus-ring disabled:opacity-45 disabled:cursor-not-allowed ${
            digit
              ? 'bg-amber-500/15 border border-amber-400/60 text-amber-200'
              : 'bg-obsidian-card border border-slate-700/80 text-white hover:border-slate-600'
          }`}
        />
      ))}
    </div>
  );
};

export default OtpCodeInput;

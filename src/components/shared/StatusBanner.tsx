import React from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

/** Thông báo lỗi đỏ một dòng (biểu mẫu đăng nhập / khôi phục mật khẩu). */
export const ErrorBanner: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="px-3.5 py-2.5 rounded-xl bg-red-600/15 border border-red-600/40 text-red-700 text-xs flex items-center gap-2">
    <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
    <span>{children}</span>
  </div>
);

/** Thông báo thành công màu xanh lục (biểu mẫu đăng nhập / OTP / khôi phục mật khẩu). */
export const SuccessBanner: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="px-3.5 py-2.5 rounded-xl bg-emerald-600/15 border border-emerald-600/40 text-emerald-700 text-xs flex items-start gap-2 leading-relaxed">
    <CheckCircle2
      className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
      strokeWidth={1.5}
      aria-hidden="true"
    />
    <span>{children}</span>
  </div>
);

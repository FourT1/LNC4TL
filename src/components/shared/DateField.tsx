// ============================================================================
// shared/DateField.tsx — Ô chọn ngày luôn hiện dd/mm/yyyy, không theo ngôn ngữ máy.
// Phần chữ do app vẽ; <input type="date"> trong suốt phủ lên trên để vẫn dùng
// bộ chọn ngày của hệ thống.
// ============================================================================
import React from 'react';
import { Calendar } from 'lucide-react';
import { formatDMY } from '../../core/date_utils';

interface DateFieldProps {
  id?: string;
  /** Ngày đang chọn dạng YYYY-MM-DD ('' khi chưa chọn) */
  value: string;
  onChange: (iso: string) => void;
  ariaLabel?: string;
  /** Lớp của khung chữ (kích thước, cỡ chữ) */
  className?: string;
}

const DateField: React.FC<DateFieldProps> = ({ id, value, onChange, ariaLabel, className = '' }) => (
  <div className="relative">
    <input
      id={id}
      type="date"
      value={value}
      aria-label={ariaLabel}
      onChange={(e) => onChange(e.target.value)}
      onClick={(e) => {
        // Desktop chỉ mở lịch khi bấm đúng biểu tượng → gọi thẳng bộ chọn ngày
        try {
          e.currentTarget.showPicker();
        } catch {
          // WebView cũ không có showPicker: chạm vào ô vẫn mở như thường
        }
      }}
      className="peer absolute inset-0 z-10 w-full h-full opacity-0 cursor-pointer"
    />
    <div
      aria-hidden="true"
      className={`input-field flex items-center justify-between gap-2 num-tabular peer-focus-visible:border-accent/50 peer-focus-visible:ring-1 peer-focus-visible:ring-accent/30 ${className}`}
    >
      <span className={value ? '' : 'text-ink-mute'}>{value ? formatDMY(value) : 'dd/mm/yyyy'}</span>
      <Calendar className="w-4 h-4 text-ink-soft shrink-0" strokeWidth={1.5} />
    </div>
  </div>
);

export default DateField;

import React from 'react';
import { SUGGESTED_AVATARS } from '../../core/auth';

interface AvatarPickerProps {
  value: string;
  onChange: (avatar: string) => void;
  className?: string;
  title?: string;
  required?: boolean;
}

/** Bộ chọn biểu tượng đại diện (emoji) dùng chung cho Hồ sơ thành viên & Duyên Phận */
const AvatarPicker: React.FC<AvatarPickerProps> = ({
  value,
  onChange,
  className = 'input-field text-sm w-16 text-center px-1',
  title = 'Chọn biểu tượng đại diện',
  required = false,
}) => {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={className}
      title={title}
      required={required}
    >
      {SUGGESTED_AVATARS.map((av) => (
        <option key={av} value={av}>
          {av}
        </option>
      ))}
    </select>
  );
};

export default AvatarPicker;

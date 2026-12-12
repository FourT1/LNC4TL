import React from 'react';

export interface BrandEmblemProps {
  size?: number;
  className?: string;
}

/**
 * Biểu tượng chính tâm của Lưu Nhật Các (chuẩn hoá từ app-icon.svg):
 * nền squircle #090B10, vòng thiên văn & trăng khuyết chuyển sắc #fbbf24 -> #fb7185 cùng 3 ngôi sao.
 */
export const BrandEmblem: React.FC<BrandEmblemProps> = ({ size = 32, className }) => {
  const rawId = React.useId();
  const gradId = `lnc-brand-grad-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 1024 1024"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fbbf24" />
          <stop offset="1" stopColor="#fb7185" />
        </linearGradient>
      </defs>
      <rect width="1024" height="1024" rx="220" fill="#090B10" />
      <circle
        cx="512"
        cy="512"
        r="330"
        fill="none"
        stroke={`url(#${gradId})`}
        strokeWidth="28"
      />
      <path
        d="M560 300a220 220 0 1 0 0 424a260 260 0 1 1 0-424z"
        fill={`url(#${gradId})`}
      />
      <circle cx="660" cy="380" r="26" fill="#fbbf24" />
      <circle cx="720" cy="520" r="18" fill="#fb7185" />
      <circle cx="650" cy="660" r="22" fill="#fbbf24" />
    </svg>
  );
};

export default BrandEmblem;

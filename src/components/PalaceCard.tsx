import React from 'react';
import type { PalaceData, StarData } from '../core/types';

interface PalaceCardProps {
  palace: PalaceData;
  isActive?: boolean;
  onClick?: () => void;
  overlay?: {
    stars: StarData[];
    mutagens: string[];
  };
}

/** Màu chấm Tứ Hóa */
const mutagenDot: Record<string, string> = {
  'Lộc': 'bg-emerald-700',
  '禄': 'bg-emerald-700',
  'Quyền': 'bg-red-700',
  '权': 'bg-red-700',
  'Khoa': 'bg-sky-700',
  '科': 'bg-sky-700',
  'Kỵ': 'bg-orange-700',
  '忌': 'bg-orange-700',
};

/** Kiểm tra tên cung có phải cung Mệnh không */
export const isMenhCung = (name: string): boolean => {
  return name === 'Mệnh' || name.includes('命') || name === 'Mệnh Cung';
};

const PalaceCard: React.FC<PalaceCardProps> = ({
  palace,
  isActive = false,
  onClick,
  overlay,
}) => {
  const baseCellClass = isActive ? 'palace-cell-active' : 'palace-cell';
  const mobileSurfaceClass = isActive
    ? 'bg-paper-raised/[0.70] border-accent ring-1 ring-accent/40 backdrop-blur-md'
    : 'bg-paper-card/[0.55] backdrop-blur-md';
  const nameIsMenh = isMenhCung(palace.name);
  const hasOverlay = Boolean(overlay && (overlay.stars.length > 0 || overlay.mutagens.length > 0));
  const minorMutagenColors = palace.minorStars
    .map((s) => (s.mutagen ? mutagenDot[s.mutagen] : null))
    .filter((c): c is string => Boolean(c));

  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={isActive}
      onClick={onClick}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && onClick) {
          e.preventDefault();
          onClick();
        }
      }}
      className={`${baseCellClass} ${mobileSurfaceClass} p-1.5 min-h-[88px] focus-ring`}
    >
      {/* Dòng 1: Tên cung + chỉ báo THÂN / Tứ Hóa / Lưu */}
      <div className="mb-1 flex items-center justify-between gap-1 min-w-0">
        <span
          className={`ds-display text-[11px] leading-snug font-bold truncate py-[0.08em] min-w-0 ${
            nameIsMenh ? 'text-accent-fg' : 'text-ink'
          }`}
        >
          {palace.name}
        </span>

        <div className="flex items-center gap-1 flex-shrink-0">
          {palace.isBodyPalace && (
            // Cung Thân: vòng tròn vàng nhỏ chữ "T" thay nhãn "THÂN" để tên cung không bị cắt
            <span
              className="w-4 h-4 rounded-full text-[11px] leading-none font-bold bg-accent/25 text-accent-fg border border-accent/60 flex items-center justify-center flex-shrink-0"
              title="Cung Thân (chủ hậu vận)"
              aria-label="Cung Thân"
            >
              T
            </span>
          )}
          {/* Chấm Tứ Hóa phụ tinh & chấm xanh Lưu Nhật chỉ hiện ở ô compact Mobile */}
          {minorMutagenColors.slice(0, 2).map((dotC, idx) => (
            <span
              key={`m-dot-${idx}`}
              className={`w-1.5 h-1.5 rounded-full ${dotC} flex-shrink-0`}
              aria-hidden="true"
            />
          ))}
          {hasOverlay && (
            <span
              className="w-1.5 h-1.5 rounded-full bg-sky-700 flex-shrink-0"
              title="Có sao Lưu Nhật"
            />
          )}
        </div>
      </div>

      {/* Chính tinh — Mobile: tối đa 2 sao, cỡ chữ nghiêm ngặt >= 11px */}
      <div className="space-y-0.5">
        {palace.majorStars.length > 0 ? (
          palace.majorStars.slice(0, 2).map((star, i) => {
            const dotColor = star.mutagen ? mutagenDot[star.mutagen] : null;
            return (
              <div
                key={`m-major-${i}`}
                className="flex items-center gap-1 min-w-0 text-[11px] leading-tight"
              >
                {dotColor && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${dotColor} flex-shrink-0`}
                    aria-hidden="true"
                  />
                )}
                <span className="text-ink truncate py-[0.08em] min-w-0">{star.name}</span>
              </div>
            );
          })
        ) : (
          <p className="text-[11px] leading-tight text-ink-mute italic truncate py-[0.08em]">
            Vô chính diệu
          </p>
        )}
      </div>




    </div>
  );
};

export default PalaceCard;

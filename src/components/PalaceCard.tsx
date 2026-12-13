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

/** Màu chữ theo độ sáng sao */
const brightnessColor: Record<string, string> = {
  '旺': 'text-sky-400',
  '廟': 'text-emerald-400',
  '得': 'text-amber-400',
  '平': 'text-slate-400',
  '陷': 'text-red-400',
  'Miếu': 'text-emerald-400',
  'Vượng': 'text-sky-400',
  'Đắc': 'text-amber-400',
  'Bình': 'text-slate-400',
  'Hãm': 'text-red-400',
};

/** Màu chấm Tứ Hóa */
const mutagenDot: Record<string, string> = {
  'Lộc': 'bg-emerald-400',
  '禄': 'bg-emerald-400',
  'Quyền': 'bg-red-400',
  '权': 'bg-red-400',
  'Khoa': 'bg-sky-400',
  '科': 'bg-sky-400',
  'Kỵ': 'bg-orange-400',
  '忌': 'bg-orange-400',
};

/** Kiểm tra tên cung có phải cung Mệnh không */
export const isMenhCung = (name: string): boolean => {
  return name === 'Mệnh' || name.includes('命') || name === 'Mệnh Cung';
};

const StarLine: React.FC<{ star: StarData; small?: boolean }> = ({ star, small }) => {
  const dotColor = star.mutagen ? mutagenDot[star.mutagen] : null;
  const textSize = small ? 'text-xs' : 'text-sm';
  const brightnessClass = brightnessColor[star.brightness] || 'text-slate-400';

  return (
    <div className={`flex items-center gap-1 min-w-0 ${textSize} leading-normal`}>
      {dotColor && (
        <span className={`w-1.5 h-1.5 rounded-full ${dotColor} flex-shrink-0`} />
      )}
      <span className="text-slate-200 truncate min-w-0">{star.name}</span>
      {star.brightness && (
        <span className={`${brightnessClass} text-xs flex-shrink-0`}>
          {star.brightness}
        </span>
      )}
    </div>
  );
};

const PalaceCard: React.FC<PalaceCardProps> = ({
  palace,
  isActive = false,
  onClick,
  overlay,
}) => {
  const baseCellClass = isActive ? 'palace-cell-active' : 'palace-cell';
  const mobileSurfaceClass = isActive
    ? 'max-md:bg-obsidian-elevated/[0.70] max-md:border-accent max-md:ring-1 max-md:ring-accent/40 max-md:backdrop-blur-md'
    : 'max-md:bg-obsidian-card/[0.55] max-md:backdrop-blur-md';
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
      className={`${baseCellClass} ${mobileSurfaceClass} p-1.5 md:p-2.5 min-h-[88px] md:min-h-[140px] focus-ring`}
    >
      {/* Dòng 1: Tên cung + chỉ báo THÂN / Tứ Hóa / Lưu */}
      <div className="mb-1 md:mb-1.5 flex items-center md:items-baseline justify-between md:justify-start gap-1 min-w-0">
        <span
          className={`ds-display text-[11px] md:text-base leading-snug font-bold truncate py-[0.08em] min-w-0 ${
            nameIsMenh ? 'text-amber-400' : 'text-slate-200'
          }`}
        >
          {palace.name}
        </span>

        <div className="flex items-center gap-1 flex-shrink-0">
          {palace.isBodyPalace && (
            // Cung Thân: vòng tròn vàng nhỏ chữ "T" thay nhãn "THÂN" để tên cung không bị cắt
            <span
              className="w-3.5 h-3.5 md:w-4 md:h-4 rounded-full text-[9px] md:text-[10px] leading-none font-bold bg-amber-500/25 text-amber-300 border border-amber-400/60 flex items-center justify-center flex-shrink-0"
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
              className={`md:hidden w-1.5 h-1.5 rounded-full ${dotC} flex-shrink-0`}
              aria-hidden="true"
            />
          ))}
          {hasOverlay && (
            <span
              className="md:hidden w-1.5 h-1.5 rounded-full bg-sky-400 flex-shrink-0"
              title="Có sao Lưu Nhật"
            />
          )}
          <span className="hidden md:inline text-xs text-slate-500 flex-shrink-0">
            {palace.ganZhi}
          </span>
        </div>
      </div>

      {/* Chính tinh — Mobile: tối đa 2 sao, cỡ chữ nghiêm ngặt >= 11px */}
      <div className="md:hidden space-y-0.5">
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
                <span className="text-slate-100 truncate py-[0.08em] min-w-0">{star.name}</span>
              </div>
            );
          })
        ) : (
          <p className="text-[11px] leading-tight text-slate-500 italic truncate py-[0.08em]">
            Vô chính diệu
          </p>
        )}
      </div>

      {/* Chính tinh — Desktop: giữ nguyên hiển thị đầy đủ */}
      {palace.majorStars.length > 0 && (
        <div className="hidden md:block space-y-0.5 mb-1">
          {palace.majorStars.map((star, i) => (
            <StarLine key={`major-${i}`} star={star} />
          ))}
        </div>
      )}

      {/* Phụ tinh — ẩn trong ô nhỏ Mobile, xem đầy đủ ở thẻ chi tiết bên dưới */}
      {palace.minorStars.length > 0 && (
        <div className="hidden md:block mb-1">
          <p className="text-xs leading-normal text-slate-400 truncate">
            {palace.minorStars.map((s) => s.name).join(', ')}
          </p>
        </div>
      )}

      {/* Tạp diệu — ẩn trong ô nhỏ Mobile */}
      {palace.adjectiveStars.length > 0 && (
        <div className="hidden md:block">
          <p className="text-xs leading-normal text-slate-500 truncate">
            {palace.adjectiveStars.map((s) => s.name).join(', ')}
          </p>
        </div>
      )}

      {/* Sao Lưu Nhật — ẩn danh sách dài trong ô nhỏ Mobile */}
      {overlay && (overlay.stars.length > 0 || overlay.mutagens.length > 0) && (
        <div className="hidden md:block mt-auto pt-1 border-t border-sky-500/20 bg-sky-500/5 rounded -mx-1 px-1">
          <p className="text-xs text-sky-400/70 mb-0.5">Lưu</p>
          {overlay.stars.map((star, i) => (
            <StarLine key={`overlay-${i}`} star={star} small />
          ))}
          {overlay.mutagens.length > 0 && (
            <div className="flex gap-1 mt-0.5">
              {overlay.mutagens.map((m, i) => {
                // m dạng "Tham Lang Hóa Lộc" → lấy loại Hóa ở cuối chuỗi
                const kind = m.split(' ').pop() ?? '';
                const dotC = mutagenDot[kind] || 'bg-slate-400';
                return (
                  <span
                    key={i}
                    className={`w-1.5 h-1.5 rounded-full ${dotC}`}
                    title={m}
                  />
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default PalaceCard;

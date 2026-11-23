import React from 'react';
import { Heart } from 'lucide-react';
import type { PalaceData, StarData } from '../core/types';

interface PalaceCardProps {
  palace: PalaceData;
  isActive?: boolean;
  onClick?: () => void;
  onOpenSynastry?: () => void;
  overlay?: {
    stars: StarData[];
    mutagens: string[];
  };
}

/** Badge color by star brightness */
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

/** Badge color by brightness for background badges */
const brightnessBadge: Record<string, string> = {
  'Miếu': 'badge-emerald',
  'Vượng': 'badge-sky',
  'Đắc': 'badge-gold',
  'Bình': 'badge-slate',
  'Hãm': 'badge-red',
  '旺': 'badge-sky',
  '廟': 'badge-emerald',
  '得': 'badge-gold',
  '平': 'badge-slate',
  '陷': 'badge-red',
};

/** Mutagen (Tứ Hóa) dot colors */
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

/** Check if palace name is Mệnh cung */
const isMenhCung = (name: string): boolean => {
  return name === 'Mệnh' || name.includes('命') || name === 'Mệnh Cung';
};

/** Nhận diện Cung Phu Thê để hiển thị nút ngữ cảnh đối chiếu nhân duyên */
const isPhuTheCung = (name: string): boolean =>
  name === 'Phu Thê' || name.includes('Phu Thê') || name.includes('夫妻');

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
  onOpenSynastry,
  overlay,
}) => {
  const cellClass = isActive ? 'palace-cell-active' : 'palace-cell';
  const nameIsMenh = isMenhCung(palace.name);
  const nameIsPhuThe = isPhuTheCung(palace.name);

  return (
    <div className={cellClass} onClick={onClick}>
      {/* Palace Name + Nút ngữ cảnh Nhân duyên tại Cung Phu Thê */}
      <div className="mb-1.5 flex items-center justify-between gap-1.5 min-w-0">
        <div className="flex items-baseline gap-1 min-w-0">
          <span
            className={`text-base leading-snug font-bold truncate ${
              nameIsMenh
                ? 'text-amber-400'
                : nameIsPhuThe
                ? 'text-rose-300'
                : 'text-slate-200'
            }`}
          >
            {palace.name}
          </span>
          <span className="text-xs text-slate-500 flex-shrink-0">{palace.ganZhi}</span>
        </div>

        {nameIsPhuThe && onOpenSynastry && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenSynastry();
            }}
            title="So sánh nhân duyên tiền định với người thương"
            aria-label="So sánh nhân duyên tiền định với người thương"
            className="shrink-0 px-2 py-0.5 rounded-md bg-rose-500/15 hover:bg-rose-500/30 border border-rose-400/40 text-rose-200 hover:text-white text-[11px] font-semibold inline-flex items-center gap-1 transition-all focus-ring"
          >
            <Heart className="w-3 h-3 text-rose-400 fill-rose-400/40" />
            <span>Nhân duyên</span>
          </button>
        )}
      </div>

      {/* Major Stars */}
      {palace.majorStars.length > 0 && (
        <div className="space-y-0.5 mb-1">
          {palace.majorStars.map((star, i) => (
            <StarLine key={`major-${i}`} star={star} />
          ))}
        </div>
      )}

      {/* Minor Stars */}
      {palace.minorStars.length > 0 && (
        <div className="mb-1">
          <p className="text-xs leading-normal text-slate-400 truncate">
            {palace.minorStars.map((s) => s.name).join(', ')}
          </p>
        </div>
      )}

      {/* Adjective Stars */}
      {palace.adjectiveStars.length > 0 && (
        <div>
          <p className="text-xs leading-normal text-slate-500 truncate">
            {palace.adjectiveStars.map((s) => s.name).join(', ')}
          </p>
        </div>
      )}

      {/* Overlay Section */}
      {overlay && (overlay.stars.length > 0 || overlay.mutagens.length > 0) && (
        <div className="mt-auto pt-1 border-t border-sky-500/20 bg-sky-500/5 rounded -mx-1 px-1">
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

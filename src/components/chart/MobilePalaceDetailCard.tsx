import React from 'react';
import { Compass } from 'lucide-react';
import type { PalaceData, StarData } from '../../core/types';
import { isMenhCung } from '../PalaceCard';

export interface MobilePalaceDetailCardProps {
  palace: PalaceData;
  profileName: string;
  overlay?: {
    stars: StarData[];
    mutagens: string[];
  };
  overlayDateLabel?: string;
  getStarDesc: (name: string) => string | null;
}

/** Chuẩn hoá nhãn độ sáng sao sang tiếng Việt để hiển thị đồng nhất */
const normalizeBrightnessLabel = (raw: string): string => {
  switch (raw) {
    case '廟':
      return 'Miếu';
    case '旺':
      return 'Vượng';
    case '得':
      return 'Đắc';
    case '平':
      return 'Bình';
    case '陷':
      return 'Hãm';
    default:
      return raw;
  }
};

/** Lớp badge nền theo độ sáng sao */
const brightnessBadgeClass: Record<string, string> = {
  'Miếu': 'badge-emerald',
  'Vượng': 'badge-sky',
  'Đắc': 'badge-gold',
  'Bình': 'badge-slate',
  'Hãm': 'badge-red',
};

/** Chuẩn hoá nhãn Tứ Hóa sang tiếng Việt */
const normalizeMutagenLabel = (raw: string): string => {
  switch (raw) {
    case '禄':
      return 'Lộc';
    case '权':
      return 'Quyền';
    case '科':
      return 'Khoa';
    case '忌':
      return 'Kỵ';
    default:
      return raw;
  }
};

/** Lớp pill theo loại Tứ Hóa */
const mutagenPillClass: Record<string, string> = {
  'Lộc': 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
  'Quyền': 'bg-red-500/20 text-red-300 border-red-400/40',
  'Khoa': 'bg-sky-500/20 text-sky-300 border-sky-400/40',
  'Kỵ': 'bg-orange-500/20 text-orange-300 border-orange-400/40',
};

/** Màu chữ gọn cho độ sáng trên pill Phụ tinh */
const brightnessTextClass: Record<string, string> = {
  'Miếu': 'text-emerald-400',
  'Vượng': 'text-sky-400',
  'Đắc': 'text-amber-400',
  'Bình': 'text-slate-400',
  'Hãm': 'text-red-400',
};

/**
 * Thẻ chi tiết cung đang chọn đặt ngay dưới lưới 4×4 trên Mobile (Màn 4B).
 * Hiển thị đầy đủ Chính tinh (kèm từ điển), Phụ tinh, Tạp diệu và Sao Lưu Nhật với cỡ chữ >= 11px.
 */
const MobilePalaceDetailCard: React.FC<MobilePalaceDetailCardProps> = ({
  palace,
  profileName,
  overlay,
  overlayDateLabel,
  getStarDesc,
}) => {
  const menh = isMenhCung(palace.name);
  const hasOverlay = Boolean(overlay && (overlay.stars.length > 0 || overlay.mutagens.length > 0));

  return (
    <section
      aria-label={`Chi tiết cung ${palace.name} của ${profileName}`}
      className="md:hidden rounded-[18px] bg-obsidian-elevated/[0.94] backdrop-blur-xl border border-slate-700/70 border-t-[3px] border-t-accent p-4 space-y-3 shadow-xl"
    >
      {/* Header: Cung đang chọn + THÂN + Can Chi cung */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-700/60">
        <div className="flex items-center gap-2 min-w-0">
          <Compass
            className="w-4 h-4 text-accent-fg shrink-0"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <h3 className="text-sm font-bold text-slate-100 truncate py-[0.08em]">
            <span>Cung đang chọn: </span>
            <span className={menh ? 'text-amber-300' : 'text-accent-fg'}>{palace.name}</span>
          </h3>
          {palace.isBodyPalace && (
            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-300 border border-amber-400/50 shrink-0">
              THÂN
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="px-2.5 py-0.5 rounded-full text-xs font-medium text-slate-200 bg-obsidian-rail/90 border border-slate-700/70">
            {palace.ganZhi}
          </span>
          {palace.decadalAge && (
            <span className="px-2 py-0.5 rounded-full text-[11px] text-slate-300 bg-obsidian-rail/70 border border-slate-700/60 num-tabular">
              Đại vận {palace.decadalAge}
            </span>
          )}
        </div>
      </div>

      {/* Nhóm Chính tinh (13px–14px + độ sáng + Tứ Hóa + giải nghĩa từ điển) */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-slate-400">Chính tinh</p>
        {palace.majorStars.length === 0 ? (
          <div className="rounded-xl bg-obsidian-card/80 border border-slate-700/50 px-3.5 py-2.5">
            <p className="text-[13px] text-slate-300 italic leading-relaxed">
              Vô chính diệu — cung không có chính tinh tọa thủ, khi luận giải cần xét chính tinh
              cung xung chiếu và tam hợp.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {palace.majorStars.map((star, idx) => {
              const bright = star.brightness ? normalizeBrightnessLabel(star.brightness) : '';
              const badgeCls = brightnessBadgeClass[bright] || 'badge-slate';
              const mutagen = star.mutagen ? normalizeMutagenLabel(star.mutagen) : '';
              const mutagenCls =
                mutagenPillClass[mutagen] || 'bg-amber-500/20 text-amber-300 border-amber-400/40';
              const desc = getStarDesc(star.name);

              return (
                <div
                  key={`major-detail-${idx}`}
                  className="rounded-xl bg-obsidian-card/85 border border-slate-700/55 px-3.5 py-2.5 space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-sm font-semibold text-white">{star.name}</span>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {bright && <span className={badgeCls}>{bright}</span>}
                      {mutagen && (
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold border ${mutagenCls}`}
                        >
                          Hóa {mutagen}
                        </span>
                      )}
                    </div>
                  </div>
                  {desc && (
                    <p className="text-[13px] text-slate-300 leading-relaxed">{desc}</p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Nhóm Phụ tinh */}
      {palace.minorStars.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-slate-400">Phụ tinh</p>
          <div className="flex flex-wrap gap-1.5">
            {palace.minorStars.map((star, idx) => {
              const bright = star.brightness ? normalizeBrightnessLabel(star.brightness) : '';
              const brightCls = brightnessTextClass[bright] || 'text-slate-400';
              const mutagen = star.mutagen ? normalizeMutagenLabel(star.mutagen) : '';
              const mutagenCls =
                mutagenPillClass[mutagen] || 'bg-amber-500/20 text-amber-300 border-amber-400/40';

              return (
                <span
                  key={`minor-detail-${idx}`}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-obsidian-rail/85 border border-slate-700/60 text-xs text-slate-200"
                >
                  <span>{star.name}</span>
                  {bright && (
                    <span className={`text-[11px] font-medium ${brightCls}`}>{bright}</span>
                  )}
                  {mutagen && (
                    <span
                      className={`px-1.5 py-0 rounded text-[11px] font-bold border ${mutagenCls}`}
                    >
                      Hóa {mutagen}
                    </span>
                  )}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* Nhóm Tạp diệu */}
      {palace.adjectiveStars.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-slate-400">Tạp diệu</p>
          <div className="flex flex-wrap gap-1.5">
            {palace.adjectiveStars.map((star, idx) => (
              <span
                key={`adj-detail-${idx}`}
                className="inline-flex items-center px-2.5 py-1 rounded-lg bg-obsidian-card/70 border border-slate-700/50 text-xs text-slate-300"
              >
                {star.name}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Khối Sao Lưu Nhật (chỉ hiện khi bật chế độ Lưu Nhật và cung có sao lưu / tứ hóa lưu) */}
      {hasOverlay && overlay && (
        <div className="pt-2.5 border-t border-sky-500/25 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-sky-400">Sao Lưu Nhật</span>
            {overlayDateLabel && (
              <span className="text-[11px] text-sky-300/85 num-tabular">{overlayDateLabel}</span>
            )}
          </div>

          {overlay.mutagens.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {overlay.mutagens.map((m, idx) => (
                <span
                  key={`ov-mut-${idx}`}
                  className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-500/15 text-sky-200 border border-sky-400/35"
                >
                  {m}
                </span>
              ))}
            </div>
          )}

          {overlay.stars.length > 0 && (
            <div className="space-y-1.5">
              {overlay.stars.map((star, idx) => {
                const bright = star.brightness ? normalizeBrightnessLabel(star.brightness) : '';
                const desc = getStarDesc(star.name);
                return (
                  <div
                    key={`ov-star-${idx}`}
                    className="rounded-xl bg-sky-500/10 border border-sky-500/25 px-3 py-2 space-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-medium text-sky-200">{star.name}</span>
                      {bright && <span className="text-xs text-slate-300">{bright}</span>}
                    </div>
                    {desc && (
                      <p className="text-xs text-slate-300 leading-relaxed">{desc}</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
};

export default MobilePalaceDetailCard;

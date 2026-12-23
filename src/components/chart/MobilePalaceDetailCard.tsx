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
  'Lộc': 'bg-emerald-600/20 text-emerald-700 border-emerald-600/40',
  'Quyền': 'bg-red-600/20 text-red-700 border-red-600/40',
  'Khoa': 'bg-sky-600/20 text-sky-700 border-sky-600/40',
  'Kỵ': 'bg-orange-600/20 text-orange-700 border-orange-600/40',
};

/** Màu chữ gọn cho độ sáng trên pill Phụ tinh */
const brightnessTextClass: Record<string, string> = {
  'Miếu': 'text-emerald-700',
  'Vượng': 'text-sky-700',
  'Đắc': 'text-accent-fg',
  'Bình': 'text-ink-soft',
  'Hãm': 'text-red-700',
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
      className="md:hidden rounded-[18px] bg-paper-raised/[0.94] backdrop-blur-xl border border-line/70 border-t-[3px] border-t-accent p-4 space-y-3 shadow-xl"
    >
      {/* Header: Cung đang chọn + THÂN + Can Chi cung */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-line/60">
        <div className="flex items-center gap-2 min-w-0">
          <Compass
            className="w-4 h-4 text-accent-fg shrink-0"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <h3 className="text-sm font-bold text-ink truncate py-[0.08em]">
            <span>Cung đang chọn: </span>
            <span className={menh ? 'text-accent-fg' : 'text-accent-fg'}>{palace.name}</span>
          </h3>
          {palace.isBodyPalace && (
            <span className="px-2 py-0.5 rounded-full text-[11px] max-md:text-[12px] font-bold bg-accent/20 text-accent-fg border border-accent/50 shrink-0">
              THÂN
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="px-2.5 py-0.5 rounded-full text-xs font-medium text-ink bg-paper-rail/90 border border-line/70">
            {palace.ganZhi}
          </span>
          {palace.decadalAge && (
            <span className="px-2 py-0.5 rounded-full text-[11px] max-md:text-[12px] text-ink-soft bg-paper-rail/70 border border-line/60 num-tabular">
              Đại vận {palace.decadalAge.join('–')}
            </span>
          )}
        </div>
      </div>

      {/* Nhóm Chính tinh (13px–14px + độ sáng + Tứ Hóa + giải nghĩa từ điển) */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-ink-soft">Chính tinh</p>
        {palace.majorStars.length === 0 ? (
          <div className="rounded-xl bg-paper-card/80 border border-line/50 px-3.5 py-2.5">
            <p className="text-[13px] max-md:text-[14px] text-ink-soft italic leading-relaxed">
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
                mutagenPillClass[mutagen] || 'bg-accent/20 text-accent-fg border-accent/40';
              const desc = getStarDesc(star.name);

              return (
                <div
                  key={`major-detail-${idx}`}
                  className="rounded-xl bg-paper-card/85 border border-line/55 px-3.5 py-2.5 space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-sm font-semibold text-ink">{star.name}</span>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {bright && <span className={badgeCls}>{bright}</span>}
                      {mutagen && (
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] max-md:text-[12px] font-bold border ${mutagenCls}`}
                        >
                          Hóa {mutagen}
                        </span>
                      )}
                    </div>
                  </div>
                  {desc && (
                    <p className="text-[13px] max-md:text-[14px] text-ink-soft leading-relaxed">{desc}</p>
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
          <p className="text-xs font-semibold text-ink-soft">Phụ tinh</p>
          <div className="flex flex-wrap gap-1.5">
            {palace.minorStars.map((star, idx) => {
              const bright = star.brightness ? normalizeBrightnessLabel(star.brightness) : '';
              const brightCls = brightnessTextClass[bright] || 'text-ink-soft';
              const mutagen = star.mutagen ? normalizeMutagenLabel(star.mutagen) : '';
              const mutagenCls =
                mutagenPillClass[mutagen] || 'bg-accent/20 text-accent-fg border-accent/40';

              return (
                <span
                  key={`minor-detail-${idx}`}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-paper-rail/85 border border-line/60 text-xs text-ink"
                >
                  <span>{star.name}</span>
                  {bright && (
                    <span className={`text-[11px] max-md:text-[12px] font-medium ${brightCls}`}>{bright}</span>
                  )}
                  {mutagen && (
                    <span
                      className={`px-1.5 py-0 rounded text-[11px] max-md:text-[12px] font-bold border ${mutagenCls}`}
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
          <p className="text-xs font-semibold text-ink-soft">Tạp diệu</p>
          <div className="flex flex-wrap gap-1.5">
            {palace.adjectiveStars.map((star, idx) => (
              <span
                key={`adj-detail-${idx}`}
                className="inline-flex items-center px-2.5 py-1 rounded-lg bg-paper-card/70 border border-line/50 text-xs text-ink-soft"
              >
                {star.name}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Khối Sao Lưu Nhật (chỉ hiện khi bật chế độ Lưu Nhật và cung có sao lưu / tứ hóa lưu) */}
      {hasOverlay && overlay && (
        <div className="pt-2.5 border-t border-sky-600/25 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-sky-700">Sao Lưu Nhật</span>
            {overlayDateLabel && (
              <span className="text-[11px] max-md:text-[12px] text-sky-700/85 num-tabular">{overlayDateLabel}</span>
            )}
          </div>

          {overlay.mutagens.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {overlay.mutagens.map((m, idx) => (
                <span
                  key={`ov-mut-${idx}`}
                  className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] max-md:text-[12px] font-semibold bg-sky-600/15 text-sky-700 border border-sky-600/35"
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
                    className="rounded-xl bg-sky-600/10 border border-sky-600/25 px-3 py-2 space-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] max-md:text-[14px] font-medium text-sky-700">{star.name}</span>
                      {bright && <span className="text-xs text-ink-soft">{bright}</span>}
                    </div>
                    {desc && (
                      <p className="text-xs text-ink-soft leading-relaxed">{desc}</p>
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

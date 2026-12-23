// ============================================================================
// chart/ThienBanCard.tsx — Ô Thiên Bàn 2×2 giữa lưới: tên, ngày sinh, Mệnh/Thân/Cục, nút Hỏi Đại Sư
// ============================================================================
import React from 'react';
import { Sparkles } from 'lucide-react';
import type { NatalChart, PersonProfile } from '../../core/types';

interface ThienBanCardProps {
  profile: PersonProfile;
  chart: NatalChart;
  /** Ngày Lưu Nhật đang phủ (không truyền khi xem Tiên Thiên) */
  overlayDateLabel?: string;
  onOpenMasterChat: () => void;
}

const ThienBanCard: React.FC<ThienBanCardProps> = ({ profile, chart, overlayDateLabel, onOpenMasterChat }) => (
  <div className="col-span-2 row-span-2 min-w-0 min-h-0 overflow-hidden bg-paper-rail/60 md:bg-paper-rail/50 backdrop-blur-md border border-accent/45 md:border-line/40 rounded-xl p-2 md:p-5 flex flex-col items-center justify-center text-center leading-snug md:leading-relaxed shadow-[inset_0_1px_0_0_rgba(255,255,255,0.03)]">
    <div className="hidden md:block text-3xl mb-1.5">{profile.avatar}</div>
    <h3 className="ds-display text-xs md:text-xl font-bold text-accent-fg truncate py-[0.08em] max-w-full">
      {profile.name}
    </h3>
    <p className="text-[12px] md:text-sm text-ink-soft mt-0.5 md:mt-1 num-tabular truncate py-[0.08em] max-w-full">
      <span className="hidden md:inline">Sinh: </span>
      {chart.solarDate}
    </p>
    <p className="hidden md:block text-sm text-ink-soft">Âm: {chart.lunarDate}</p>

    {/* Tóm tắt Mệnh / Thân / Cục gọn cho Mobile 320px–390px, đầy đủ trên Desktop */}
    <div className="md:hidden mt-1 space-y-0.5 text-center max-w-full">
      <p className="text-[11px] max-md:text-[12px] truncate py-[0.08em]">
        <span className="text-ink-soft">Mệnh:</span>{' '}
        <span className="text-accent-fg font-medium">{chart.soul}</span>
      </p>
      <p className="text-[11px] max-md:text-[12px] text-sky-700 truncate py-[0.08em]">{chart.fiveElement}</p>
    </div>

    <div className="hidden md:block mt-3 space-y-1 text-center">
      <p className="text-sm">
        <span className="text-ink-soft">Mệnh:</span>{' '}
        <span className="text-accent-fg font-medium">{chart.soul}</span>
      </p>
      <p className="text-sm">
        <span className="text-ink-soft">Thân:</span>{' '}
        <span className="text-ink">{chart.body}</span>
      </p>
      <p className="text-sm">
        <span className="text-ink-soft">Ngũ hành cục:</span>{' '}
        <span className="text-sky-700">{chart.fiveElement}</span>
      </p>
    </div>

    {overlayDateLabel && (
      <div className="mt-1 md:mt-2.5 pt-1 md:pt-2 border-t border-line/40 text-center max-w-full">
        <p className="text-[12px] md:text-xs text-sky-700 num-tabular truncate py-[0.08em]">
          <span className="hidden md:inline">Lưu Nhật: </span>
          {overlayDateLabel}
        </p>
      </div>
    )}

    <button
      type="button"
      onClick={onOpenMasterChat}
      className="mt-1.5 md:mt-3 min-h-[44px] md:min-h-0 px-2.5 md:px-3 py-1 md:py-1.5 rounded-lg bg-accent/15 hover:bg-accent/25 border border-accent/40 text-accent-fg text-[12px] md:text-xs font-semibold transition-all inline-flex items-center justify-center gap-1 md:gap-1.5 max-w-full focus-ring"
    >
      <Sparkles className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
      <span className="md:hidden truncate py-[0.08em]">Hỏi Đại Sư AI</span>
      <span className="hidden md:inline">Hỏi Đại Sư Tử Vi AI</span>
    </button>
  </div>
);

export default ThienBanCard;

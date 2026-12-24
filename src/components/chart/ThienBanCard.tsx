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
  <div className="col-span-2 row-span-2 min-w-0 min-h-0 overflow-hidden bg-paper-rail/60 backdrop-blur-md border border-accent/45 rounded-xl p-2 flex flex-col items-center justify-center text-center leading-snug shadow-[inset_0_1px_0_0_rgba(255,255,255,0.03)]">
    <h3 className="ds-display text-[18px] leading-6 font-bold text-accent-fg line-clamp-2 break-words max-w-full">
      {profile.name}
    </h3>
    <p className="text-[12px] text-ink-soft mt-0.5 num-tabular truncate py-[0.08em] max-w-full">
      {chart.solarDate}
    </p>

    {/* Tóm tắt Mệnh / Cục, vừa màn 320px–390px */}
    <div className="mt-1 space-y-0.5 text-center max-w-full">
      <p className="truncate py-[0.08em] text-[12px]">
        <span className="text-ink-soft">Mệnh:</span>{' '}
        <span className="text-accent-fg font-medium">{chart.soul}</span>
      </p>
      <p className="text-sky-700 truncate py-[0.08em] text-[12px]">{chart.fiveElement}</p>
    </div>


    {overlayDateLabel && (
      <div className="mt-1 pt-1 border-t border-line/40 text-center max-w-full">
        <p className="text-[12px] text-sky-700 num-tabular truncate py-[0.08em]">
          {overlayDateLabel}
        </p>
      </div>
    )}

    <button
      type="button"
      onClick={onOpenMasterChat}
      className="mt-1.5 min-h-[44px] px-2.5 py-1 rounded-lg bg-accent/15 hover:bg-accent/25 border border-accent/40 text-accent-fg text-[12px] font-semibold transition-all inline-flex items-center justify-center gap-1 max-w-full focus-ring"
    >
      <Sparkles className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
      <span className="truncate py-[0.08em]">Hỏi Đại Sư AI</span>
    </button>
  </div>
);

export default ThienBanCard;

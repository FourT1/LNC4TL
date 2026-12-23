// ============================================================================
// chart/ChartModeBar.tsx — Chuyển Tiên Thiên / Lưu Nhật và chọn ngày phủ sao lưu
// ============================================================================
import React from 'react';
import { formatIsoDate } from '../../core/date_utils';
import { HighlightPill } from '../vendor/animate-ui/HighlightPill';
import type { OverlayMode } from './chart_helpers';

interface ChartModeBarProps {
  overlayMode: OverlayMode;
  overlayDate: Date;
  onModeChange: (mode: OverlayMode) => void;
  onDateChange: (date: Date) => void;
}

const ChartModeBar: React.FC<ChartModeBarProps> = ({
  overlayMode,
  overlayDate,
  onModeChange,
  onDateChange,
}) => (
  <div className="flex items-center justify-between flex-wrap gap-2.5 md:gap-3">
    <p className="hidden md:block text-xs text-ink-soft">
      Chạm vào cung bất kỳ trên Tinh Bàn 12 cung để xem chi tiết chính tinh, phụ tinh &amp; Tứ
      Hóa.
    </p>
    <div className="flex items-center gap-2 flex-wrap">
      <div className="flex gap-1 p-1 rounded-lg bg-paper-rail border border-line">
        <button
          type="button"
          onClick={() => onModeChange('natal')}
          className={`relative min-h-[34px] md:min-h-0 px-3.5 md:px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-all focus-ring ${
            overlayMode === 'natal'
              ? 'text-accent-fg border border-transparent'
              : 'text-ink-soft hover:text-ink border border-transparent'
          }`}
        >
          {overlayMode === 'natal' && (
            <HighlightPill
              group="overlay-mode"
              className="rounded-md bg-accent/20 border border-accent/40"
            />
          )}
          <span className="relative z-10">Tiên Thiên</span>
        </button>
        <button
          type="button"
          onClick={() => onModeChange('daily')}
          className={`relative min-h-[34px] md:min-h-0 px-3.5 md:px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-all focus-ring ${
            overlayMode === 'daily'
              ? 'text-sky-700 border border-transparent'
              : 'text-ink-soft hover:text-ink border border-transparent'
          }`}
        >
          {overlayMode === 'daily' && (
            <HighlightPill
              group="overlay-mode"
              className="rounded-md bg-sky-600/20 border border-sky-600/40"
            />
          )}
          <span className="relative z-10">Lưu Nhật</span>
        </button>
      </div>

      {overlayMode === 'daily' && (
        <input
          type="date"
          value={formatIsoDate(overlayDate)}
          onChange={(e) => {
            if (e.target.value) {
              onDateChange(new Date(`${e.target.value}T00:00:00`));
            }
          }}
          className="input-field w-auto min-h-[40px] md:min-h-0 text-base md:text-xs py-1.5 px-2.5 num-tabular"
        />
      )}
    </div>
  </div>
);

export default ChartModeBar;

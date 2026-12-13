// ============================================================================
// theme/ChartBackdropPicker.tsx — chọn nền cho Lịch tháng & Tinh Bàn trong
// Hồ Sơ → Giao diện (thay nút ✦). 3 thẻ có ô xem trước; Galaxy mờ khi máy
// không có WebGL2. Đổi xong có hiệu lực ngay (qua sự kiện của chartBackdrop.ts).
// ============================================================================
import React from 'react';
import { Check } from 'lucide-react';
import {
  CHART_BACKDROP_LABEL,
  setChartBackdrop,
  supportsWebGL2,
  useChartBackdrop,
  type ChartBackdrop,
} from './chartBackdrop';

/** Ô xem trước nhỏ mô phỏng từng nền (CSS thuần, không tải ảnh). */
const PREVIEW: Record<ChartBackdrop, React.CSSProperties> = {
  month: { background: 'linear-gradient(160deg, #3b5568 0%, #8a6a3a 55%, #2b2118 100%)' },
  galaxy: {
    background:
      'radial-gradient(circle at 30% 35%, #fff 0 1px, transparent 1.5px), radial-gradient(circle at 70% 60%, #c7d2fe 0 1px, transparent 1.5px), radial-gradient(circle at 55% 25%, #fff 0 0.8px, transparent 1.3px), radial-gradient(ellipse at 50% 60%, #312e81 0%, #0b1022 75%)',
  },
  drum: {
    background:
      'radial-gradient(circle at 50% 60%, transparent 0 30%, rgba(245,158,11,0.75) 31% 33%, transparent 34% 46%, rgba(245,158,11,0.5) 47% 48%, transparent 49%), radial-gradient(ellipse at 50% 58%, #2a1608 0%, #0b0705 80%)',
  },
};

const ORDER: ChartBackdrop[] = ['month', 'galaxy', 'drum'];

const ChartBackdropPicker: React.FC = () => {
  const [mode] = useChartBackdrop();
  const hasGL = supportsWebGL2();
  return (
    <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Nền Lịch & Tinh Bàn">
      {ORDER.map((m) => {
        const disabled = m === 'galaxy' && !hasGL;
        const active = mode === m;
        return (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled}
            onClick={() => setChartBackdrop(m)}
            title={disabled ? 'Máy không hỗ trợ WebGL2' : CHART_BACKDROP_LABEL[m]}
            className={`relative min-w-0 rounded-lg border p-1.5 text-left transition-all focus-ring ${
              active
                ? 'border-amber-400/70 bg-amber-500/10'
                : 'border-slate-800 bg-obsidian-rail hover:border-slate-600'
            } ${disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
          >
            <div className="h-12 rounded-md border border-white/5" style={PREVIEW[m]} aria-hidden="true" />
            {/* Dấu ✓ nằm trên ô xem trước để tên nền không bị cắt ở màn hẹp (~345px) */}
            {active && (
              <span className="absolute top-2 right-2 w-4 h-4 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center">
                <Check className="w-3 h-3" strokeWidth={2.5} />
              </span>
            )}
            <p className="mt-1.5 text-[11px] min-[380px]:text-xs font-semibold text-slate-200 leading-tight whitespace-nowrap">
              {CHART_BACKDROP_LABEL[m]}
            </p>
            {disabled && <p className="text-[10px] text-slate-500 leading-tight">Máy không hỗ trợ</p>}
          </button>
        );
      })}
    </div>
  );
};

export default ChartBackdropPicker;

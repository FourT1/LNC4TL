// ============================================================================
// daily/NghiKyCard.tsx — Hai thẻ Nghi / Kỵ; mobile hiện tối đa NGHI_KY_LIMIT nhãn, bấm "+N" để xem hết
// ============================================================================
import React from 'react';
import { AlertTriangle, BookOpen } from 'lucide-react';
import type { LunarDateInfo } from '../../core/types';
import { NGHI_KY_LIMIT } from './daily_helpers';

interface NghiKyCardProps {
  lunarInfo: LunarDateInfo;
  yiAll: boolean;
  jiAll: boolean;
  onToggleYi: () => void;
  onToggleJi: () => void;
}

const NghiKyCard: React.FC<NghiKyCardProps> = ({ lunarInfo, yiAll, jiAll, onToggleYi, onToggleJi }) => (
  <div className="grid grid-cols-1 md:grid-cols-[repeat(2,minmax(0,1fr))] gap-2.5 md:gap-4 min-w-0">
    <div className="card-glass max-md:rounded-[16px] max-md:p-3">
      <h4 className="text-sm font-bold text-emerald-700 mb-2 flex items-center gap-1.5">
        <BookOpen className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} /> Nghi
      </h4>
      <div className="flex flex-wrap gap-1.5 min-w-0">
        {lunarInfo.yiList.length > 0 ? (
          <>
            {lunarInfo.yiList.map((yi, i) => (
              <span
                key={i}
                className={`badge-emerald max-md:whitespace-normal max-md:break-words max-w-full ${
                  !yiAll && i >= NGHI_KY_LIMIT ? 'max-md:hidden' : ''
                }`}
              >
                {yi}
              </span>
            ))}
            {lunarInfo.yiList.length > NGHI_KY_LIMIT && (
              <button
                type="button"
                onClick={onToggleYi}
                className="md:hidden tap-44 badge-emerald !bg-transparent border-dashed focus-ring"
              >
                {yiAll ? 'Thu gọn' : `+${lunarInfo.yiList.length - NGHI_KY_LIMIT}`}
              </button>
            )}
          </>
        ) : (
          <span className="text-sm text-ink-mute">Không có</span>
        )}
      </div>
    </div>

    <div className="card-glass max-md:rounded-[16px] max-md:p-3">
      <h4 className="text-sm font-bold text-red-700 mb-2 flex items-center gap-1.5">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} /> Kỵ
      </h4>
      <div className="flex flex-wrap gap-1.5 min-w-0">
        {lunarInfo.jiList.length > 0 ? (
          <>
            {lunarInfo.jiList.map((ji, i) => (
              <span
                key={i}
                className={`badge-red max-md:whitespace-normal max-md:break-words max-w-full ${
                  !jiAll && i >= NGHI_KY_LIMIT ? 'max-md:hidden' : ''
                }`}
              >
                {ji}
              </span>
            ))}
            {lunarInfo.jiList.length > NGHI_KY_LIMIT && (
              <button
                type="button"
                onClick={onToggleJi}
                className="md:hidden tap-44 badge-red !bg-transparent border-dashed focus-ring"
              >
                {jiAll ? 'Thu gọn' : `+${lunarInfo.jiList.length - NGHI_KY_LIMIT}`}
              </button>
            )}
          </>
        ) : (
          <span className="text-sm text-ink-mute">Không có</span>
        )}
      </div>
    </div>
  </div>
);

export default NghiKyCard;

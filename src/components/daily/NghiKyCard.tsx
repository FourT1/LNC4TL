// ============================================================================
// daily/NghiKyCard.tsx — Hai thẻ Nghi / Kỵ đầy đủ trên Windows
// ============================================================================
import React from 'react';
import { AlertTriangle, BookOpen } from 'lucide-react';
import type { LunarDateInfo } from '../../core/types';

const NghiKyCard: React.FC<{ lunarInfo: LunarDateInfo }> = ({ lunarInfo }) => (
  <div className="grid grid-cols-1 md:grid-cols-[repeat(2,minmax(0,1fr))] gap-2.5 md:gap-4 min-w-0">
    <div className="card-glass">
      <h4 className="text-sm font-bold text-emerald-700 mb-2 flex items-center gap-1.5">
        <BookOpen className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} /> Nghi
      </h4>
      <div className="flex flex-wrap gap-1.5 min-w-0">
        {lunarInfo.yiList.length > 0 ? (
          lunarInfo.yiList.map((yi, i) => (
            <span key={i} className="badge-emerald max-w-full">
              {yi}
            </span>
          ))
        ) : (
          <span className="text-sm text-ink-mute">Không có</span>
        )}
      </div>
    </div>

    <div className="card-glass">
      <h4 className="text-sm font-bold text-red-700 mb-2 flex items-center gap-1.5">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} /> Kỵ
      </h4>
      <div className="flex flex-wrap gap-1.5 min-w-0">
        {lunarInfo.jiList.length > 0 ? (
          lunarInfo.jiList.map((ji, i) => (
            <span key={i} className="badge-red max-w-full">
              {ji}
            </span>
          ))
        ) : (
          <span className="text-sm text-ink-mute">Không có</span>
        )}
      </div>
    </div>
  </div>
);

export default NghiKyCard;

import React from 'react';
import { Compass, Heart, ArrowLeft } from 'lucide-react';
import type { ChartSubView, PersonId } from '../core/types';
import Tab4_FullChart from './Tab4_FullChart';
import Tab2_CoupleSynastry from './Tab2_CoupleSynastry';

interface DestinyHubViewProps {
  subView: ChartSubView;
  onSubViewChange: (sub: ChartSubView) => void;
  selectedPeople: PersonId[];
  selectedDate: Date;
  onSelectBothPeople: () => void;
}

/**
 * Phân hệ gộp Tinh Bàn 12 Cung (Tổng thể lá số) -> Duyên Phận (Đối chiếu cặp đôi).
 * Người dùng có thể đi thẳng từ nút ngữ cảnh "Nhân duyên" trên Cung Phu Thê sang Duyên Phận.
 */
const DestinyHubView: React.FC<DestinyHubViewProps> = ({
  subView,
  onSubViewChange,
  selectedPeople,
  selectedDate,
  onSelectBothPeople,
}) => {
  return (
    <div className="w-full min-w-0">
      {/* Thanh chuyển cấp độ Tổng thể (Tinh Bàn) <-> Chi tiết (Duyên Phận) */}
      <div className="w-full max-w-7xl mx-auto px-5 pt-4 flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0e1118] border border-slate-800"
          role="tablist"
          aria-label="Chế độ xem Tinh Bàn và Duyên Phận"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'natal'}
            onClick={() => onSubViewChange('natal')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all focus-ring ${
              subView === 'natal'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Tinh Bàn 12 Cung</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subView === 'synastry'}
            onClick={() => onSubViewChange('synastry')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all focus-ring ${
              subView === 'synastry'
                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            <Heart className="w-3.5 h-3.5" />
            <span>Duyên Phận</span>
          </button>
        </div>

        <div className="flex items-center gap-3">
          {subView === 'natal' ? (
            <span className="hidden lg:inline text-xs text-slate-400">
              Bấm nút <strong className="text-rose-300 font-semibold">Nhân duyên</strong> tại Cung Phu Thê để đối chiếu cặp đôi
            </span>
          ) : (
            <button
              type="button"
              onClick={() => onSubViewChange('natal')}
              className="px-3 py-1.5 rounded-lg bg-[#131722] hover:bg-[#191f2e] border border-slate-700/70 text-slate-200 hover:text-amber-300 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors focus-ring"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Quay lại Tinh Bàn</span>
            </button>
          )}
        </div>
      </div>

      {subView === 'natal' ? (
        <Tab4_FullChart
          selectedPeople={selectedPeople}
          selectedDate={selectedDate}
          onOpenSynastry={() => onSubViewChange('synastry')}
          embedded
        />
      ) : (
        <Tab2_CoupleSynastry
          selectedPeople={selectedPeople}
          onBackToChart={() => onSubViewChange('natal')}
          onSelectBothPeople={onSelectBothPeople}
          embedded
        />
      )}
    </div>
  );
};

export default DestinyHubView;

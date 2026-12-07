import React from 'react';
import { Compass } from 'lucide-react';
import type {
  ChartSubView,
  PersonProfile,
  ProfileRequirementLevel,
} from '../core/types';
import Tab4_FullChart from './Tab4_FullChart';

export interface DestinyHubViewProps {
  subView: ChartSubView;
  onSubViewChange: (sub: ChartSubView) => void;
  selectedDate: Date;
  profile: PersonProfile;
  onRequireProfile?: (
    featureName: string,
    level: ProfileRequirementLevel,
    onReady: () => void
  ) => void;
}

/**
 * Phân hệ Tinh Bàn 12 Cung & Luận Giải Lá Số Tử Vi cá nhân.
 */
const DestinyHubView: React.FC<DestinyHubViewProps> = ({
  subView,
  onSubViewChange,
  selectedDate,
  profile,
  onRequireProfile,
}) => {
  return (
    <div className="w-full min-w-0">
      {/* Thanh chế độ xem Tinh Bàn */}
      <div className="w-full max-w-7xl mx-auto px-5 pt-4 flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0e1118] border border-slate-800"
          role="tablist"
          aria-label="Chế độ xem Tinh Bàn"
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
        </div>
      </div>

      <Tab4_FullChart
        profile={profile}
        selectedDate={selectedDate}
        onRequireProfile={onRequireProfile}
        embedded
      />
    </div>
  );
};

export default DestinyHubView;

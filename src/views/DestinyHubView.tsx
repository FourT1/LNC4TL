import React from 'react';
import { Compass } from 'lucide-react';
import type {
  ChartSubView,
  PersonProfile,
  ProfileRequirementLevel,
} from '../core/types';
import Tab4_FullChart from './Tab4_FullChart';
import { useChartBackdrop } from '../components/theme/chartBackdrop';
import { SplittingText } from '../components/vendor/animate-ui/SplittingText';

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
  // DEMO Trống đồng: bật font Việt + chuyển động Animate UI cho cả phân hệ Tinh Bàn
  const [chartBackdrop] = useChartBackdrop();
  const dongSon = chartBackdrop === 'drum';
  return (
    <div className="w-full min-w-0" data-chart-theme={dongSon ? 'dongson' : undefined}>
      {/* Thanh chế độ xem Tinh Bàn — mobile ẩn (chỉ 1 lựa chọn, trùng tiêu đề thanh trên) */}
      <div className="hidden md:flex w-full max-w-7xl mx-auto px-5 pt-4 flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-obsidian-rail border border-slate-800"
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
                ? 'bg-accent/20 text-accent-fg border border-accent/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            {dongSon ? (
              // Tiêu đề hiện lần lượt từng chữ khi mở tab (Animate UI · splitting)
              <SplittingText
                text="Tinh Bàn 12 Cung"
                className="ds-display text-sm"
                initial={{ y: 10, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.45, ease: 'easeOut' }}
                stagger={0.04}
              />
            ) : (
              <span>Tinh Bàn 12 Cung</span>
            )}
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

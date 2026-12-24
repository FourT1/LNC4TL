import React from 'react';
import type { PersonProfile, ProfileRequirementLevel } from '../core/types';
import Tab4_FullChart from './Tab4_FullChart';

export interface DestinyHubViewProps {
  selectedDate: Date;
  profile: PersonProfile;
  onRequireProfile?: (
    featureName: string,
    level: ProfileRequirementLevel,
    onReady: () => void
  ) => void;
}

/** Phân hệ Tinh Bàn 12 Cung & Luận Giải Lá Số Tử Vi cá nhân. */
const DestinyHubView: React.FC<DestinyHubViewProps> = ({ selectedDate, profile, onRequireProfile }) => (
  <div className="w-full min-w-0" data-chart-theme="dongson">
    <Tab4_FullChart
      profile={profile}
      selectedDate={selectedDate}
      onRequireProfile={onRequireProfile}
      embedded
    />
  </div>
);

export default DestinyHubView;

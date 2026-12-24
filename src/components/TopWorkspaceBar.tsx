import React from 'react';
import { getMobileHeaderTitle, type MobileTabId } from '../core/navigation/mobile_nav';
import BrandEmblem from './shared/BrandEmblem';

export interface TopWorkspaceBarProps {
  isAdmin: boolean;
  /** Tab đang mở, để hiển thị tiêu đề ngắn & huy hiệu ADMIN. */
  mobileTab: MobileTabId;
  /** Hôm Nay đang xem ngày khác → tiêu đề là ngày đó, kèm nút "Về hôm nay" */
  otherDay?: { label: string; onBackToToday: () => void } | null;
}

/** Thanh trên: biểu tượng app, tên màn, huy hiệu ADMIN ở tab Hồ Sơ. */
const TopWorkspaceBar: React.FC<TopWorkspaceBarProps> = ({ isAdmin, mobileTab, otherDay }) => (
  <header className="min-h-[48px] pt-[env(safe-area-inset-top)] shrink-0 bg-paper-rail/95 border-b border-line/80 px-3 flex items-center justify-between gap-2 z-20 backdrop-blur-lg">
    <div className="flex items-center gap-2 min-w-0">
      <BrandEmblem size={28} className="shrink-0" />
      <h2 className="text-sm font-bold text-ink truncate leading-normal py-[0.08em]">
        {otherDay ? otherDay.label : getMobileHeaderTitle(mobileTab)}
      </h2>
      {mobileTab === 'account' && isAdmin && (
        <span className="px-1.5 py-0.5 rounded-md bg-accent/20 border border-accent/50 font-bold tracking-wider text-accent-fg leading-none shrink-0 text-[12px]">
          ADMIN
        </span>
      )}
    </div>

    {otherDay && (
      <button
        type="button"
        onClick={otherDay.onBackToToday}
        className="shrink-0 min-h-[44px] px-2 text-sm font-semibold text-accent-fg rounded-lg focus-ring"
      >
        Về hôm nay
      </button>
    )}
  </header>
);

export default TopWorkspaceBar;

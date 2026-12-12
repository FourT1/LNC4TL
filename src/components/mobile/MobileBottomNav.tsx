// ============================================================================
// mobile/MobileBottomNav.tsx — Thanh điều hướng cố định dưới đáy Mobile (< 768px)
// gồm đúng 4 mục: Lịch, Nhật Vận, Tinh Bàn, Hồ Sơ (Q9B, DESIGN.md §Mobile Shell).
// Cỡ chữ >= 11px, vùng chạm >= 44×52px, đệm safe-area-inset-bottom, màu nhấn động.
// ============================================================================
import React from 'react';
import { Calendar, Compass, Sparkles, UserCheck } from 'lucide-react';
import type { MobileTabId } from '../../core/navigation/mobile_nav';

export interface MobileBottomNavProps {
  activeTab: MobileTabId;
  onTabChange: (tab: MobileTabId) => void;
}

const MOBILE_NAV_ITEMS: readonly {
  id: MobileTabId;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: string | number }>;
}[] = [
  { id: 'calendar', label: 'Lịch', icon: Calendar },
  { id: 'daily', label: 'Nhật Vận', icon: Sparkles },
  { id: 'chart', label: 'Tinh Bàn', icon: Compass },
  { id: 'account', label: 'Hồ Sơ', icon: UserCheck },
];

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({ activeTab, onTabChange }) => {
  return (
    <nav
      aria-label="Điều hướng chính"
      className="md:hidden shrink-0 bg-obsidian-rail/95 backdrop-blur-lg border-t border-slate-800/80 pb-[env(safe-area-inset-bottom)] z-30 select-none"
    >
      <div className="grid grid-cols-4 gap-1 px-1.5 py-1">
        {MOBILE_NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onTabChange(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`min-h-[52px] min-w-[44px] px-1 py-1 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-colors focus-ring ${
                isActive
                  ? 'bg-accent/15 text-accent-fg border border-accent/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Icon
                className={`w-5 h-5 shrink-0 ${isActive ? 'text-accent-fg' : ''}`}
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <span className="max-w-full text-[11px] font-semibold leading-normal py-[0.08em] truncate">
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export default MobileBottomNav;

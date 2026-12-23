// ============================================================================
// navigation/mobile_nav.ts — Ánh xạ điều hướng Desktop (2 tab + subView) <->
// Mobile Bottom Nav (4 tab: Hôm Nay, Lịch, Tinh Bàn, Hồ Sơ).
// Thuần TypeScript: không import React, không chạm DOM hay Tauri.
// ============================================================================
import type { CalendarSubView, ProfileRequirementLevel, TabId } from '../types';

/** 4 mục điều hướng trên thanh đáy Mobile (< 768px); 'daily' là tab Hôm Nay. */
export type MobileTabId = 'calendar' | 'daily' | 'chart' | 'account';

/** Trạng thái điều hướng trung tâm tại App.tsx. */
export interface AppNavState {
  activeTab: TabId;
  calendarSubView: CalendarSubView;
  mobileAccountOpen: boolean;
}

/** Yêu cầu hồ sơ lá số trước khi mở một tab Mobile. */
export interface MobileTabRequirement {
  featureName: string;
  level: ProfileRequirementLevel;
}

/**
 * Xác định mục đang chọn trên Bottom Nav Mobile từ state trung tâm:
 * ưu tiên trang Hồ sơ inline -> Tinh Bàn -> Hôm Nay -> Lịch Tháng.
 */
export function resolveMobileTab(state: AppNavState): MobileTabId {
  if (state.mobileAccountOpen) return 'account';
  if (state.activeTab === 'chart') return 'chart';
  if (state.calendarSubView === 'daily') return 'daily';
  return 'calendar';
}

/**
 * Kiểm tra mức yêu cầu hồ sơ khi người dùng bấm chọn tab Mobile.
 * Chỉ Tinh Bàn đòi hỏi đủ ngày/giờ sinh ('full_chart'). Hôm Nay mở tự do: thiếu giờ sinh thì
 * hiện điểm chung của ngày.
 */
export function getMobileTabRequirement(tab: MobileTabId): MobileTabRequirement | null {
  if (tab === 'chart') {
    return { featureName: 'Tinh Bàn 12 Cung', level: 'full_chart' };
  }
  return null;
}

/**
 * Tính trạng thái điều hướng mới sau khi người dùng chuyển sang tab Mobile đích
 * (gọi sau khi đã vượt qua cổng kiểm tra hồ sơ nếu có).
 */
export function applyMobileTabState(prev: AppNavState, target: MobileTabId): AppNavState {
  switch (target) {
    case 'account':
      return { ...prev, mobileAccountOpen: true };
    case 'chart':
      return {
        activeTab: 'chart',
        calendarSubView: prev.calendarSubView,
        mobileAccountOpen: false,
      };
    case 'daily':
      return {
        activeTab: 'calendar',
        calendarSubView: 'daily',
        mobileAccountOpen: false,
      };
    case 'calendar':
    default:
      return {
        activeTab: 'calendar',
        calendarSubView: 'month',
        mobileAccountOpen: false,
      };
  }
}

/** Tiêu đề ngắn gọn hiển thị trên thanh Top Header 52px của Mobile. */
export function getMobileHeaderTitle(tab: MobileTabId): string {
  switch (tab) {
    case 'calendar':
      return 'Lịch';
    case 'daily':
      return 'Hôm Nay';
    case 'chart':
      return 'Tinh Bàn';
    case 'account':
      return 'Hồ Sơ';
  }
}

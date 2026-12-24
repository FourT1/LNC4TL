// ============================================================================
// TrachNhatPanel.tsx — Bảng "Tìm Ngày Đẹp" (entry).
// Phần thân ở ./trach-nhat/: hook state tìm kiếm, bảng bộ lọc, kết quả, thẻ ngày.
// Không tự tính lịch, chỉ gọi engine.
// ============================================================================
import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import type { PersonProfile } from '../core/types';
import { useEscapeKey } from './shared/useKeyboardShortcut';
import SearchMobileView from './trach-nhat/SearchMobileView';
import { useTrachNhatSearch } from './trach-nhat/useTrachNhatSearch';

export interface TrachNhatPanelProps {
  /** Ngày đang xem — dùng làm mốc bắt đầu mặc định. */
  selectedDate: Date;
  /** Hồ sơ cá nhân của chủ tài khoản đang đăng nhập. */
  userProfile: PersonProfile | null;
  onClose: () => void;
  /** Người dùng chọn một ngày trong kết quả. */
  onDateSelect: (date: Date) => void;
  /** Người dùng muốn thêm sự kiện cho một ngày trong kết quả. */
  onAddEvent: (date: Date, title?: string) => void;
}

const TrachNhatPanel: React.FC<TrachNhatPanelProps> = ({
  selectedDate,
  userProfile,
  onClose,
  onDateSelect,
  onAddEvent,
}) => {
  const search = useTrachNhatSearch(selectedDate, userProfile);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);

  // Esc để đóng
  useEscapeKey(onClose, !filterSheetOpen);

  // Render vào document.body để lớp phủ nằm trên thanh trên và thanh 4 tab
  // (<main> có z-10 tạo stacking context riêng).
  return createPortal(
    <SearchMobileView
      search={search}
      userProfile={userProfile}
      filterOpen={filterSheetOpen}
      onFilterOpenChange={setFilterSheetOpen}
      onClose={onClose}
      onDateSelect={onDateSelect}
      onAddEvent={onAddEvent}
    />,
    document.body
  );
};

export default TrachNhatPanel;

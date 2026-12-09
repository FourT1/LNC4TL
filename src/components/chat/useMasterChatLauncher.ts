import { useState } from 'react';
import type { ProfileRequirementLevel } from '../../core/types';

/** Hàm yêu cầu bổ sung hồ sơ trước khi mở tính năng (do App cung cấp). */
export type RequireProfileFn = (
  featureName: string,
  level: ProfileRequirementLevel,
  onReady: () => void
) => void;

/**
 * Trạng thái mở/đóng modal "Hỏi Đại Sư Tử Vi AI" kèm chốt bảo vệ kép:
 * có `onRequireProfile` thì nhờ App kiểm tra hồ sơ đủ lá số (full_chart) rồi mới mở,
 * không có thì chỉ mở khi lá số đã dựng được (`canRenderChart`).
 */
export function useMasterChatLauncher(
  onRequireProfile: RequireProfileFn | undefined,
  canRenderChart: boolean
) {
  const [chatOpen, setChatOpen] = useState(false);

  const openMasterChat = () => {
    if (onRequireProfile) {
      onRequireProfile('Hỏi Đại Sư Tử Vi AI', 'full_chart', () => setChatOpen(true));
    } else if (canRenderChart) {
      setChatOpen(true);
    }
  };

  return { chatOpen, setChatOpen, openMasterChat };
}

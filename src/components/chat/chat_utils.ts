import type { GatewayErrorCategory } from '../../core/types';

/** Lỗi AI Gateway hiển thị trong modal, kèm hành động "Thử lại" tương ứng. */
export interface ModalGatewayError {
  message: string;
  category: GatewayErrorCategory;
  model: string;
  retryAction: 'auto' | { question: string };
}

/** Sinh mã phiên hội thoại mới: sess_<timestamp>_<5 ký tự ngẫu nhiên>. */
export const createNewSessionId = (): string =>
  `sess_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

/** Hiển thị thời điểm phiên dạng 'dd/mm, hh:mm' theo locale vi-VN. */
export const formatSessionTime = (iso: string): string => {
  try {
    const d = new Date(iso);
    return d.toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso.slice(0, 16);
  }
};

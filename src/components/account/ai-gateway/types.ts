/** Thông báo phản hồi hiển thị ở khung Tài khoản (null = xoá thông báo) */
export type AiGatewayFeedback = { ok: boolean; text: string } | null;

export interface AiGatewaySettingsSectionProps {
  busy: boolean;
  onBusyChange: (busy: boolean) => void;
  onFeedback: (msg: AiGatewayFeedback) => void;
}

/** Một dòng trong nhật ký dò model tự động */
export type ScanTriedItem = { model: string; status?: number; error?: string };

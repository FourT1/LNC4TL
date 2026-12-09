// ============================================================================
// ai/gateway/errors.ts — Bóc tách, phân loại lỗi Gateway & gợi ý xử lý tiếng Việt
// ============================================================================

import type { GatewayErrorCategory } from '../../types';

/** Các mã HTTP được coi là lỗi tạm thời / hết hạn mức */
export const SWITCHABLE_HTTP_STATUSES = [402, 404, 429, 500, 502, 503, 504];

export interface DetailedGatewayError {
  status: number;
  message: string;
  errorType?: string;
  providerName?: string;
}

/**
 * Bóc tách lỗi chi tiết từ phản hồi Gateway.
 */
export function extractDetailedGatewayError(
  statusCode: number,
  parsed: any,
  rawBody = ''
): DetailedGatewayError {
  const errObj = parsed?.error ?? parsed;
  let status = statusCode;
  const bodyCode = Number(errObj?.code);
  if ((!status || status < 400) && bodyCode >= 400 && bodyCode < 600) status = bodyCode;

  let message =
    typeof errObj === 'string'
      ? errObj
      : String(errObj?.message || parsed?.message || rawBody || 'Lỗi không xác định').trim();
  let errorType: string | undefined = typeof errObj?.type === 'string' ? errObj.type : undefined;
  const providerName: string | undefined = errObj?.metadata?.provider_name || undefined;

  const metaRaw = errObj?.metadata?.raw;
  if (metaRaw) {
    const rawStr = typeof metaRaw === 'string' ? metaRaw : JSON.stringify(metaRaw);
    let detail = rawStr;
    try {
      const inner = JSON.parse(rawStr);
      detail = inner?.error?.message || inner?.message || rawStr;
    } catch {
      // giữ nguyên chuỗi raw
    }
    message = `${message}${providerName ? ` [${providerName}]` : ''}: ${String(detail).slice(0, 400)}`;
  }

  const nested = /^\s*\[(\d{3})\]\s*:\s*(\{[\s\S]*\})\s*$/.exec(message);
  if (nested) {
    const nestedCode = parseInt(nested[1], 10);
    if (nestedCode >= 400) status = nestedCode;
    try {
      const inner = JSON.parse(nested[2]);
      const innerErr = inner?.error ?? inner;
      errorType = innerErr?.type || errorType;
      message = String(innerErr?.message || message);
    } catch {
      // giữ nguyên
    }
  }

  return {
    status: status || 500,
    message: message.replace(/\s+/g, ' ').trim(),
    errorType,
    providerName,
  };
}

/** Gợi ý xử lý tiếng Việt theo mã HTTP / loại lỗi khi kiểm tra kết nối */
export function buildSmartHint(
  status: number,
  errorType: string | undefined,
  model: string,
  url: string
): string {
  if (errorType === 'FreeUsageLimitError') {
    return `Kết nối Gateway đã thông suốt, nhưng nhà cung cấp của model "${model}" đã hết hạn mức miễn phí. Hãy thử dò model khác đang hoạt động.`;
  }
  if (status === 429) {
    return `Kết nối & API Key trên Vault đã đúng, nhưng model "${model}" đang bị giới hạn tốc độ / hết hạn mức (HTTP 429). Hãy dùng nút "🔍 Tự Động Dò Model Tốt Nhất Đang Hoạt Động".`;
  }
  if (status === 502 || status === 503 || status === 504) {
    return `Kết nối & API Key đã đúng, nhưng model "${model}" đang quá tải tạm thời (HTTP ${status}). Hãy thử lại hoặc dò model khác.`;
  }
  if (status === 401 || status === 403) {
    return `API Key không hợp lệ hoặc không có quyền (HTTP ${status}). Hãy kiểm tra và cập nhật lại API Key lên Supabase Vault.`;
  }
  if (status === 402) {
    return `Tài khoản không đủ credit cho model "${model}" (HTTP 402). Hãy nạp thêm credit hoặc dò model miễn phí khác.`;
  }
  if (status === 404) {
    return `Không tìm thấy model "${model}" trên nhà cung cấp (HTTP 404). Hãy tải lại danh sách model.`;
  }
  return `Hãy kiểm tra lại nguồn AI đám mây (${url || 'HTTPS'}), API Key trên Vault và tên Model "${model}".`;
}

/** Lỗi có nên tự động dò & chuyển model khác không */
export function isSwitchableModelError(status?: number, errorType?: string): boolean {
  if (errorType === 'FreeUsageLimitError') return true;
  return typeof status === 'number' && SWITCHABLE_HTTP_STATUSES.includes(status);
}

/** Phân loại lỗi Gateway thành nhóm API Key/Model hoặc lỗi hệ thống */
export function classifyGatewayError(
  status?: number,
  errorType?: string,
  errorMsg?: string
): GatewayErrorCategory {
  if (status && [401, 402, 403, 404, 429].includes(status)) {
    return 'api_or_model';
  }
  if (errorType === 'FreeUsageLimitError' || errorType === 'AI_NOT_CONFIGURED') {
    return 'api_or_model';
  }
  const msg = (errorMsg || '').toLowerCase();
  if (
    /(chưa thiết lập api key|chưa chọn model|api key|x-api-key|unauthorized|forbidden|invalid.*key|incorrect.*key|authentication|permission|quota|rate.?limit|credit|billing|insufficient|model.*not.*found|does not exist|unknown model)/.test(
      msg
    )
  ) {
    return 'api_or_model';
  }
  return 'system';
}

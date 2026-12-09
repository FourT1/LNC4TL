// ============================================================================
// data/weather/remote_text.ts — Tải văn bản từ dịch vụ web công khai (bản trình duyệt, không qua Tauri)
// ============================================================================

import { fetchWithTimeout, isHttpError } from '../../core/shared/http';

/**
 * Gọi GET `url` rồi trả thân phản hồi dạng văn bản — giữ đúng hành vi `fetch` cũ:
 * - `timeoutMs: 0`: không giới hạn thời gian (code cũ không đặt timeout).
 * - Lỗi mạng: ném lại lỗi gốc của `fetch` (bỏ lớp `HttpError('network')`) để thông báo y hệt.
 * - Mã ≠ 2xx: ném `Error('HTTP <mã>')` như cũ.
 */
export async function fetchRemoteText(url: string): Promise<string> {
  let res: Response;
  try {
    res = await fetchWithTimeout(url, { timeoutMs: 0 });
  } catch (err) {
    const cause = (err as { cause?: unknown }).cause;
    throw isHttpError(err) && err.kind === 'network' && cause !== undefined ? cause : err;
  }
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

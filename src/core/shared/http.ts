// ============================================================================
// shared/http.ts — Gọi HTTP có timeout (AbortController) & chuẩn hoá lỗi
// Thuần TypeScript, không import React. Dùng chung cho Supabase, AI Gateway,
// updater, thời tiết… thay cho các khối fetch + timeout viết tay.
// ============================================================================

/** Thời gian chờ mặc định cho một yêu cầu HTTP: 15 giây */
export const DEFAULT_HTTP_TIMEOUT_MS = 15_000;

/**
 * Loại lỗi HTTP đã chuẩn hoá:
 * - `timeout`: quá `timeoutMs` mà chưa có phản hồi.
 * - `aborted`: bị huỷ từ `signal` bên ngoài truyền vào.
 * - `network`: không kết nối được (mất mạng, DNS, CORS…).
 * - `http`: máy chủ trả về mã trạng thái ngoài 2xx.
 * - `parse`: phản hồi 2xx nhưng thân không phải JSON hợp lệ.
 */
export type HttpErrorKind = 'timeout' | 'aborted' | 'network' | 'http' | 'parse';

/** Lỗi HTTP đã chuẩn hoá, mang theo mã trạng thái & thân phản hồi (nếu có). */
export class HttpError extends Error {
  readonly kind: HttpErrorKind;
  readonly status: number;
  readonly url: string;
  readonly body: unknown;

  constructor(
    kind: HttpErrorKind,
    message: string,
    options: { status?: number; url?: string; body?: unknown; cause?: unknown } = {}
  ) {
    super(message);
    this.name = 'HttpError';
    this.kind = kind;
    this.status = options.status ?? 0;
    this.url = options.url ?? '';
    this.body = options.body;
    if (options.cause !== undefined) {
      (this as { cause?: unknown }).cause = options.cause;
    }
  }
}

/** Tuỳ chọn `fetch` mở rộng thêm thời gian chờ (ms). `timeoutMs <= 0` = không giới hạn. */
export interface FetchWithTimeoutOptions extends RequestInit {
  timeoutMs?: number;
}

/** Kiểm tra một giá trị có phải `HttpError` hay không. */
export function isHttpError(err: unknown): err is HttpError {
  return err instanceof HttpError;
}

/**
 * Gọi `fetch` có giới hạn thời gian. Trả về `Response` gốc (KHÔNG ném lỗi khi mã ≠ 2xx);
 * chỉ ném `HttpError` loại `timeout` / `aborted` / `network`.
 * Nếu truyền `signal` bên ngoài thì huỷ bên ngoài cũng huỷ yêu cầu.
 */
export async function fetchWithTimeout(
  url: string,
  options: FetchWithTimeoutOptions = {}
): Promise<Response> {
  const { timeoutMs = DEFAULT_HTTP_TIMEOUT_MS, signal: outerSignal, ...init } = options;
  const controller = new AbortController();
  let timedOut = false;

  const onOuterAbort = () => controller.abort();
  if (outerSignal) {
    if (outerSignal.aborted) controller.abort();
    else outerSignal.addEventListener('abort', onOuterAbort, { once: true });
  }

  const timer =
    timeoutMs > 0
      ? setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, timeoutMs)
      : null;

  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (timedOut) {
      throw new HttpError('timeout', `Hết thời gian chờ phản hồi (${Math.round(timeoutMs / 1000)} giây).`, {
        url,
        cause: err,
      });
    }
    if (outerSignal?.aborted) {
      throw new HttpError('aborted', 'Yêu cầu đã bị huỷ.', { url, cause: err });
    }
    const detail = err instanceof Error ? err.message : String(err);
    throw new HttpError('network', `Không kết nối được máy chủ: ${detail}`, { url, cause: err });
  } finally {
    if (timer) clearTimeout(timer);
    outerSignal?.removeEventListener('abort', onOuterAbort);
  }
}

/** Lấy thông điệp lỗi dễ đọc từ thân phản hồi JSON (Supabase, OpenAI, Gemini…). */
export function extractErrorMessage(body: unknown): string {
  if (!body) return '';
  if (typeof body === 'string') return body.trim();
  if (typeof body !== 'object') return String(body);
  const obj = body as Record<string, unknown>;
  for (const key of ['message', 'error_description', 'msg', 'detail', 'hint']) {
    const value = obj[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  const nested = obj.error;
  if (typeof nested === 'string' && nested.trim()) return nested.trim();
  if (nested && typeof nested === 'object') return extractErrorMessage(nested);
  return '';
}

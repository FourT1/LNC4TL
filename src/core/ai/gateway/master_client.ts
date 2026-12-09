// ============================================================================
// ai/gateway/master_client.ts — Client Edge Function `master-ai-gateway` (mọi User/Admin)
// ============================================================================

import { callSupabaseEdgeFunction } from '../../auth';
import type { AiGatewayConfig, GatewayErrorCategory } from '../../types';
import { classifyGatewayError } from './errors';

// ============================================================================
// 2. MASTER AI GATEWAY CLIENT (`/functions/v1/master-ai-gateway`)
//    Dùng cho mọi User và Admin bằng JWT phiên đăng nhập — KHÔNG đọc key/model cục bộ!
// ============================================================================

export async function callMasterGatewayCompletion(params: {
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
  cfg?: AiGatewayConfig;
  maxTokens?: number;
  skipSystemPrompt?: boolean;
}): Promise<{
  ok: boolean;
  content?: string;
  upstreamModel?: string;
  code?: string;
  error?: string;
  status?: number;
  errorType?: string;
  errorCategory?: GatewayErrorCategory;
}> {
  const res = await callSupabaseEdgeFunction<{
    ok?: boolean;
    content?: string;
    upstreamModel?: string;
    status?: number;
    code?: string;
    errorType?: string;
    errorCategory?: GatewayErrorCategory;
    error?: string;
  }>('master-ai-gateway', {
    messages: params.messages,
    ...(params.maxTokens && params.maxTokens > 0 ? { maxTokens: params.maxTokens } : {}),
    ...(params.skipSystemPrompt ? { skipSystemPrompt: true } : {}),
  });

  const data = res.data;
  if (res.ok && data?.ok && typeof data.content === 'string' && data.content.trim()) {
    return {
      ok: true,
      content: data.content.trim(),
      upstreamModel: data.upstreamModel || '',
    };
  }

  const status = Number(data?.status) || res.status || 500;
  const errorType = data?.errorType || data?.code;
  const errMsg = String(
    data?.error || res.error || 'Không thể kết nối tới Đại Sư Tử Vi AI trên đám mây.'
  );
  const errorCategory: GatewayErrorCategory =
    data?.errorCategory || classifyGatewayError(status, errorType, errMsg);

  return {
    ok: false,
    status,
    code: data?.code,
    errorType,
    errorCategory,
    upstreamModel: data?.upstreamModel,
    error: errMsg,
  };
}

/** Gọi Đại Sư Tử Vi AI qua Edge Function `master-ai-gateway` (trả `upstreamModel` từ server) */
export async function callWithAutoFailover(params: {
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
}): Promise<{
  ok: boolean;
  content?: string;
  upstreamModel?: string;
  code?: string;
  error?: string;
  status?: number;
  errorCategory?: GatewayErrorCategory;
  switchedFrom?: string;
  switchedTo?: string;
}> {
  return callMasterGatewayCompletion({ messages: params.messages });
}

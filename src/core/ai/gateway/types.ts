// ============================================================================
// ai/gateway/types.ts — Kiểu kết quả kiểm tra kết nối & dò Model AI
// ============================================================================

export interface GatewayConnectionTestResult {
  ok: boolean;
  status?: number;
  latencyMs?: number;
  requestedModel?: string;
  targetModel?: string;
  maskedKey?: string;
  sampleReply?: string;
  message?: string;
  error?: string;
  quotaHint?: string;
  isZeroQuotaLimit?: boolean;
  retrySeconds?: number;
  errorType?: string;
}

export interface FindWorkingModelResult {
  ok: boolean;
  model?: string;
  testResult?: GatewayConnectionTestResult;
  tried: Array<{ model: string; status?: number; error?: string }>;
  error?: string;
}

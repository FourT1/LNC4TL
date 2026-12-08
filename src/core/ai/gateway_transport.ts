// ============================================================================
// ai/gateway_transport.ts — Giao tiếp Supabase Edge Functions (`vault-key-escrow`
// cho Admin & `master-ai-gateway` cho mọi User/Admin), xếp hạng và dò Model AI.
// ============================================================================

import { callSupabaseEdgeFunction } from '../auth';
import type {
  AiGatewayConfig,
  AiThinkingLevel,
  GatewayErrorCategory,
  GatewayHealthStatus,
  GatewayModelItem,
  GatewayProviderPreset,
  ServerAiGatewayPublicConfig,
} from '../types';
import {
  DEFAULT_AI_MODEL,
  DEFAULT_GOOGLE_DIRECT_URL,
  MASTER_TUVI_SYSTEM_PROMPT,
  detectPresetFromUrl,
  getAiGatewayConfig,
} from './gateway_config';

/** Lấy tiền tố nhà cung cấp (VD: "oc/" từ "oc/deepseek-v4.1-flash-free") */
export function providerPrefixOf(modelId: string): string {
  const idx = modelId.indexOf('/');
  return idx > 0 ? modelId.slice(0, idx + 1) : '';
}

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

/**
 * Chấm điểm "chất lượng" model theo tên để sắp xếp từ TỐT NHẤT đến TỆ NHẤT.
 */
export function scoreModelQuality(modelId: string): number {
  const id = (modelId || '').toLowerCase();
  if (
    /(embed|tts|whisper|imagen|image-gen|veo|aqa|moderation|audio|transcrib|rerank|robotics|computer-use|deep-research|native-audio|learnlm|safeguard|prompt-guard|llama-guard|shieldgemma|\blive\b)/.test(
      id
    )
  ) {
    return -999;
  }

  const tiers: Array<[RegExp, number]> = [
    [/opus/, 100],
    [/\bgpt-5\b/, 95],
    [/\bo3\b|o3-pro/, 92],
    [/gemini-[\d.]+-pro|gemini-pro|-pro\b/, 90],
    [/sonnet/, 88],
    [/grok-4/, 86],
    [/gpt-4\.1|gpt-4o/, 84],
    [/deepseek-(r1|reasoner)/, 84],
    [/deepseek/, 80],
    [/qwen3|qwen-max|qwen-plus/, 78],
    [/kimi|glm-4|minimax/, 76],
    [/flash/, 70],
    [/haiku/, 68],
    [/llama/, 60],
    [/mistral|mixtral/, 60],
    [/gemma/, 55],
  ];
  let score = 40;
  for (const [re, val] of tiers) {
    if (re.test(id)) score = Math.max(score, val);
  }

  const ver = /(?:^|[-_/ v])(\d{1,2}(?:\.\d{1,2})?)(?=[-_.:]|$)/.exec(id);
  if (ver) {
    const v = parseFloat(ver[1]);
    if (v > 0 && v < 20) score += v * 3;
  }
  const size = /(\d{2,3})b\b/.exec(id);
  if (size) score += Math.min(10, parseInt(size[1], 10) / 40);

  if (/(?:^|[-_/.])(mini|nano|lite|small|tiny)\b/.test(id)) score -= 15;
  if (/\b([1-9])b\b/.test(id)) score -= 20;
  if (/preview|exp/.test(id)) score -= 3;
  if (/:free|-free\b/.test(id)) score -= 2;
  if (/thinking/.test(id)) score += 2;
  return score;
}

/** Sắp xếp danh sách model từ tốt nhất đến tệ nhất, bỏ model không dùng để chat */
export function rankModelsBestToWorst<T extends { id: string }>(models: T[]): T[] {
  return models
    .map((m) => ({ m, s: scoreModelQuality(m.id) }))
    .filter((x) => x.s > -999)
    .sort((a, b) => b.s - a.s)
    .map((x) => x.m);
}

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

function buildSmartHint(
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

export interface FindWorkingModelResult {
  ok: boolean;
  model?: string;
  testResult?: GatewayConnectionTestResult;
  tried: Array<{ model: string; status?: number; error?: string }>;
  error?: string;
}

function interleaveByGroup<T>(items: T[], getGroup: (item: T) => string): T[] {
  const buckets = new Map<string, T[]>();
  for (const item of items) {
    const key = getGroup(item);
    const list = buckets.get(key);
    if (list) list.push(item);
    else buckets.set(key, [item]);
  }
  const result: T[] = [];
  const queues = Array.from(buckets.values());
  let remaining = true;
  while (remaining) {
    remaining = false;
    for (const q of queues) {
      if (q.length > 0) {
        result.push(q.shift()!);
        if (q.length > 0) remaining = true;
      }
    }
  }
  return result;
}

/**
 * Xây dựng hàng đợi ứng viên thông minh (từ tốt nhất đến tệ nhất) theo từng loại Gateway.
 */
export function buildSmartProbeQueue(
  models: GatewayModelItem[],
  cfg: Pick<AiGatewayConfig, 'providerPreset' | 'gatewayUrl'>,
  opts?: { excludeModels?: string[]; skipProviderPrefix?: string; maxCandidates?: number }
): string[] {
  const exclude = new Set((opts?.excludeModels || []).map((m) => m.trim()).filter(Boolean));
  const skipPrefix = (opts?.skipProviderPrefix || '').trim();
  const limit = opts?.maxCandidates ?? 12;
  const preset = cfg.providerPreset || detectPresetFromUrl(cfg.gatewayUrl);

  const ranked = rankModelsBestToWorst(models)
    .filter((m) => !exclude.has(m.id))
    .filter((m) => !skipPrefix || !m.id.startsWith(skipPrefix));

  const seen = new Set<string>();
  const out: string[] = [];
  const pushUnique = (id: string) => {
    if (!id || seen.has(id) || exclude.has(id)) return;
    seen.add(id);
    out.push(id);
  };

  if (preset === 'openrouter') {
    const paid = ranked.filter((m) => !/:free\b/i.test(m.id) && m.id !== 'openrouter/free');
    for (const m of paid.slice(0, 2)) pushUnique(m.id);
    pushUnique('openrouter/free');
    const freeList = ranked.filter((m) => /:free\b/i.test(m.id));
    for (const m of interleaveByGroup(freeList, (x) => providerPrefixOf(x.id) || 'other')) {
      pushUnique(m.id);
    }
    return out.slice(0, limit);
  }

  if (preset === 'lnc_google') {
    const pros = ranked.filter((m) => /\bpro\b|-pro\b/i.test(m.id));
    const flashes = ranked.filter(
      (m) => /flash/i.test(m.id) && !/lite/i.test(m.id) && !/\bpro\b|-pro\b/i.test(m.id)
    );
    const litesAndGemma = ranked.filter(
      (m) => /lite|gemma/i.test(m.id) && !/\bpro\b|-pro\b/i.test(m.id)
    );
    for (const m of pros.slice(0, 2)) pushUnique(m.id);
    for (const m of flashes.slice(0, 5)) pushUnique(m.id);
    for (const m of litesAndGemma.slice(0, 5)) pushUnique(m.id);
    for (const m of ranked) pushUnique(m.id);
    return out.slice(0, limit);
  }

  const diverse = interleaveByGroup(ranked, (x) => providerPrefixOf(x.id) || '_root');
  for (const m of diverse) pushUnique(m.id);
  return out.slice(0, limit);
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

// ============================================================================
// 1. ADMIN VAULT KEY ESCROW CLIENT (`/functions/v1/vault-key-escrow`)
// ============================================================================

function normalizePublicVaultConfig(raw: any): ServerAiGatewayPublicConfig {
  const gatewayUrl = String(raw?.gatewayUrl || DEFAULT_GOOGLE_DIRECT_URL).trim();
  const rawPreset = String(raw?.providerPreset || detectPresetFromUrl(gatewayUrl)) as GatewayProviderPreset;
  const rawThinking = String(raw?.thinkingLevel || 'MEDIUM').toUpperCase();
  const thinkingLevel: AiThinkingLevel =
    rawThinking === 'LOW' || rawThinking === 'HIGH' ? rawThinking : 'MEDIUM';
  const rawPersona = typeof raw?.systemPersona === 'string' ? raw.systemPersona.trim() : '';

  return {
    providerPreset: rawPreset,
    gatewayUrl,
    model: String(raw?.model ?? DEFAULT_AI_MODEL).trim(),
    thinkingLevel,
    systemPersona: rawPersona || MASTER_TUVI_SYSTEM_PROMPT,
    hasApiKey: Boolean(raw?.hasApiKey),
    keyHint: String(raw?.keyHint || ''),
    updatedAt: raw?.updatedAt ? String(raw.updatedAt) : undefined,
  };
}

/** [Admin] Đọc trạng thái cấu hình AI Gateway từ Supabase (`vault-key-escrow` -> `status`) */
export async function fetchVaultAiGatewayStatus(): Promise<{
  ok: boolean;
  config?: ServerAiGatewayPublicConfig;
  error?: string;
}> {
  const res = await callSupabaseEdgeFunction<{
    ok?: boolean;
    config?: any;
    error?: string;
  }>('vault-key-escrow', { action: 'status' });

  if (!res.ok || !res.data?.ok || !res.data?.config) {
    return {
      ok: false,
      error: res.data?.error || res.error || 'Không tải được trạng thái cấu hình AI từ Supabase.',
    };
  }

  return {
    ok: true,
    config: normalizePublicVaultConfig(res.data.config),
  };
}

/** [Admin] Lưu cấu hình AI & ký gửi API Key lên Supabase Vault (`vault-key-escrow` -> `save`) */
export async function saveVaultAiGatewayConfig(payload: {
  providerPreset: GatewayProviderPreset;
  gatewayUrl: string;
  model: string;
  thinkingLevel: AiThinkingLevel;
  systemPersona: string;
  apiKey?: string;
}): Promise<{
  ok: boolean;
  config?: ServerAiGatewayPublicConfig;
  error?: string;
}> {
  const cleanKey = typeof payload.apiKey === 'string' ? payload.apiKey.trim() : '';
  const res = await callSupabaseEdgeFunction<{
    ok?: boolean;
    config?: any;
    error?: string;
  }>('vault-key-escrow', {
    action: 'save',
    providerPreset: payload.providerPreset,
    gatewayUrl: payload.gatewayUrl.trim(),
    model: payload.model.trim(),
    thinkingLevel: payload.thinkingLevel,
    systemPersona: payload.systemPersona.trim() || MASTER_TUVI_SYSTEM_PROMPT,
    ...(cleanKey && !cleanKey.includes('••••') ? { apiKey: cleanKey } : {}),
  });

  if (!res.ok || !res.data?.ok || !res.data?.config) {
    return {
      ok: false,
      error: res.data?.error || res.error || 'Không thể lưu cấu hình AI Gateway lên Supabase Vault.',
    };
  }

  return {
    ok: true,
    config: normalizePublicVaultConfig(res.data.config),
  };
}

/** [Admin] Kiểm tra kết nối AI từ server bằng key trong Vault hoặc key đang nhập (`vault-key-escrow` -> `test`) */
export async function testVaultAiGateway(payload?: {
  providerPreset?: GatewayProviderPreset;
  gatewayUrl?: string;
  model?: string;
  thinkingLevel?: AiThinkingLevel;
  apiKey?: string;
}): Promise<GatewayConnectionTestResult> {
  const cleanKey = typeof payload?.apiKey === 'string' ? payload.apiKey.trim() : '';
  const res = await callSupabaseEdgeFunction<any>('vault-key-escrow', {
    action: 'test',
    ...(payload?.providerPreset ? { providerPreset: payload.providerPreset } : {}),
    ...(payload?.gatewayUrl ? { gatewayUrl: payload.gatewayUrl.trim() } : {}),
    ...(payload?.model !== undefined ? { model: payload.model.trim() } : {}),
    ...(payload?.thinkingLevel ? { thinkingLevel: payload.thinkingLevel } : {}),
    ...(cleanKey && !cleanKey.includes('••••') ? { apiKey: cleanKey } : {}),
  });

  const data = res.data || {};
  const modelName = String(data.targetModel || data.model || payload?.model || '').trim();
  const status = Number(data.status) || res.status || (data.ok ? 200 : 400);

  if (res.ok && data.ok) {
    return {
      ok: true,
      status: 200,
      latencyMs: typeof data.latencyMs === 'number' ? data.latencyMs : undefined,
      requestedModel: String(data.requestedModel || payload?.model || modelName),
      targetModel: modelName,
      sampleReply: String(data.sampleReply || data.replyPreview || ''),
      message:
        data.message ||
        `Kết nối thành công từ Supabase Edge Function tới model "${modelName}"${
          typeof data.latencyMs === 'number' ? ` (${data.latencyMs} ms)` : ''
        }.`,
    };
  }

  const errMsg = String(
    data.error || res.error || 'Không kiểm tra được kết nối tới nhà cung cấp AI.'
  );
  return {
    ok: false,
    status,
    latencyMs: typeof data.latencyMs === 'number' ? data.latencyMs : undefined,
    requestedModel: payload?.model || modelName,
    targetModel: modelName,
    errorType: data.errorType,
    error: errMsg,
    quotaHint: buildSmartHint(
      status,
      data.errorType,
      modelName || '(chưa chọn)',
      payload?.gatewayUrl || ''
    ),
  };
}

/** [Admin] Tải danh sách model từ nhà cung cấp thông qua server (`vault-key-escrow` -> `list_models`) */
export async function fetchVaultAiGatewayModels(payload?: {
  providerPreset?: GatewayProviderPreset;
  gatewayUrl?: string;
  apiKey?: string;
}): Promise<{
  ok: boolean;
  note?: string;
  models: GatewayModelItem[];
  error?: string;
}> {
  const cleanKey = typeof payload?.apiKey === 'string' ? payload.apiKey.trim() : '';
  const res = await callSupabaseEdgeFunction<{
    ok?: boolean;
    models?: GatewayModelItem[];
    note?: string;
    error?: string;
  }>('vault-key-escrow', {
    action: 'list_models',
    ...(payload?.providerPreset ? { providerPreset: payload.providerPreset } : {}),
    ...(payload?.gatewayUrl ? { gatewayUrl: payload.gatewayUrl.trim() } : {}),
    ...(cleanKey && !cleanKey.includes('••••') ? { apiKey: cleanKey } : {}),
  });

  const data = res.data;
  const models = Array.isArray(data?.models) ? rankModelsBestToWorst(data!.models!) : [];

  if (res.ok && data?.ok) {
    return {
      ok: true,
      models,
      note: data.note,
    };
  }

  return {
    ok: false,
    models,
    note: data?.note,
    error: data?.error || res.error || 'Không tải được danh sách model từ máy chủ.',
  };
}

/** [Admin] Tự động dò model tốt nhất đang hoạt động qua server (`vault-key-escrow`) */
export async function autoFindVaultWorkingModel(payload?: {
  providerPreset?: GatewayProviderPreset;
  gatewayUrl?: string;
  apiKey?: string;
  excludeModels?: string[];
  skipProviderPrefix?: string;
  maxCandidates?: number;
  onProgress?: (info: { index: number; total: number; model: string }) => void;
}): Promise<FindWorkingModelResult> {
  const tried: FindWorkingModelResult['tried'] = [];
  const gatewayUrl = (payload?.gatewayUrl || DEFAULT_GOOGLE_DIRECT_URL).trim();
  const preset = payload?.providerPreset || detectPresetFromUrl(gatewayUrl);

  // Khi UI không cần callback tiến trình từng bước, ưu tiên gọi thẳng action `auto_find_model` trên Edge Function
  if (!payload?.onProgress) {
    const cleanKey = typeof payload?.apiKey === 'string' ? payload.apiKey.trim() : '';
    const directRes = await callSupabaseEdgeFunction<FindWorkingModelResult>('vault-key-escrow', {
      action: 'auto_find_model',
      providerPreset: preset,
      gatewayUrl,
      ...(payload?.excludeModels ? { excludeModels: payload.excludeModels } : {}),
      ...(payload?.maxCandidates ? { maxCandidates: payload.maxCandidates } : {}),
      ...(cleanKey && !cleanKey.includes('••••') ? { apiKey: cleanKey } : {}),
    });
    if (directRes.data && Array.isArray(directRes.data.tried)) {
      return directRes.data;
    }
  }

  const listRes = await fetchVaultAiGatewayModels({
    providerPreset: preset,
    gatewayUrl,
    apiKey: payload?.apiKey,
  });

  if (!listRes.ok || listRes.models.length === 0) {
    return {
      ok: false,
      tried,
      error: listRes.error || 'Không tải được danh sách model từ máy chủ để dò.',
    };
  }

  const queue = buildSmartProbeQueue(
    listRes.models,
    { providerPreset: preset, gatewayUrl },
    {
      excludeModels: payload?.excludeModels,
      skipProviderPrefix: payload?.skipProviderPrefix,
      maxCandidates: payload?.maxCandidates ?? 10,
    }
  );

  let skipPaidOpenRouter = false;
  const deadPrefixes = new Set<string>();
  if (payload?.skipProviderPrefix) deadPrefixes.add(payload.skipProviderPrefix);

  let attempted = 0;
  for (const modelId of queue) {
    const pfx = providerPrefixOf(modelId);
    if (skipPaidOpenRouter && !/:free\b/i.test(modelId) && modelId !== 'openrouter/free') {
      continue;
    }
    if (pfx && deadPrefixes.has(pfx)) {
      continue;
    }

    attempted++;
    payload?.onProgress?.({ index: attempted, total: queue.length, model: modelId });

    const r = await testVaultAiGateway({
      providerPreset: preset,
      gatewayUrl,
      apiKey: payload?.apiKey,
      model: modelId,
      thinkingLevel: 'LOW',
    });

    if (r.ok) {
      return { ok: true, model: modelId, testResult: r, tried };
    }
    tried.push({ model: modelId, status: r.status, error: r.error });

    if (r.status === 401) {
      return {
        ok: false,
        tried,
        error: `API Key không hợp lệ hoặc đã hết hạn (HTTP 401). Vui lòng kiểm tra lại API Key.`,
      };
    }
    if (preset === 'openrouter' && r.status === 402) {
      skipPaidOpenRouter = true;
    }
    if (pfx && preset !== 'openrouter' && (r.status === 401 || r.status === 402 || r.status === 403)) {
      deadPrefixes.add(pfx);
    }
  }

  return {
    ok: false,
    tried,
    error: `Đã thử ${tried.length} model nhưng chưa có model nào phản hồi thành công trên ${preset.toUpperCase()}.`,
  };
}

// Bí danh tương thích tên hàm cho tầng UI Admin
export const fetchServerAiGatewayStatus = fetchVaultAiGatewayStatus;
export const saveServerAiGatewayConfig = saveVaultAiGatewayConfig;
export const testServerAiGateway = testVaultAiGateway;
export const fetchServerGatewayModels = fetchVaultAiGatewayModels;
export const autoFindServerWorkingModel = autoFindVaultWorkingModel;

// Các wrapper giữ tương thích chữ ký cũ trên `AiGatewaySettingsSection.tsx`
export async function checkGatewayHealth(): Promise<GatewayHealthStatus> {
  const st = await fetchVaultAiGatewayStatus();
  if (!st.ok || !st.config) {
    return { ok: false, error: st.error };
  }
  return {
    ok: true,
    gateway: 'Supabase Vault Gateway',
    defaultModel: st.config.model,
    authConfigured: st.config.hasApiKey,
    maskedKey: st.config.keyHint,
    upstreamBaseUrl: st.config.gatewayUrl,
  };
}

export async function fetchAccountModelsFromGateway(
  cfg: AiGatewayConfig = getAiGatewayConfig()
): Promise<{
  ok: boolean;
  note?: string;
  models: GatewayModelItem[];
  error?: string;
}> {
  return fetchVaultAiGatewayModels({
    providerPreset: cfg.providerPreset,
    gatewayUrl: cfg.gatewayUrl,
    apiKey: cfg.virtualKey,
  });
}

export async function testAiGatewayConnection(
  params?: { model?: string; thinkingLevel?: string; fastProbe?: boolean },
  cfg: AiGatewayConfig = getAiGatewayConfig()
): Promise<GatewayConnectionTestResult> {
  const levelRaw = String(params?.thinkingLevel || cfg.thinkingLevel || 'MEDIUM').toUpperCase();
  const thinkingLevel: AiThinkingLevel =
    levelRaw === 'LOW' || levelRaw === 'HIGH' ? levelRaw : 'MEDIUM';
  return testVaultAiGateway({
    providerPreset: cfg.providerPreset,
    gatewayUrl: cfg.gatewayUrl,
    model: params?.model ?? cfg.model,
    thinkingLevel,
    apiKey: cfg.virtualKey,
  });
}

export async function findWorkingModelOnGateway(
  cfg: AiGatewayConfig = getAiGatewayConfig(),
  opts?: {
    excludeModels?: string[];
    skipProviderPrefix?: string;
    maxCandidates?: number;
    onProgress?: (info: { index: number; total: number; model: string }) => void;
  }
): Promise<FindWorkingModelResult> {
  return autoFindVaultWorkingModel({
    providerPreset: cfg.providerPreset,
    gatewayUrl: cfg.gatewayUrl,
    apiKey: cfg.virtualKey,
    excludeModels: opts?.excludeModels,
    skipProviderPrefix: opts?.skipProviderPrefix,
    maxCandidates: opts?.maxCandidates,
    onProgress: opts?.onProgress,
  });
}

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

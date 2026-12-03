// ============================================================================
// ai/gateway_transport.ts — Vận chuyển HTTP, xếp hạng, dò model & Auto-Failover
// ============================================================================

import { invoke } from '@tauri-apps/api/core';
import type {
  AiGatewayConfig,
  GatewayErrorCategory,
  GatewayHealthStatus,
  GatewayModelItem,
} from '../types';
import {
  MASTER_TUVI_SYSTEM_PROMPT,
  detectPresetFromUrl,
  getAiGatewayConfig,
  getPresetInfo,
  isAiTauriRuntime,
  resolveGatewayEndpoints,
  saveAiGatewayConfig,
} from './gateway_config';

const TEST_CONN_MAX_TOKENS = 256;
// Anthropic bắt buộc truyền max_tokens: đặt mức mở rộng 16384 để không bó trần suy luận & trả lời
const ANTHROPIC_UNBOUNDED_MAX_TOKENS = 16384;
const ANTHROPIC_FALLBACK_MAX_TOKENS = 8192;
const ANTHROPIC_MEDIUM_THINKING_BUDGET = 2048;
const ANTHROPIC_HIGH_THINKING_BUDGET = 4096;

/** Tách mã HTTP cuối chuỗi do ai_http_request trả về */
function splitHttpStatus(rawOutput: string): { status: number; body: string } {
  const marker = '\n__HTTP_STATUS__:';
  const idx = rawOutput.lastIndexOf(marker);
  if (idx >= 0) {
    const body = rawOutput.slice(0, idx).trim();
    const code = parseInt(rawOutput.slice(idx + marker.length).trim(), 10) || 0;
    return { status: code, body };
  }
  return { status: 200, body: rawOutput.trim() };
}

/** Lấy tiền tố nhà cung cấp (VD: "oc/" từ "oc/deepseek-v4.1-flash-free") */
export function providerPrefixOf(modelId: string): string {
  const idx = modelId.indexOf('/');
  return idx > 0 ? modelId.slice(0, idx + 1) : '';
}

/** Các mã HTTP được coi là lỗi tạm thời / hết hạn mức → nên tự động dò model khác */
export const SWITCHABLE_HTTP_STATUSES = [402, 404, 429, 500, 502, 503, 504];

export interface DetailedGatewayError {
  status: number;
  message: string;
  errorType?: string;
  providerName?: string;
}

/**
 * Bóc tách lỗi chi tiết từ mọi Gateway (OpenRouter / 9Router / LNC Local).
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

/** Kiểm tra trạng thái hoạt động & xác thực tài khoản trên Gateway (/health) */
export async function checkGatewayHealth(
  cfg: AiGatewayConfig = getAiGatewayConfig()
): Promise<GatewayHealthStatus> {
  try {
    let raw = '';
    if (isAiTauriRuntime()) {
      raw = await invoke<string>('query_ai_gateway', {
        gatewayBaseUrl: cfg.gatewayUrl,
        virtualKey: cfg.virtualKey,
        method: 'GET',
        subPath: '/health',
        bodyJson: '',
      });
    } else {
      const base = cfg.gatewayUrl
        .replace(/\/v1\/chat\/completions\/?$/, '')
        .replace(/\/v1\/?$/, '');
      const res = await fetch(`${base}/health`);
      raw = await res.text();
    }
    const parsed = JSON.parse(raw);
    return {
      ok: Boolean(parsed.ok),
      gateway: parsed.gateway,
      listen: parsed.listen,
      defaultModel: parsed.defaultModel || '',
      mappedUpstreamModel: parsed.mappedUpstreamModel || '',
      authConfigured: Boolean(parsed.authConfigured),
      authMode: parsed.authMode,
      maskedKey: parsed.maskedKey,
      upstreamBaseUrl: parsed.upstreamBaseUrl,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/** Tải danh sách Model từ mọi nguồn Gateway (9Router / OpenRouter / Groq / LNC Local / Custom) */
export async function fetchAccountModelsFromGateway(
  cfg: AiGatewayConfig = getAiGatewayConfig()
): Promise<{
  ok: boolean;
  note?: string;
  models: GatewayModelItem[];
  error?: string;
}> {
  const endpoints = resolveGatewayEndpoints(cfg.gatewayUrl);

  try {
    if (endpoints.isLncLocal) {
      let raw = '';
      if (isAiTauriRuntime()) {
        raw = await invoke<string>('query_ai_gateway', {
          gatewayBaseUrl: cfg.gatewayUrl,
          virtualKey: cfg.virtualKey || '',
          method: 'GET',
          subPath: '/v1/models',
          bodyJson: '',
        });
      } else {
        const res = await fetch(endpoints.modelsUrl);
        raw = await res.text();
      }
      const parsed = JSON.parse(raw);
      return {
        ok: Boolean(parsed.ok),
        note: parsed.note,
        models: Array.isArray(parsed.models) ? rankModelsBestToWorst(parsed.models) : [],
        error: parsed.error,
      };
    }

    let rawBody = '';
    let statusCode = 200;

    if (isAiTauriRuntime()) {
      const out = await invoke<string>('ai_http_request', {
        url: endpoints.modelsUrl,
        apiKey: cfg.virtualKey,
        method: 'GET',
        bodyJson: '',
      });
      const split = splitHttpStatus(out);
      statusCode = split.status;
      rawBody = split.body;
    } else {
      const headers: Record<string, string> = endpoints.isAnthropic
        ? {
            ...(cfg.virtualKey ? { 'x-api-key': cfg.virtualKey } : {}),
            'anthropic-version': '2023-06-01',
            'anthropic-dangerous-direct-browser-access': 'true',
          }
        : cfg.virtualKey
        ? { Authorization: `Bearer ${cfg.virtualKey}` }
        : {};
      const res = await fetch(endpoints.modelsUrl, {
        method: 'GET',
        headers,
      });
      statusCode = res.status;
      rawBody = await res.text();
    }

    if (statusCode >= 400 || !rawBody) {
      const preset = cfg.providerPreset || detectPresetFromUrl(cfg.gatewayUrl);
      const fallback = statusCode !== 401 && statusCode !== 403 ? getPresetInfo(preset)?.fallbackModels : undefined;
      return {
        ok: false,
        models: fallback || [],
        note: fallback?.length
          ? 'Không tải được từ máy chủ — đang hiển thị danh sách model phổ biến dự phòng.'
          : undefined,
        error: `Gateway (${endpoints.modelsUrl}) trả lỗi HTTP ${statusCode}: ${rawBody.slice(0, 300)}`,
      };
    }

    const parsed = JSON.parse(rawBody);
    const rawList: any[] = Array.isArray(parsed?.data)
      ? parsed.data
      : Array.isArray(parsed?.models)
      ? parsed.models
      : Array.isArray(parsed)
      ? parsed
      : [];

    const models: GatewayModelItem[] = rankModelsBestToWorst(
      rawList
        .map((item) => {
          const id = String(item?.id || item?.name || '').replace(/^models\//, '').trim();
          const displayName = String(
            item?.display_name || item?.name || item?.displayName || item?.owned_by || id
          ).trim();
          const description = String(item?.description || '').trim();
          return { id, displayName, description };
        })
        .filter((m) => Boolean(m.id))
    );

    return {
      ok: true,
      note: `Đã tải ${models.length} model/combo từ ${endpoints.modelsUrl} (đã sắp xếp từ mạnh nhất đến yếu nhất). Hãy chọn 1 model bên dưới!`,
      models,
    };
  } catch (err) {
    const preset = cfg.providerPreset || detectPresetFromUrl(cfg.gatewayUrl);
    const fallback = getPresetInfo(preset)?.fallbackModels;
    return {
      ok: false,
      models: fallback || [],
      note: fallback?.length
        ? 'Không kết nối được /models — đang hiển thị danh sách model phổ biến dự phòng.'
        : undefined,
      error: `Không tải được danh sách model từ ${endpoints.modelsUrl}: ${
        err instanceof Error ? err.message : String(err)
      }`,
    };
  }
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

function buildSmartHint(status: number, errorType: string | undefined, model: string, url: string): string {
  if (errorType === 'FreeUsageLimitError') {
    return `Kết nối Gateway đã thông suốt, nhưng nhà cung cấp của model "${model}" đã hết hạn mức miễn phí. Hệ thống sẽ dò model khác đang hoạt động (ưu tiên model mạnh nhất).`;
  }
  if (status === 429) {
    return `Kết nối & API Key đã đúng, nhưng model "${model}" đang bị giới hạn tốc độ / hết hạn mức (HTTP 429). Hãy dùng nút "🔍 Tự Động Dò Model Tốt Nhất Đang Hoạt Động".`;
  }
  if (status === 502 || status === 503 || status === 504) {
    return `Kết nối & API Key đã đúng, nhưng model "${model}" đang quá tải tạm thời (HTTP ${status}). Hãy dùng nút "🔍 Tự Động Dò Model Tốt Nhất Đang Hoạt Động".`;
  }
  if (status === 401 || status === 403) {
    return `API Key không hợp lệ hoặc không có quyền (HTTP ${status}). Hãy kiểm tra lại API Key.`;
  }
  if (status === 402) {
    return `Tài khoản không đủ credit cho model "${model}" (HTTP 402). Hãy nạp thêm credit hoặc dò model miễn phí khác.`;
  }
  if (status === 404) {
    return `Không tìm thấy model "${model}" trên Gateway (HTTP 404). Hãy tải lại danh sách model.`;
  }
  return `Hãy kiểm tra lại URL Gateway (${url}), API Key và tên Model "${model}".`;
}

/** Kiểm tra kết nối toàn diện tới Gateway đang chọn */
export async function testAiGatewayConnection(
  params?: { model?: string; thinkingLevel?: string; fastProbe?: boolean },
  cfg: AiGatewayConfig = getAiGatewayConfig()
): Promise<GatewayConnectionTestResult> {
  const activeModel = (params?.model ?? cfg.model).trim();
  const endpoints = resolveGatewayEndpoints(cfg.gatewayUrl);

  if (!activeModel) {
    return {
      ok: false,
      status: 400,
      latencyMs: 0,
      error: 'Bạn chưa chọn Model AI để kiểm tra.',
      quotaHint:
        'Hãy bấm "Tải Danh Sách Model (/models)" hoặc nhập tên model/combo trước khi bấm Kiểm Tra Kết Nối.',
    };
  }

  if (endpoints.isLncLocal) {
    try {
      const bodyJson = JSON.stringify({
        model: activeModel,
        thinkingLevel: params?.thinkingLevel || cfg.thinkingLevel || 'LOW',
        fastProbe: Boolean(params?.fastProbe),
      });
      let raw = '';
      if (isAiTauriRuntime()) {
        raw = await invoke<string>('query_ai_gateway', {
          gatewayBaseUrl: cfg.gatewayUrl,
          virtualKey: cfg.virtualKey || '',
          method: 'POST',
          subPath: '/v1/test-connection',
          bodyJson,
        });
      } else {
        const res = await fetch(`${endpoints.baseUrl}/test-connection`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: bodyJson,
        });
        raw = await res.text();
      }
      return JSON.parse(raw) as GatewayConnectionTestResult;
    } catch (err) {
      return {
        ok: false,
        error: `Không kết nối được LNC Local Gateway: ${
          err instanceof Error ? err.message : String(err)
        }`,
      };
    }
  }

  const startMs = Date.now();
  const res = await callMasterGatewayCompletion({
    messages: [
      {
        role: 'user',
        content:
          'Hãy trả lời đúng 1 câu ngắn bằng tiếng Việt: "Kết nối Đại Sư Tử Vi AI thông suốt!"',
      },
    ],
    maxTokens: TEST_CONN_MAX_TOKENS,
    skipSystemPrompt: true,
    _noRetry: Boolean(params?.fastProbe),
    cfg: {
      ...cfg,
      model: activeModel,
    },
  });
  const latencyMs = Date.now() - startMs;

  if (res.ok && res.content) {
    return {
      ok: true,
      status: 200,
      latencyMs,
      requestedModel: activeModel,
      targetModel: res.upstreamModel || activeModel,
      sampleReply: res.content,
      message: `Kết nối thành công tới ${endpoints.chatCompletionsUrl} (${latencyMs} ms).`,
    };
  }

  const realStatus = res.status || 400;
  return {
    ok: false,
    status: realStatus,
    latencyMs,
    requestedModel: activeModel,
    targetModel: activeModel,
    errorType: res.errorType,
    error: res.error || `Không gọi được ${endpoints.chatCompletionsUrl}.`,
    quotaHint: buildSmartHint(realStatus, res.errorType, activeModel, endpoints.chatCompletionsUrl),
  };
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
  cfg: AiGatewayConfig,
  opts?: { excludeModels?: string[]; skipProviderPrefix?: string; maxCandidates?: number }
): string[] {
  const exclude = new Set((opts?.excludeModels || []).map((m) => m.trim()).filter(Boolean));
  const skipPrefix = (opts?.skipProviderPrefix || '').trim();
  const limit = opts?.maxCandidates ?? 18;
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
    for (const m of flashes.slice(0, 6)) pushUnique(m.id);
    for (const m of litesAndGemma.slice(0, 8)) pushUnique(m.id);
    for (const m of ranked) pushUnique(m.id);
    return out.slice(0, limit);
  }

  const diverse = interleaveByGroup(ranked, (x) => providerPrefixOf(x.id) || '_root');
  for (const m of diverse) pushUnique(m.id);
  return out.slice(0, limit);
}

/**
 * Tự động dò model đang hoạt động, thử lần lượt từ tốt nhất đến tệ nhất kết hợp loại trừ động.
 */
export async function findWorkingModelOnGateway(
  cfg: AiGatewayConfig = getAiGatewayConfig(),
  opts?: {
    excludeModels?: string[];
    skipProviderPrefix?: string;
    maxCandidates?: number;
    onProgress?: (info: { index: number; total: number; model: string }) => void;
  }
): Promise<FindWorkingModelResult> {
  const tried: FindWorkingModelResult['tried'] = [];
  const listRes = await fetchAccountModelsFromGateway(cfg);
  if (!listRes.ok || listRes.models.length === 0) {
    return {
      ok: false,
      tried,
      error: listRes.error || 'Không tải được danh sách model để dò.',
    };
  }

  const preset = cfg.providerPreset || detectPresetFromUrl(cfg.gatewayUrl);
  const maxCandidates = opts?.maxCandidates ?? 18;
  const queue = buildSmartProbeQueue(listRes.models, cfg, { ...opts, maxCandidates });

  let skipPaidOpenRouter = false;
  let skipGooglePro = false;
  const deadPrefixes = new Set<string>();
  if (opts?.skipProviderPrefix) deadPrefixes.add(opts.skipProviderPrefix);

  let attempted = 0;
  for (let i = 0; i < queue.length; i++) {
    const modelId = queue[i];
    const pfx = providerPrefixOf(modelId);

    if (skipPaidOpenRouter && !/:free\b/i.test(modelId) && modelId !== 'openrouter/free') {
      continue;
    }
    if (skipGooglePro && /\bpro\b|-pro\b/i.test(modelId)) {
      continue;
    }
    if (pfx && deadPrefixes.has(pfx)) {
      continue;
    }

    attempted++;
    opts?.onProgress?.({ index: attempted, total: queue.length, model: modelId });
    const r = await testAiGatewayConnection(
      { model: modelId, thinkingLevel: 'LOW', fastProbe: true },
      { ...cfg, model: modelId }
    );
    if (r.ok) {
      return { ok: true, model: modelId, testResult: r, tried };
    }
    tried.push({ model: modelId, status: r.status, error: r.error });

    if (
      r.status === 401 &&
      (preset === 'claude' || preset === 'openrouter' || preset === 'groq' || preset === 'lnc_google')
    ) {
      return {
        ok: false,
        tried,
        error: `API Key của ${preset.toUpperCase()} không hợp lệ hoặc đã hết hạn (HTTP 401). Hãy kiểm tra lại API Key.`,
      };
    }

    if (preset === 'openrouter' && r.status === 402) {
      skipPaidOpenRouter = true;
    }

    if (preset === 'lnc_google' && r.isZeroQuotaLimit && /\bpro\b|-pro\b/i.test(modelId)) {
      skipGooglePro = true;
    }

    if (
      pfx &&
      preset !== 'openrouter' &&
      (r.errorType === 'FreeUsageLimitError' ||
        r.status === 401 ||
        r.status === 402 ||
        r.status === 403)
    ) {
      deadPrefixes.add(pfx);
    }
  }

  return {
    ok: false,
    tried,
    error: `Đã thử ${tried.length} model (từ mạnh nhất đến yếu nhất, đã tự động lọc nhánh lỗi) nhưng chưa có model nào phản hồi trên ${preset.toUpperCase()}. Hãy xem bảng chi tiết bên dưới hoặc chuyển sang nguồn thay thế (như ⚡ Groq Free).`,
  };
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
  if (errorType === 'FreeUsageLimitError') {
    return 'api_or_model';
  }
  const msg = (errorMsg || '').toLowerCase();
  if (
    /(chưa chọn model|api key|x-api-key|unauthorized|forbidden|invalid.*key|incorrect.*key|authentication|permission|quota|rate.?limit|credit|billing|insufficient|model.*not.*found|does not exist|unknown model)/.test(
      msg
    )
  ) {
    return 'api_or_model';
  }
  return 'system';
}

function extractContentBlocks(value: unknown): string {
  if (typeof value === 'string') return value;
  if (!Array.isArray(value)) return '';
  const parts: string[] = [];
  for (const item of value) {
    if (typeof item === 'string') {
      parts.push(item);
      continue;
    }
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const blockType = typeof obj.type === 'string' ? obj.type.toLowerCase() : '';
    if (blockType === 'thinking' || blockType === 'reasoning' || blockType === 'redacted_thinking') {
      continue;
    }
    if (typeof obj.text === 'string') {
      parts.push(obj.text);
    } else if (typeof obj.content === 'string') {
      parts.push(obj.content);
    }
  }
  return parts.join('');
}

function extractBlockTypes(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  if (value.length === 0) return ['empty_array'];
  const types: string[] = [];
  for (const item of value.slice(0, 6)) {
    if (item && typeof item === 'object' && typeof (item as Record<string, unknown>).type === 'string') {
      types.push(String((item as Record<string, unknown>).type));
    } else {
      types.push(typeof item);
    }
  }
  return types;
}

/** Bóc tách văn bản an toàn từ mọi chuẩn phản hồi Gateway (OpenAI / Anthropic / Responses / Gemini) */
export function extractTextFromGatewayResponse(parsed: any): {
  text: string;
  finishReason?: string;
  contentTypes?: string[];
  outputTokens?: number;
} {
  const finishReasonRaw =
    parsed?.choices?.[0]?.finish_reason ??
    parsed?.stop_reason ??
    parsed?.candidates?.[0]?.finishReason;
  const finishReason = typeof finishReasonRaw === 'string' ? finishReasonRaw : undefined;
  const contentTypes =
    extractBlockTypes(parsed?.content) ??
    extractBlockTypes(parsed?.choices?.[0]?.message?.content);
  const outputTokensRaw =
    parsed?.usage?.output_tokens ??
    parsed?.usage?.completion_tokens ??
    parsed?.usageMetadata?.candidatesTokenCount;
  const outputTokens =
    typeof outputTokensRaw === 'number' && Number.isFinite(outputTokensRaw)
      ? outputTokensRaw
      : undefined;

  const candidates: string[] = [];

  // 1. OpenAI Chat Completions (string hoặc array content parts)
  candidates.push(extractContentBlocks(parsed?.choices?.[0]?.message?.content));
  // 2. OpenAI legacy completions
  if (typeof parsed?.choices?.[0]?.text === 'string') {
    candidates.push(parsed.choices[0].text);
  }
  // 3. Delta fallback
  candidates.push(extractContentBlocks(parsed?.choices?.[0]?.delta?.content));
  // 4. Anthropic Messages API
  candidates.push(extractContentBlocks(parsed?.content));
  // 5. OpenAI Responses API
  if (typeof parsed?.output_text === 'string') {
    candidates.push(parsed.output_text);
  }
  if (Array.isArray(parsed?.output)) {
    const outText = parsed.output.map((item: any) => extractContentBlocks(item?.content)).join('');
    candidates.push(outText);
  }
  // 6. Google Gemini native
  if (Array.isArray(parsed?.candidates?.[0]?.content?.parts)) {
    const geminiText = parsed.candidates[0].content.parts
      .filter((p: any) => !p?.thought && typeof p?.text === 'string')
      .map((p: any) => p.text)
      .join('');
    candidates.push(geminiText);
  }
  // 7. Wrapper dự phòng
  candidates.push(extractContentBlocks(parsed?.message?.content));
  if (typeof parsed?.response === 'string') candidates.push(parsed.response);
  if (typeof parsed?.result === 'string') candidates.push(parsed.result);

  for (const c of candidates) {
    if (typeof c === 'string' && c.trim()) {
      return { text: c.trim(), finishReason, contentTypes, outputTokens };
    }
  }
  return { text: '', finishReason, contentTypes, outputTokens };
}

/**
 * Gửi yêu cầu hoàn thành hội thoại tới AI Gateway (hỗ trợ co giãn max_tokens 402 & retry 503).
 */
export async function callMasterGatewayCompletion(params: {
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
  cfg?: AiGatewayConfig;
  maxTokens?: number;
  skipSystemPrompt?: boolean;
  _retried402?: boolean;
  _noRetry?: boolean;
  _retried503?: boolean;
  _omitThinkingParam?: boolean;
  _retriedMaxTokensLimit?: boolean;
}): Promise<{
  ok: boolean;
  content?: string;
  upstreamModel?: string;
  error?: string;
  status?: number;
  errorType?: string;
  errorCategory?: GatewayErrorCategory;
}> {
  const cfg = params.cfg || getAiGatewayConfig();
  if (!cfg.model || !cfg.model.trim()) {
    return {
      ok: false,
      errorCategory: 'api_or_model',
      error:
        'Chưa chọn Model AI. Hãy mở phần "Cài Đặt Tài Khoản" (ở thanh bên trái) -> mục "✨ Tài Khoản & Gateway AI" để chọn 1 model.',
    };
  }

  const endpoints = resolveGatewayEndpoints(cfg.gatewayUrl);
  const systemText = (cfg.systemPersona || MASTER_TUVI_SYSTEM_PROMPT).trim();
  const explicitMaxTokens =
    params.maxTokens && params.maxTokens > 0 ? params.maxTokens : undefined;

  const hasSystemMsg = params.messages.some((m) => m.role === 'system');
  const openAiMessages =
    hasSystemMsg || params.skipSystemPrompt
      ? params.messages
      : [{ role: 'system' as const, content: systemText }, ...params.messages];

  let payload: Record<string, unknown>;
  if (endpoints.isAnthropic) {
    // Chuẩn Anthropic Messages API: tách role "system" và giữ nguyên thinking theo lựa chọn người dùng
    const inlineSystem = params.messages
      .filter((m) => m.role === 'system')
      .map((m) => m.content.trim())
      .filter(Boolean)
      .join('\n\n');
    const anthropicSystem = inlineSystem || (!params.skipSystemPrompt ? systemText : '');
    const anthropicMessages = params.messages
      .filter((m): m is { role: 'user' | 'assistant'; content: string } => m.role !== 'system')
      .map((m) => ({ role: m.role, content: m.content }));

    const level = cfg.thinkingLevel || 'MEDIUM';
    let anthropicMaxTokens = explicitMaxTokens ?? ANTHROPIC_UNBOUNDED_MAX_TOKENS;
    let thinkingField: Record<string, unknown> | undefined;

    if (!params._omitThinkingParam) {
      if (params.skipSystemPrompt || level === 'LOW') {
        thinkingField = { type: 'disabled' };
      } else if (level === 'HIGH') {
        thinkingField = { type: 'enabled', budget_tokens: ANTHROPIC_HIGH_THINKING_BUDGET };
      } else {
        thinkingField = { type: 'enabled', budget_tokens: ANTHROPIC_MEDIUM_THINKING_BUDGET };
      }
      if (
        thinkingField.type === 'enabled' &&
        typeof thinkingField.budget_tokens === 'number' &&
        anthropicMaxTokens <= thinkingField.budget_tokens
      ) {
        anthropicMaxTokens = thinkingField.budget_tokens + 1024;
      }
    }

    payload = {
      model: cfg.model.trim(),
      max_tokens: anthropicMaxTokens,
      stream: false,
      ...(thinkingField ? { thinking: thinkingField } : {}),
      ...(anthropicSystem ? { system: anthropicSystem } : {}),
      messages: anthropicMessages,
    };
  } else if (endpoints.isLncLocal) {
    payload = {
      model: cfg.model.trim(),
      thinking_level: cfg.thinkingLevel || 'MEDIUM',
      system_prompt: systemText,
      ...(explicitMaxTokens ? { max_tokens: explicitMaxTokens } : {}),
      messages: openAiMessages,
    };
  } else {
    payload = {
      model: cfg.model.trim(),
      ...(explicitMaxTokens ? { max_tokens: explicitMaxTokens } : {}),
      stream: false,
      messages: openAiMessages,
    };
  }

  try {
    let rawBody = '';
    let statusCode = 200;

    if (endpoints.isLncLocal) {
      if (isAiTauriRuntime()) {
        rawBody = await invoke<string>('call_ai_gateway', {
          gatewayUrl: endpoints.chatCompletionsUrl,
          virtualKey: cfg.virtualKey || '',
          payloadJson: JSON.stringify(payload),
        });
      } else {
        const res = await fetch(endpoints.chatCompletionsUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(cfg.virtualKey ? { Authorization: `Bearer ${cfg.virtualKey}` } : {}),
          },
          body: JSON.stringify(payload),
        });
        statusCode = res.status;
        rawBody = await res.text();
      }
    } else if (isAiTauriRuntime()) {
      const out = await invoke<string>('ai_http_request', {
        url: endpoints.chatCompletionsUrl,
        apiKey: cfg.virtualKey,
        method: 'POST',
        bodyJson: JSON.stringify(payload),
      });
      const split = splitHttpStatus(out);
      statusCode = split.status;
      rawBody = split.body;
    } else {
      const fetchHeaders: Record<string, string> = endpoints.isAnthropic
        ? {
            'Content-Type': 'application/json',
            ...(cfg.virtualKey ? { 'x-api-key': cfg.virtualKey } : {}),
            'anthropic-version': '2023-06-01',
            'anthropic-dangerous-direct-browser-access': 'true',
          }
        : {
            'Content-Type': 'application/json',
            ...(cfg.virtualKey ? { Authorization: `Bearer ${cfg.virtualKey}` } : {}),
          };
      const res = await fetch(endpoints.chatCompletionsUrl, {
        method: 'POST',
        headers: fetchHeaders,
        body: JSON.stringify(payload),
      });
      statusCode = res.status;
      rawBody = await res.text();
    }

    let parsed: any = null;
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      return {
        ok: false,
        errorCategory: 'system',
        error: `Gateway (${endpoints.chatCompletionsUrl}) trả về dữ liệu không phải JSON (HTTP ${statusCode}): ${rawBody.slice(
          0,
          250
        )}`,
      };
    }

    if (statusCode >= 400 || parsed?.error) {
      const detail = extractDetailedGatewayError(statusCode, parsed, rawBody);
      const errMsg = detail.message;

      const affordMatch = /can only afford\s+(\d+)/i.exec(String(errMsg));
      if (affordMatch && !params._retried402) {
        const affordTokens = parseInt(affordMatch[1], 10);
        const baseMax = explicitMaxTokens ?? ANTHROPIC_UNBOUNDED_MAX_TOKENS;
        if (affordTokens >= 96) {
          const adjustedMax = Math.max(64, Math.min(baseMax, affordTokens - 64));
          if (adjustedMax < baseMax) {
            return callMasterGatewayCompletion({
              ...params,
              maxTokens: adjustedMax,
              _retried402: true,
            });
          }
        }
      }

      if (
        detail.status === 400 &&
        endpoints.isAnthropic &&
        !params._retriedMaxTokensLimit &&
        /max_tokens/i.test(String(errMsg))
      ) {
        const limitMatch =
          /\b(4096|8192|16384|32768)\b/.exec(String(errMsg)) ??
          /(?:maximum|max|exceeds?)[^0-9]*(\d{3,5})/i.exec(String(errMsg));
        const parsedLimit = limitMatch ? parseInt(limitMatch[1], 10) : ANTHROPIC_FALLBACK_MAX_TOKENS;
        const fallbackMax =
          parsedLimit >= 1024 && parsedLimit < (explicitMaxTokens ?? ANTHROPIC_UNBOUNDED_MAX_TOKENS)
            ? parsedLimit
            : ANTHROPIC_FALLBACK_MAX_TOKENS;
        return callMasterGatewayCompletion({
          ...params,
          maxTokens: fallbackMax,
          _retriedMaxTokensLimit: true,
        });
      }

      if (
        detail.status === 400 &&
        !params._omitThinkingParam &&
        /(thinking|budget_tokens)/i.test(String(errMsg))
      ) {
        return callMasterGatewayCompletion({
          ...params,
          _omitThinkingParam: true,
        });
      }

      if (
        [502, 503, 504].includes(detail.status) &&
        !endpoints.isLncLocal &&
        !params._noRetry &&
        !params._retried503
      ) {
        await new Promise((r) => setTimeout(r, 1500));
        return callMasterGatewayCompletion({ ...params, _retried503: true });
      }

      return {
        ok: false,
        status: detail.status,
        errorType: detail.errorType,
        errorCategory: classifyGatewayError(detail.status, detail.errorType, errMsg),
        error: `Lỗi từ Gateway (${endpoints.chatCompletionsUrl}, HTTP ${detail.status}): ${errMsg}`,
      };
    }

    const extracted = extractTextFromGatewayResponse(parsed);
    if (extracted.text) {
      return {
        ok: true,
        content: extracted.text,
        upstreamModel: parsed?.model || parsed?.upstream_model || cfg.model,
      };
    }

    const hitLengthCap = ['length', 'max_tokens', 'MAX_TOKENS'].includes(
      String(extracted.finishReason || '')
    );
    const protocol = endpoints.isAnthropic
      ? 'anthropic'
      : endpoints.isLncLocal
      ? 'lnc_local'
      : 'openai';
    const topKeys =
      parsed && typeof parsed === 'object' ? Object.keys(parsed).slice(0, 6).join(', ') : '';
    const diagParts = [
      `protocol: ${protocol}`,
      extracted.finishReason ? `finish_reason: ${extracted.finishReason}` : '',
      typeof extracted.outputTokens === 'number' ? `output_tokens: ${extracted.outputTokens}` : '',
      extracted.contentTypes?.length ? `content_types: ${extracted.contentTypes.join(', ')}` : '',
      topKeys ? `keys: ${topKeys}` : '',
    ].filter(Boolean);

    if (hitLengthCap) {
      return {
        ok: false,
        errorCategory: 'api_or_model',
        error: `Model đã dùng hết giới hạn token cho bước suy luận nội bộ (max_tokens) nên chưa xuất được nội dung văn bản. Hãy hạ Cấp độ suy luận về LOW hoặc đổi model khác${
          diagParts.length > 0 ? ` (${diagParts.join('; ')})` : ''
        }.`,
      };
    }

    return {
      ok: false,
      errorCategory: 'system',
      error: `Gateway phản hồi nhưng không có nội dung văn bản${
        diagParts.length > 0 ? ` (${diagParts.join('; ')})` : ''
      }.`,
    };
  } catch (err) {
    return {
      ok: false,
      errorCategory: 'system',
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/** Gọi AI kèm tự động dò & chuyển model khi lỗi 429/503/hết hạn mức */
export async function callWithAutoFailover(params: {
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
}): Promise<{
  ok: boolean;
  content?: string;
  error?: string;
  status?: number;
  errorCategory?: GatewayErrorCategory;
  switchedFrom?: string;
  switchedTo?: string;
}> {
  const cfg = getAiGatewayConfig();
  const first = await callMasterGatewayCompletion({ messages: params.messages, cfg });
  if (first.ok && first.content) return first;
  if (!cfg.model || !isSwitchableModelError(first.status, first.errorType)) return first;

  const found = await findWorkingModelOnGateway(cfg, {
    excludeModels: [cfg.model],
    skipProviderPrefix: first.errorType === 'FreeUsageLimitError' ? providerPrefixOf(cfg.model) : '',
    maxCandidates: 6,
  });
  if (!found.ok || !found.model) return first;

  const newCfg = saveAiGatewayConfig({ model: found.model });
  const second = await callMasterGatewayCompletion({ messages: params.messages, cfg: newCfg });
  if (second.ok && second.content) {
    return { ...second, switchedFrom: cfg.model, switchedTo: found.model };
  }
  return second;
}

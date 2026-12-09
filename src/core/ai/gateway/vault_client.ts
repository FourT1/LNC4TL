// ============================================================================
// ai/gateway/vault_client.ts — [Admin] Client Edge Function `vault-key-escrow` (cấu hình, test, dò Model)
// ============================================================================

import { callSupabaseEdgeFunction } from '../../auth';
import type {
  AiThinkingLevel,
  GatewayModelItem,
  GatewayProviderPreset,
  ServerAiGatewayPublicConfig,
} from '../../types';
import { detectPresetFromUrl } from '../gateway_config';
import { buildSmartHint } from './errors';
import { buildSmartProbeQueue, providerPrefixOf, rankModelsBestToWorst } from './model_ranking';
import { DEFAULT_AI_MODEL, DEFAULT_GOOGLE_DIRECT_URL } from './presets';
import { MASTER_TUVI_SYSTEM_PROMPT } from './system_prompt';
import type { FindWorkingModelResult, GatewayConnectionTestResult } from './types';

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

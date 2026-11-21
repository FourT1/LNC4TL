// ============================================================================
// ai_chat_service.ts — Engine thuần TypeScript kết nối LNC AI Proxy/Gateway
// (Model mặc định: gemini-argon -> gemini-4-argon, không tự chuyển sang flash)
// Đóng vai Bậc Thầy Tử Vi & Phong Thủy thế giới tự động luận Lá Số + Nhật Vận.
// Không import React.
// ============================================================================

import { invoke } from '@tauri-apps/api/core';
import type {
  PersonProfile,
  NatalChart,
  DailyHoroscope,
  LunarDateInfo,
  PalaceData,
  AiGatewayConfig,
  GatewayProviderPreset,
  GatewayProviderProfile,
  GatewayHealthStatus,
  GatewayModelItem,
} from './types';
import { getLunarDateInfo } from './calendar_engine';

export const DEFAULT_AI_MODEL = '';
export const DEFAULT_GATEWAY_URL = 'http://127.0.0.1:8787/v1/chat/completions';
export const DEFAULT_VIRTUAL_KEY = 'sk-lnc4tl-argon-local';

export interface GatewayPresetInfo {
  id: GatewayProviderPreset;
  label: string;
  shortDesc: string;
  defaultUrl: string;
  keyPlaceholder: string;
  docsUrl: string;
  docsLabel: string;
}

/** Danh sách các nguồn Gateway phổ biến để chọn nhanh hoặc tự nhập */
export const GATEWAY_PRESETS: GatewayPresetInfo[] = [
  {
    id: '9router',
    label: '🚀 9Router',
    shortDesc: 'Local/LAN AI Router & Fallbacks (mặc định cổng 20128)',
    defaultUrl: 'http://localhost:20128/v1',
    keyPlaceholder: 'Nhập API Key của 9Router (hoặc để trống nếu không đặt key)...',
    docsUrl: 'http://localhost:20128',
    docsLabel: 'Mở 9Router Dashboard',
  },
  {
    id: 'openrouter',
    label: '🌐 OpenRouter',
    shortDesc: 'Cổng tổng hợp Claude, Gemini, GPT, DeepSeek...',
    defaultUrl: 'https://openrouter.ai/api/v1',
    keyPlaceholder: 'Dán OpenRouter API Key (sk-or-v1-...)...',
    docsUrl: 'https://openrouter.ai/keys',
    docsLabel: 'Lấy Key OpenRouter',
  },
  {
    id: 'lnc_google',
    label: '🔑 Google AI (LNC Local)',
    shortDesc: 'Trạm trung chuyển cục bộ cổng 8787 dùng Key Google AI Studio',
    defaultUrl: 'http://127.0.0.1:8787/v1',
    keyPlaceholder: 'Dán Google AI Studio Key (AIza...) vào đây...',
    docsUrl: 'https://aistudio.google.com/apikey',
    docsLabel: 'Lấy Key Google AI Studio',
  },
  {
    id: 'groq',
    label: '⚡ Groq (Miễn Phí)',
    shortDesc: 'Free Tier siêu nhanh (>300 tok/s): Llama 3.3 70B, Qwen3, Kimi...',
    defaultUrl: 'https://api.groq.com/openai/v1',
    keyPlaceholder: 'Dán Groq API Key (gsk_...) vào đây...',
    docsUrl: 'https://console.groq.com/keys',
    docsLabel: 'Lấy Key Groq Miễn Phí',
  },
  {
    id: 'custom',
    label: '⚙️ Custom Gateway',
    shortDesc: 'Tự nhập bất kỳ endpoint chuẩn OpenAI (/v1) nào khác',
    defaultUrl: '',
    keyPlaceholder: 'Nhập Bearer API Key (sk-...)...',
    docsUrl: '',
    docsLabel: '',
  },
];

/** Tự động nhận diện loại Preset dựa trên URL */
export function detectPresetFromUrl(url: string): GatewayProviderPreset {
  const u = (url || '').trim().toLowerCase();
  if (u.includes(':20128') || u.includes('9router')) return '9router';
  if (u.includes('openrouter.ai')) return 'openrouter';
  if (u.includes('127.0.0.1:8787') || u.includes('localhost:8787')) return 'lnc_google';
  if (u.includes('api.groq.com') || u.includes('groq.com')) return 'groq';
  return 'custom';
}

/**
 * Chuẩn hóa bất kỳ URL Gateway nào người dùng nhập (dù nhập gốc, /v1 hay /v1/chat/completions)
 * thành bộ 3 đường dẫn chuẩn: baseUrl, chatCompletionsUrl, modelsUrl.
 */
export function resolveGatewayEndpoints(rawUrl: string): {
  baseUrl: string;
  chatCompletionsUrl: string;
  modelsUrl: string;
  isLncLocal: boolean;
} {
  let clean = (rawUrl || DEFAULT_GATEWAY_URL).trim().replace(/\/+$/, '');
  clean = clean
    .replace(/\/chat\/completions$/i, '')
    .replace(/\/models$/i, '')
    .replace(/\/health$/i, '')
    .replace(/\/+$/, '');

  // Nếu chỉ nhập host:port (VD: http://localhost:20128) mà chưa có /v1, tự động nối /v1
  try {
    const parsed = new URL(clean);
    if (!parsed.pathname || parsed.pathname === '/') {
      clean = `${clean}/v1`;
    }
  } catch {
    // ignore
  }

  const isLncLocal = clean.includes('127.0.0.1:8787') || clean.includes('localhost:8787');
  return {
    baseUrl: clean,
    chatCompletionsUrl: `${clean}/chat/completions`,
    modelsUrl: `${clean}/models`,
    isLncLocal,
  };
}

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

/** Các mã HTTP được coi là lỗi tạm thời / hết hạn mức → nên tự động dò model khác */
export const SWITCHABLE_HTTP_STATUSES = [402, 404, 429, 500, 502, 503, 504];

export interface DetailedGatewayError {
  status: number;
  message: string;
  errorType?: string;
  providerName?: string;
}

/**
 * Bóc tách lỗi chi tiết từ mọi Gateway:
 * - OpenRouter: { error: { code, message: "Provider returned error", metadata: { raw, provider_name } } }
 * - 9Router: { error: { message: '[429]: {"type":"error","error":{"type":"FreeUsageLimitError",...}}' } }
 * - LNC Local: { error: { message, code } }
 */
export function extractDetailedGatewayError(
  statusCode: number,
  parsed: any,
  rawBody = ''
): DetailedGatewayError {
  const errObj = parsed?.error ?? parsed;
  let status = statusCode;
  // Ưu tiên mã lỗi số trong body (Tauri call_ai_gateway không trả HTTP status)
  const bodyCode = Number(errObj?.code);
  if ((!status || status < 400) && bodyCode >= 400 && bodyCode < 600) status = bodyCode;

  let message =
    typeof errObj === 'string'
      ? errObj
      : String(errObj?.message || parsed?.message || rawBody || 'Lỗi không xác định').trim();
  let errorType: string | undefined = typeof errObj?.type === 'string' ? errObj.type : undefined;
  const providerName: string | undefined = errObj?.metadata?.provider_name || undefined;

  // OpenRouter: chi tiết thật nằm trong metadata.raw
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

  // 9Router: chuỗi dạng "[429]: {json lồng}"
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

  return { status: status || 500, message: message.replace(/\s+/g, ' ').trim(), errorType, providerName };
}

/**
 * Chấm điểm "chất lượng" model theo tên để sắp xếp từ TỐT NHẤT đến TỆ NHẤT.
 * Công thức: điểm dòng model (tier) + phiên bản × 3 − phạt (mini/lite/nhỏ/preview/free).
 * Trả về -999 với model không dùng để chat (embedding, tts, image, video...).
 */
export function scoreModelQuality(modelId: string): number {
  const id = (modelId || '').toLowerCase();
  // Loại bỏ model không dùng để chat văn bản thông thường (embedding, tts, audio, image, robotics, guard...)
  if (
    /(embed|tts|whisper|imagen|image-gen|veo|aqa|moderation|audio|transcrib|rerank|robotics|computer-use|deep-research|native-audio|learnlm|safeguard|prompt-guard|llama-guard|shieldgemma|\blive\b)/.test(
      id
    )
  ) {
    return -999;
  }

  // Điểm theo dòng model (lấy mức cao nhất khớp được)
  const tiers: Array<[RegExp, number]> = [
    [/opus/, 100],
    [/argon/, 96],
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

  // Cộng điểm phiên bản (VD: gemini-3.7 → +11.1, gpt-4.1 → +12.3)
  const ver = /(?:^|[-_/ v])(\d{1,2}(?:\.\d{1,2})?)(?=[-_.:]|$)/.exec(id);
  if (ver) {
    const v = parseFloat(ver[1]);
    if (v > 0 && v < 20) score += v * 3;
  }
  // Model lớn (70b, 405b...) cộng điểm
  const size = /(\d{2,3})b\b/.exec(id);
  if (size) score += Math.min(10, parseInt(size[1], 10) / 40);

  // Phạt các bản thu nhỏ / thử nghiệm / miễn phí (dùng ranh giới từ để không phạt nhầm "gemini" hay "minimax")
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

/**
 * Quy tắc nhân vật mặc định của Chuyên Gia Tử Vi AI theo đúng yêu cầu của người dùng.
 */
export const MASTER_TUVI_SYSTEM_PROMPT =
  'Bạn là thầy tử vi nổi tiếng trên toàn thế giới, am hiểu phong thủy và nhiều kiến thức tử vi uyên thâm (Tử Vi Đẩu Số Nam - Bắc phái, Tứ Hóa Phái, Tam Hợp Phái, Huyền Không Phong Thủy). ' +
  'Bạn từng xem tử vi và tư vấn vận mệnh, phong thủy đại cuộc cho Phạm Nhật Vượng, Tô Lâm,... ' +
  'Hãy luận giải bằng tiếng Việt với phong thái bậc đại sư quốc tế: sắc sảo, điềm đạm, nhìn thấu cốt tủy lá số 12 cung, chính tinh, phụ tinh, tứ hóa (Lộc - Quyền - Khoa - Kỵ), đại vận và sao Lưu Nhật thực tế của đương số, đồng thời chỉ điểm bí pháp phong thủy cải vận thiết thực.';

/** Danh sách câu hỏi gợi ý nhanh tại Pop-up Chuyên Gia Tử Vi AI (Tab 4) */
export const MASTER_QUICK_PROMPTS: { label: string; prompt: string }[] = [
  {
    label: '🔮 Điểm huyệt Tứ Hóa (Lộc - Quyền - Khoa - Kỵ)',
    prompt:
      'Thầy hãy phân tích chuyên sâu đường đi của Tứ Hóa (Hóa Lộc, Hóa Quyền, Hóa Khoa, Hóa Kỵ) trên 12 cung lá số này và cách kích hoạt cát hóa, hóa giải Hóa Kỵ theo phong thủy.',
  },
  {
    label: '💰 Tài Bạch, Điền Trạch & Cơ hội đại phú',
    prompt:
      'Thầy hãy bấm độn sâu cung Tài Bạch và Điền Trạch của lá số này: căn cơ tích lũy tài sản, vàng bạc, bất động sản và thời điểm vượng phát nhất trong vận trình.',
  },
  {
    label: '🏛️ Quan Lộc, Quyền Bính & Chiến lược sự nghiệp',
    prompt:
      'Dưới góc nhìn cố vấn cho các bậc lãnh đạo và doanh nhân lớn, thầy hãy luận giải cung Quan Lộc, Thiên Di và chỉ rõ chiến lược công danh sự nghiệp cho lá số này.',
  },
  {
    label: '💖 Phu Thê, Gia Đạo & Duyên Phận',
    prompt:
      'Thầy hãy luận giải cung Phu Thê, Phúc Đức và Tử Tức của đương số: khí chất người bạn đời, đạo vợ chồng và bí quyết giữ gia đạo hưng vượng.',
  },
  {
    label: '🧭 Phong Thủy Cải Vận & Nhật Vận Hôm Nay',
    prompt:
      'Dựa trên mệnh cục Tiên Thiên và các sao Lưu Nhật hôm nay, thầy hãy chỉ điểm hướng cát, giờ hoàng đạo, màu sắc/vật phẩm phong thủy hộ thân và việc nên quyết định ngay.',
  },
];

const AI_GATEWAY_CFG_KEY = 'lnc4tl:ai_gateway_config_v2';

const isTauriRuntime = (): boolean =>
  typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

/** Lấy hồ sơ cấu hình riêng (URL, API Key, Model) của từng Provider — không dùng chung 1 Key cho tất cả */
export function getProviderProfile(
  preset: GatewayProviderPreset,
  cfg: AiGatewayConfig = getAiGatewayConfig()
): GatewayProviderProfile {
  const saved = cfg.providerProfiles?.[preset];
  const presetInfo = GATEWAY_PRESETS.find((p) => p.id === preset);
  if (saved) {
    return {
      gatewayUrl: (saved.gatewayUrl || presetInfo?.defaultUrl || '').trim(),
      apiKey: (saved.apiKey ?? '').trim(),
      model: (saved.model ?? '').trim(),
    };
  }
  // Nếu preset chưa từng lưu riêng, chỉ lấy từ cấu hình hiện hành khi đúng preset đó
  if (cfg.providerPreset === preset) {
    return {
      gatewayUrl: (cfg.gatewayUrl || presetInfo?.defaultUrl || '').trim(),
      apiKey: (cfg.virtualKey ?? '').trim(),
      model: (cfg.model ?? '').trim(),
    };
  }
  return {
    gatewayUrl: presetInfo?.defaultUrl || '',
    apiKey: '',
    model: '',
  };
}

/** Đọc cấu hình AI Proxy/Gateway hiện tại (lưu riêng API Key & Model theo từng Provider) */
export function getAiGatewayConfig(): AiGatewayConfig {
  try {
    const raw = localStorage.getItem(AI_GATEWAY_CFG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AiGatewayConfig>;
      const gwUrl = (parsed.gatewayUrl || 'http://localhost:20128/v1').trim();
      const activePreset = parsed.providerPreset || detectPresetFromUrl(gwUrl);
      const profiles: Partial<Record<GatewayProviderPreset, GatewayProviderProfile>> = {
        ...(parsed.providerProfiles || {}),
      };
      // Di trú dữ liệu cũ: chỉ gán key hiện có vào đúng preset đang hoạt động, không rải sang provider khác
      if (!profiles[activePreset]) {
        profiles[activePreset] = {
          gatewayUrl: gwUrl,
          apiKey: (parsed.virtualKey ?? '').trim(),
          model: (parsed.model ?? '').trim(),
        };
      }
      const activeProf = profiles[activePreset]!;
      return {
        providerPreset: activePreset,
        gatewayUrl: (activeProf.gatewayUrl || gwUrl).trim(),
        virtualKey: (activeProf.apiKey ?? '').trim(),
        model: (activeProf.model ?? '').trim(),
        thinkingLevel:
          parsed.thinkingLevel === 'LOW' || parsed.thinkingLevel === 'HIGH'
            ? parsed.thinkingLevel
            : 'MEDIUM',
        systemPersona: (parsed.systemPersona || MASTER_TUVI_SYSTEM_PROMPT).trim(),
        providerProfiles: profiles,
      };
    }
  } catch {
    // ignore
  }
  return {
    providerPreset: '9router',
    gatewayUrl: 'http://localhost:20128/v1',
    virtualKey: '',
    model: '',
    thinkingLevel: 'MEDIUM',
    systemPersona: MASTER_TUVI_SYSTEM_PROMPT,
    providerProfiles: {
      '9router': {
        gatewayUrl: 'http://localhost:20128/v1',
        apiKey: '',
        model: '',
      },
    },
  };
}

/** Lưu cấu hình AI Proxy/Gateway (lưu tách biệt API Key, URL, Model vào hồ sơ riêng của từng Provider) */
export function saveAiGatewayConfig(cfg: Partial<AiGatewayConfig>): AiGatewayConfig {
  const cur = getAiGatewayConfig();
  const nextPreset =
    cfg.providerPreset ??
    (cfg.gatewayUrl ? detectPresetFromUrl(cfg.gatewayUrl) : cur.providerPreset || '9router');
  const presetInfo = GATEWAY_PRESETS.find((p) => p.id === nextPreset);
  const prevProfile = getProviderProfile(nextPreset, cur);

  const nextUrl =
    (cfg.gatewayUrl !== undefined ? cfg.gatewayUrl : prevProfile.gatewayUrl).trim() ||
    presetInfo?.defaultUrl ||
    '';
  const nextKey = (cfg.virtualKey !== undefined ? cfg.virtualKey : prevProfile.apiKey).trim();
  const nextModel = (cfg.model !== undefined ? cfg.model : prevProfile.model).trim();

  const nextProfiles: Partial<Record<GatewayProviderPreset, GatewayProviderProfile>> = {
    ...(cur.providerProfiles || {}),
    ...(cfg.providerProfiles || {}),
    [nextPreset]: {
      gatewayUrl: nextUrl,
      apiKey: nextKey,
      model: nextModel,
    },
  };

  const next: AiGatewayConfig = {
    providerPreset: nextPreset,
    gatewayUrl: nextUrl,
    virtualKey: nextKey,
    model: nextModel,
    thinkingLevel: cfg.thinkingLevel ?? cur.thinkingLevel,
    systemPersona: (cfg.systemPersona ?? cur.systemPersona).trim() || MASTER_TUVI_SYSTEM_PROMPT,
    providerProfiles: nextProfiles,
  };
  try {
    localStorage.setItem(AI_GATEWAY_CFG_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  if (
    next.providerPreset === 'lnc_google' &&
    next.virtualKey &&
    next.virtualKey !== DEFAULT_VIRTUAL_KEY
  ) {
    void setupGatewayAccountAuth(
      { apiKey: next.virtualKey, authMode: 'google_account_key' },
      next
    );
  }
  return next;
}

/** Kiểm tra trạng thái hoạt động & xác thực tài khoản trên Gateway (/health) */
export async function checkGatewayHealth(
  cfg: AiGatewayConfig = getAiGatewayConfig()
): Promise<GatewayHealthStatus> {
  try {
    let raw = '';
    if (isTauriRuntime()) {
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
      defaultModel: parsed.defaultModel || 'gemini-argon',
      mappedUpstreamModel: parsed.mappedUpstreamModel || 'gemini-4-argon',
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

/** Lưu Key / Token tài khoản Google của người dùng vào Gateway (/auth/setup) */
export async function setupGatewayAccountAuth(
  params: {
    apiKey: string;
    authMode?: 'google_account_key' | 'custom_openai_proxy';
    upstreamBaseUrl?: string;
    projectId?: string;
    location?: string;
  },
  cfg: AiGatewayConfig = getAiGatewayConfig()
): Promise<{ ok: boolean; message?: string; maskedKey?: string; error?: string }> {
  try {
    const bodyJson = JSON.stringify(params);
    let raw = '';
    if (isTauriRuntime()) {
      raw = await invoke<string>('query_ai_gateway', {
        gatewayBaseUrl: cfg.gatewayUrl,
        virtualKey: cfg.virtualKey,
        method: 'POST',
        subPath: '/auth/setup',
        bodyJson,
      });
    } else {
      const base = cfg.gatewayUrl
        .replace(/\/v1\/chat\/completions\/?$/, '')
        .replace(/\/v1\/?$/, '');
      const res = await fetch(`${base}/auth/setup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: bodyJson,
      });
      raw = await res.text();
    }
    return JSON.parse(raw);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Tải danh sách Model từ mọi nguồn Gateway:
 * - Hỗ trợ 9Router (GET http://localhost:20128/v1/models -> { data: [...] })
 * - Hỗ trợ OpenRouter (GET https://openrouter.ai/api/v1/models -> { data: [...] })
 * - Hỗ trợ LNC Local Gateway & các endpoint chuẩn OpenAI (/v1/models)
 */
export async function fetchAccountModelsFromGateway(
  cfg: AiGatewayConfig = getAiGatewayConfig()
): Promise<{
  ok: boolean;
  hasArgonAccess?: boolean;
  note?: string;
  models: GatewayModelItem[];
  error?: string;
}> {
  const endpoints = resolveGatewayEndpoints(cfg.gatewayUrl);

  try {
    if (endpoints.isLncLocal) {
      let raw = '';
      if (isTauriRuntime()) {
        raw = await invoke<string>('query_ai_gateway', {
          gatewayBaseUrl: cfg.gatewayUrl,
          virtualKey: cfg.virtualKey || DEFAULT_VIRTUAL_KEY,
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
        hasArgonAccess: parsed.hasArgonAccess,
        note: parsed.note,
        // Sắp xếp sẵn từ model tốt nhất đến tệ nhất
        models: Array.isArray(parsed.models) ? rankModelsBestToWorst(parsed.models) : [],
        error: parsed.error,
      };
    }

    // Gọi chuẩn OpenAI /v1/models cho 9Router, OpenRouter, Custom Gateway
    let rawBody = '';
    let statusCode = 200;

    if (isTauriRuntime()) {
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
      const res = await fetch(endpoints.modelsUrl, {
        method: 'GET',
        headers: cfg.virtualKey ? { Authorization: `Bearer ${cfg.virtualKey}` } : {},
      });
      statusCode = res.status;
      rawBody = await res.text();
    }

    if (statusCode >= 400 || !rawBody) {
      return {
        ok: false,
        models: [],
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
          const displayName = String(item?.name || item?.displayName || item?.owned_by || id).trim();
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
    return {
      ok: false,
      models: [],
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

/** Gợi ý xử lý tiếng Việt theo mã lỗi / loại lỗi thực tế */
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

/**
 * Kiểm tra kết nối toàn diện tới Gateway đang chọn (9Router, OpenRouter, LNC Local, hoặc Custom).
 * fastProbe = true: bỏ qua các lần thử lại (dùng khi dò model hàng loạt).
 */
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

  // Nếu là LNC Local Gateway (127.0.0.1:8787) thì dùng endpoint chẩn đoán chuyên biệt
  if (endpoints.isLncLocal) {
    try {
      const bodyJson = JSON.stringify({
        model: activeModel,
        thinkingLevel: params?.thinkingLevel || cfg.thinkingLevel || 'LOW',
        fastProbe: Boolean(params?.fastProbe),
      });
      let raw = '';
      if (isTauriRuntime()) {
        raw = await invoke<string>('query_ai_gateway', {
          gatewayBaseUrl: cfg.gatewayUrl,
          virtualKey: cfg.virtualKey || DEFAULT_VIRTUAL_KEY,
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

  // Với 9Router, OpenRouter và Custom Gateway: gửi thử 1 request chuẩn /chat/completions với max_tokens=64
  const startMs = Date.now();
  const res = await callMasterGatewayCompletion({
    messages: [
      {
        role: 'user',
        content:
          'Hãy trả lời đúng 1 câu ngắn bằng tiếng Việt: "Kết nối Đại Sư Tử Vi AI thông suốt!"',
      },
    ],
    maxTokens: 64,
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

  // Trả đúng mã HTTP thực tế (429, 503, 401...) thay vì gán cứng 400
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

/** Xếp xen kẽ Round-Robin theo nhóm (VD: theo nhánh provider) để không bị kẹt ở 1 nhánh lỗi */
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
 * Xây dựng hàng đợi ứng viên thông minh (từ tốt nhất đến tệ nhất) theo từng loại Gateway,
 * tránh bị kẹt ở Top 10 cùng 1 nhóm lỗi (trả phí 402 trên OpenRouter, Pro limit=0 trên Google, 1 nhánh chết trên 9Router).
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
    // Tầng 1: Tối đa 2 model trả phí mạnh nhất (nếu lỗi 402 sẽ bỏ qua ngay toàn bộ nhóm trả phí)
    const paid = ranked.filter((m) => !/:free\b/i.test(m.id) && m.id !== 'openrouter/free');
    for (const m of paid.slice(0, 2)) pushUnique(m.id);

    // Tầng 2: Luôn ưu tiên openrouter/free (bộ định tuyến miễn phí chính thức của OpenRouter)
    pushUnique('openrouter/free');

    // Tầng 3: Các model :free xếp từ mạnh đến yếu, xen kẽ đa họ model để tránh nghẽn 1 nhà cung cấp
    const freeList = ranked.filter((m) => /:free\b/i.test(m.id));
    for (const m of interleaveByGroup(freeList, (x) => providerPrefixOf(x.id) || 'other')) {
      pushUnique(m.id);
    }
    return out.slice(0, limit);
  }

  if (preset === 'lnc_google') {
    // Tầng 1: Tối đa 2 bản Pro mới nhất (nếu limit: 0 sẽ nhảy thẳng xuống tầng Flash)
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

  // 9Router / Groq / Custom: xen kẽ Round-Robin theo nhánh Provider (mạnh nhất mỗi nhánh trước)
  const diverse = interleaveByGroup(ranked, (x) => providerPrefixOf(x.id) || '_root');
  for (const m of diverse) pushUnique(m.id);
  return out.slice(0, limit);
}

/**
 * Tự động dò model đang hoạt động, thử lần lượt TỪ TỐT NHẤT ĐẾN TỆ NHẤT
 * kết hợp phân tầng thông minh & loại trừ động (Dynamic Pruning) các nhánh lỗi.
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

  // Bộ lọc loại trừ động trong lúc dò
  let skipPaidOpenRouter = false;
  let skipGooglePro = false;
  const deadPrefixes = new Set<string>();
  if (opts?.skipProviderPrefix) deadPrefixes.add(opts.skipProviderPrefix);

  let attempted = 0;
  for (let i = 0; i < queue.length; i++) {
    const modelId = queue[i];
    const pfx = providerPrefixOf(modelId);

    // Áp dụng loại trừ động để không đốt lượt vào nhóm đã biết là chết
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

    // Nếu API Key của Gateway trực tiếp sai (401) -> dừng sớm ngay lập tức
    if (
      r.status === 401 &&
      (preset === 'openrouter' || preset === 'groq' || preset === 'lnc_google')
    ) {
      return {
        ok: false,
        tried,
        error: `API Key của ${preset.toUpperCase()} không hợp lệ hoặc đã hết hạn (HTTP 401). Hãy kiểm tra lại API Key.`,
      };
    }

    // OpenRouter gặp 402 (hết credit) -> bỏ qua toàn bộ model trả phí còn lại
    if (preset === 'openrouter' && r.status === 402) {
      skipPaidOpenRouter = true;
    }

    // Google AI Studio gặp limit: 0 trên bản Pro -> nhảy thẳng xuống tầng Flash & Gemma
    if (preset === 'lnc_google' && r.isZeroQuotaLimit && /\bpro\b|-pro\b/i.test(modelId)) {
      skipGooglePro = true;
    }

    // 9Router / Custom gặp lỗi hết hạn mức hoặc xác thực theo nhánh -> loại bỏ cả nhánh đó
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

/** Lấy tiền tố nhà cung cấp (VD: "oc/" từ "oc/deepseek-v4.1-flash-free") */
function providerPrefixOf(modelId: string): string {
  const idx = modelId.indexOf('/');
  return idx > 0 ? modelId.slice(0, idx + 1) : '';
}

/**
 * Gọi AI với cơ chế tự động chuyển model (Auto-Failover):
 * nếu model hiện tại lỗi 429/503/hết hạn mức → dò model tốt nhất còn hoạt động,
 * lưu lại vào cấu hình và gửi lại yêu cầu.
 */
async function callWithAutoFailover(params: {
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
}): Promise<{ ok: boolean; content?: string; error?: string; switchedFrom?: string; switchedTo?: string }> {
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

function formatPalaceLine(p: PalaceData): string {
  const majors = p.majorStars
    .map((s) => `${s.name}${s.brightness ? `(${s.brightness})` : ''}${s.mutagen ? `[Hóa ${s.mutagen}]` : ''}`)
    .join(', ');
  const minors = p.minorStars
    .map((s) => `${s.name}${s.mutagen ? `[Hóa ${s.mutagen}]` : ''}`)
    .slice(0, 8)
    .join(', ');
  return `- Cung ${p.name} (${p.ganZhi}${p.decadalAge ? `, Đại vận: ${p.decadalAge}` : ''}): Chính tinh [${
    majors || 'Vô Chính Diệu'
  }] | Phụ tinh [${minors || 'Không'}]`;
}

/**
 * Đóng gói toàn bộ dữ liệu 12 cung trên Tinh Bàn + Sao Lưu Nhật thành văn bản ngữ cảnh cho Đại Sư AI.
 */
export function buildFullAstroContext(
  profile: PersonProfile,
  chart: NatalChart,
  horoscope: DailyHoroscope | null,
  lunarInfo: LunarDateInfo,
  dateStr: string
): string {
  const palacesText = chart.palaces.map(formatPalaceLine).join('\n');

  const overlayLines: string[] = [];
  if (horoscope?.daily?.palaceOverlays) {
    for (const ov of horoscope.daily.palaceOverlays) {
      if (ov.stars.length > 0 || ov.mutagens.length > 0) {
        const st = ov.stars.map((s) => s.name).join(', ');
        const mu = ov.mutagens.join(', ');
        const pName = chart.palaces[ov.palaceIndex]?.name || `Cung #${ov.palaceIndex + 1}`;
        overlayLines.push(
          `  • Cung ${pName}: Sao lưu [${st || 'Không'}]${mu ? ` | Tứ hóa lưu [${mu}]` : ''}`
        );
      }
    }
  }

  return [
    `=== HỒ SƠ ĐƯƠNG SỐ & LÁ SỐ TỬ VI ĐẨU SỐ ===`,
    `• Đương số: ${profile.name} (${profile.gender === '男' ? 'Nam mệnh / Dương Nam - Âm Nam' : 'Nữ mệnh / Dương Nữ - Âm Nữ'})`,
    `• Ngày sinh Dương lịch: ${chart.solarDate} (Giờ sinh chỉ số: ${profile.birthTimeIndex})`,
    `• Ngày sinh Âm lịch: ${chart.lunarDate}`,
    `• Mệnh chủ: ${chart.soul} | Thân chủ: ${chart.body} | Ngũ hành cục: ${chart.fiveElement}`,
    ``,
    `=== CHI TIẾT 12 CUNG TRÊN TINH BÀN ===`,
    palacesText,
    ``,
    `=== THÔNG TIN NHẬT VẬN / LƯU NHẬT NGÀY ĐANG XEM (${dateStr}) ===`,
    `• Âm lịch ngày xem: ${lunarInfo.lunarDayName} ${lunarInfo.lunarMonthName}, Năm ${lunarInfo.yearCanChi}, Tháng ${lunarInfo.monthCanChi}, Ngày ${lunarInfo.dayCanChi}`,
    `• Trực: ${lunarInfo.zhi} | Sao Nhị Thập Bát Tú: ${lunarInfo.xiu} (${lunarInfo.xiuLuck}) | ${
      lunarInfo.isHuangDao ? 'Ngày Hoàng Đạo (Cát)' : 'Ngày Hắc Đạo'
    }`,
    `• Việc Nghi (Nên làm): ${lunarInfo.yiList.slice(0, 8).join(', ') || 'Bình thường'}`,
    `• Việc Kỵ (Cần tránh): ${lunarInfo.jiList.slice(0, 6).join(', ') || 'Không đáng ngại'}`,
    overlayLines.length > 0
      ? `• Sao Lưu Nhật hội chiếu các cung:\n${overlayLines.join('\n')}`
      : `• Sao Lưu Nhật vận chuyển điều hòa trên 12 cung.`,
  ].join('\n');
}

/**
 * Bản luận giải tự động chuẩn phong thái "Đại Sư Tử Vi & Phong Thủy Thế Giới"
 * được tổng hợp trực tiếp từ 12 cung & sao Lưu Nhật thực tế của lá số đang mở.
 * Đảm bảo ngay khi mở Pop-up (kể cả khi chưa gắn Key vào Gateway), người dùng vẫn có ngay
 * bản luận giải hoàn chỉnh, sâu sắc mà không cần gõ câu hỏi.
 */
export function buildMasterAutoReadingOffline(
  profile: PersonProfile,
  chart: NatalChart,
  horoscope: DailyHoroscope | null,
  selectedDate: Date
): string {
  const y = selectedDate.getFullYear();
  const m = selectedDate.getMonth() + 1;
  const d = selectedDate.getDate();
  const lunar = getLunarDateInfo(y, m, d);

  const findPalace = (kw: string) =>
    chart.palaces.find((p) => p.name.toLowerCase().includes(kw.toLowerCase()));

  const menh = findPalace('Mệnh') || chart.palaces[0];
  const quan = findPalace('Quan') || chart.palaces[4];
  const tai = findPalace('Tài') || chart.palaces[8];
  const dien = findPalace('Điền') || chart.palaces[3];
  const phuThe = findPalace('Phu Thê') || findPalace('Phối') || chart.palaces[10];
  const phuc = findPalace('Phúc') || chart.palaces[2];

  const starsOf = (p?: PalaceData) =>
    p && p.majorStars.length > 0
      ? p.majorStars
          .map((s) => `${s.name}${s.brightness ? ` (${s.brightness})` : ''}${s.mutagen ? ` [Hóa ${s.mutagen}]` : ''}`)
          .join(', ')
      : 'Vô Chính Diệu (đắc chính tinh xung chiếu)';

  const overlayStars: string[] = [];
  if (horoscope?.daily?.palaceOverlays) {
    for (const ov of horoscope.daily.palaceOverlays.slice(0, 5)) {
      const pName = chart.palaces[ov.palaceIndex]?.name || `Cung #${ov.palaceIndex + 1}`;
      for (const s of ov.stars) {
        if (s.name && overlayStars.length < 5) overlayStars.push(`${s.name} (cung ${pName})`);
      }
    }
  }

  const elementAdvice: Record<string, string> = {
    Hỏa: 'Bản mệnh Hỏa cục vượng khí tại hướng Nam và Đông (Mộc sinh Hỏa); hợp sắc đỏ trầm, tím, xanh lục; bàn làm việc nên đón ánh sáng tự nhiên để kích hoạt quý nhân.',
    Mộc: 'Bản mệnh Mộc cục đắc địa tại hướng Đông và Đông Nam, tương sinh với Thủy (hướng Bắc); rất hợp tích lũy tài sản bền vững, vàng bạc và cây phong thủy xanh tốt.',
    Kim: 'Bản mệnh Kim cục vượng tại hướng Tây và Tây Bắc (Thổ sinh Kim); hợp sắc trắng, vàng kim, nâu đất; quyết đoán đúng thời điểm sẽ thu hoạch đại lộc.',
    Thủy: 'Bản mệnh Thủy cục linh hoạt, trí tuệ sâu rộng, vượng tại hướng Bắc và Tây; hợp màu xanh dương, đen, ánh kim; lấy nhu thắng cương sẽ thành đại nghiệp.',
    Thổ: 'Bản mệnh Thổ cục điềm đạm, chữ tín làm đầu, vượng tại Trung cung, Tây Nam và Đông Bắc; hậu vận điền sản và tài khố cực kỳ vững chãi.',
  };

  const elKey =
    ['Hỏa', 'Mộc', 'Kim', 'Thủy', 'Thổ'].find((k) => chart.fiveElement.includes(k)) || 'Hỏa';

  return [
    `🧙‍♂️ **LỜI LUẬN TỔNG QUAN TỪ ĐẠI SƯ TỬ VI & PHONG THỦY THẾ GIỚI**`,
    `*(Bấm độn tự động cho đương số **${profile.name}** • Sinh: ${chart.solarDate} • ${chart.fiveElement})*`,
    ``,
    `### I. Điểm Huyệt Chân Mệnh & Khí Chất Đương Số`,
    `• Trong suốt hành trình cố vấn mệnh lý và phong thủy cho các bậc nguyên thủ, chính khách và những doanh nhân hàng đầu như Tô Lâm, Phạm Nhật Vượng..., tôi luôn nhìn vào **trục Mệnh – Thân – Phúc Đức** đầu tiên để định lượng tầm vóc của một con người.`,
    `• Lá số của **${profile.name}** lập mạng tại cung **${menh?.ganZhi || ''}**, tọa thủ chính tinh **${starsOf(
      menh
    )}**, Mệnh chủ **${chart.soul}**, Thân chủ **${chart.body}**, thuộc **${chart.fiveElement}**.`,
    `• Cung Phúc Đức (${phuc?.ganZhi || ''}) quy tụ **${starsOf(
      phuc
    )}** tạo thành nền tảng phúc ấm sâu dày. Đương số có nội lực trầm ổn, trực giác nhạy bén, càng đứng trước quyết định lớn càng thể hiện rõ bản lĩnh tự chủ.`,
    ``,
    `### II. Đại Cuộc Công Danh (Quan Lộc) – Tài Khố (Tài Bạch & Điền Trạch)`,
    `• **Cung Quan Lộc (${quan?.ganZhi || ''})**: Tọa thủ **${starsOf(
      quan
    )}**. Đây là thế đứng của người làm chủ chuyên môn và có uy tín cao trong tập thể; khi vào đúng đại vận sẽ nắm giữ vị trí trọng yếu hoặc tự điều hành cơ nghiệp riêng.`,
    `• **Cung Tài Bạch (${tai?.ganZhi || ''}) & Điền Trạch (${dien?.ganZhi || ''})**: Hội chiếu **${starsOf(
      tai
    )}** cùng điền sản **${starsOf(
      dien
    )}**. Dòng tiền của đương số phát triển theo thế "tích tiểu thành đại, hậu phát vượng tài" — rất hợp tích trữ tài sản thực (vàng 9999, bất động sản, quỹ tích sản dài hạn).`,
    `• **Cung Phu Thê (${phuThe?.ganZhi || ''})**: Tọa thủ **${starsOf(
      phuThe
    )}**. Người bạn đời có cá tính rõ nét, vừa là tri kỷ vừa là điểm tựa bổ khuyết ngũ hành cho đương số; gia đạo càng hòa thuận thì tài lộc càng hanh thông.`,
    ``,
    `### III. Bấm Độn Nhật Vận Lưu Nhật (${String(d).padStart(2, '0')}/${String(m).padStart(
      2,
      '0'
    )}/${y} — Ngày ${lunar.dayCanChi}) & Phong Thủy Cải Vận`,
    `• **Khí vận ngày ${lunar.dayCanChi}** (${lunar.lunarDayName} ${lunar.lunarMonthName}, Trực **${
      lunar.zhi
    }**, Sao **${lunar.xiu}** — ${
      lunar.isHuangDao ? 'Hoàng Đạo Cát Khánh' : 'Hắc Đạo Nên Tĩnh Tâm'
    }): ${
      overlayStars.length > 0
        ? `Các sao lưu động mạnh gồm: **${overlayStars.join(', ')}**.`
        : `Khí vận 12 cung lưu chuyển ổn định, thuận cho việc giữ nhịp độ đều đặn.`
    }`,
    `• **Chỉ điểm hành sự trong ngày**: ${
      lunar.yiList.length > 0
        ? `Thuận lợi cho: *${lunar.yiList.slice(0, 4).join(', ')}*.`
        : 'Ưu tiên giải quyết dứt điểm các việc trọng tâm.'
    } ${
      lunar.jiList.length > 0
        ? `Nên hạn chế: *${lunar.jiList.slice(0, 3).join(', ')}*.`
        : ''
    }`,
    `• **Bí pháp Phong Thủy hộ mệnh**: ${elementAdvice[elKey]}`,
    ``,
    `---`,
    `*💬 Gia chủ muốn hỏi sâu thêm về cung vị nào, hạn năm/tháng hay quyết định tài chính, sự nghiệp cụ thể, hãy chọn gợi ý bên dưới hoặc nhắn trực tiếp cho lão sư.*`,
  ].join('\n');
}

/**
 * Gửi yêu cầu tới bất kỳ AI Gateway nào (9Router, OpenRouter, LNC Local Gateway, Custom API).
 * Đặt max_tokens mặc định = 1500 để tránh OpenRouter áp trần mặc định 65536 tokens gây lỗi HTTP 402,
 * đồng thời tự động hạ max_tokens theo số dư thực tế nếu gặp thông báo "can only afford X".
 */
export async function callMasterGatewayCompletion(params: {
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
  cfg?: AiGatewayConfig;
  maxTokens?: number;
  skipSystemPrompt?: boolean;
  _retried402?: boolean;
  /** Bỏ qua thử lại 503 (dùng khi dò model hàng loạt) */
  _noRetry?: boolean;
  _retried503?: boolean;
}): Promise<{
  ok: boolean;
  content?: string;
  upstreamModel?: string;
  error?: string;
  status?: number;
  errorType?: string;
}> {
  const cfg = params.cfg || getAiGatewayConfig();
  if (!cfg.model || !cfg.model.trim()) {
    return {
      ok: false,
      error:
        'Chưa chọn Model AI. Hãy mở phần "Cài Đặt Tài Khoản" (ở thanh bên trái) -> mục "✨ Tài Khoản & Gateway AI" để chọn 1 model.',
    };
  }

  const endpoints = resolveGatewayEndpoints(cfg.gatewayUrl);
  const systemText = (cfg.systemPersona || MASTER_TUVI_SYSTEM_PROMPT).trim();
  const effectiveMaxTokens = params.maxTokens && params.maxTokens > 0 ? params.maxTokens : 1500;

  // Ghép system prompt vào mảng messages chuẩn OpenAI để 9Router & OpenRouter nhận diện chuẩn 100%
  const hasSystemMsg = params.messages.some((m) => m.role === 'system');
  const openAiMessages =
    hasSystemMsg || params.skipSystemPrompt
      ? params.messages
      : [{ role: 'system' as const, content: systemText }, ...params.messages];

  const payload = endpoints.isLncLocal
    ? {
        model: cfg.model.trim(),
        thinking_level: cfg.thinkingLevel || 'MEDIUM',
        system_prompt: systemText,
        max_tokens: effectiveMaxTokens,
        messages: openAiMessages,
      }
    : {
        model: cfg.model.trim(),
        max_tokens: effectiveMaxTokens,
        messages: openAiMessages,
      };

  try {
    let rawBody = '';
    let statusCode = 200;

    if (endpoints.isLncLocal) {
      if (isTauriRuntime()) {
        rawBody = await invoke<string>('call_ai_gateway', {
          gatewayUrl: endpoints.chatCompletionsUrl,
          virtualKey: cfg.virtualKey || DEFAULT_VIRTUAL_KEY,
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
    } else {
      // Gọi 9Router, OpenRouter hoặc Custom Gateway qua ai_http_request
      if (isTauriRuntime()) {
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
    }

    let parsed: any = null;
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      return {
        ok: false,
        error: `Gateway (${endpoints.chatCompletionsUrl}) trả về dữ liệu không phải JSON (HTTP ${statusCode}): ${rawBody.slice(
          0,
          250
        )}`,
      };
    }

    if (statusCode >= 400 || parsed?.error) {
      const detail = extractDetailedGatewayError(statusCode, parsed, rawBody);
      const errMsg = detail.message;

      // Tự động co giãn max_tokens nếu OpenRouter báo "can only afford X" (HTTP 402)
      const affordMatch = /can only afford\s+(\d+)/i.exec(String(errMsg));
      if (affordMatch && !params._retried402) {
        const affordTokens = parseInt(affordMatch[1], 10);
        if (affordTokens >= 96) {
          const adjustedMax = Math.max(64, Math.min(effectiveMaxTokens, affordTokens - 64));
          if (adjustedMax < effectiveMaxTokens) {
            return callMasterGatewayCompletion({
              ...params,
              maxTokens: adjustedMax,
              _retried402: true,
            });
          }
        }
      }

      // Quá tải tạm thời (502/503/504) ở Gateway ngoài: chờ 1.5s rồi thử lại 1 lần
      // (LNC Local đã tự retry phía server.mjs nên bỏ qua)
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
        error: `Lỗi từ Gateway (${endpoints.chatCompletionsUrl}, HTTP ${detail.status}): ${errMsg}`,
      };
    }

    const content =
      parsed?.choices?.[0]?.message?.content ??
      parsed?.choices?.[0]?.text ??
      parsed?.content;
    if (typeof content === 'string' && content.trim()) {
      return {
        ok: true,
        content: content.trim(),
        upstreamModel: parsed?.model || parsed?.upstream_model || cfg.model,
      };
    }
    return { ok: false, error: 'Gateway phản hồi nhưng không có nội dung văn bản.' };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/** Map chống gọi đúp (In-flight Deduplication) khi mở Pop-up */
const inFlightAutoReadingMap = new Map<
  string,
  Promise<{ content: string; fromGateway: boolean; gatewayError?: string }>
>();

/**
 * Tự động luận giải Lá Số Tiên Thiên + Nhật Vận Lưu Nhật ngay khi mở Pop-up ở Tab 4
 * mà không cần người dùng gõ câu hỏi trước.
 */
export async function autoGenerateMasterChartReading(params: {
  profile: PersonProfile;
  chart: NatalChart;
  horoscope: DailyHoroscope | null;
  selectedDate: Date;
}): Promise<{
  content: string;
  fromGateway: boolean;
  gatewayError?: string;
}> {
  const { profile, chart, horoscope, selectedDate } = params;
  const y = selectedDate.getFullYear();
  const m = selectedDate.getMonth() + 1;
  const d = selectedDate.getDate();
  const dateStr = `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
  const dedupeKey = `${profile.id}:${profile.name}:${dateStr}`;

  const existingPromise = inFlightAutoReadingMap.get(dedupeKey);
  if (existingPromise) {
    return existingPromise;
  }

  const runPromise = (async () => {
    const lunarInfo = getLunarDateInfo(y, m, d);
    const astroCtx = buildFullAstroContext(profile, chart, horoscope, lunarInfo, dateStr);

    const autoPrompt = [
      astroCtx,
      ``,
      `=== YÊU CẦU BẤM ĐỘN TỰ ĐỘNG ===`,
      `Hãy chủ động luận giải toàn diện lá số của đương số ${profile.name} ngay lập tức mà không cần chờ hỏi, gồm 3 phần rõ ràng:`,
      `1. Điểm Huyệt Chân Mệnh, Thân Chủ & Khí Chất (Phân tích sâu cung Mệnh, Thân, Phúc Đức).`,
      `2. Đại Cuộc Công Danh (Quan Lộc), Tài Khố (Tài Bạch - Điền Trạch) & Tình Duyên (Phu Thê).`,
      `3. Bấm Độn Nhật Vận Lưu Nhật ngày ${dateStr} (Ngày ${lunarInfo.dayCanChi}) & Bí Pháp Phong Thủy Cải Vận.`,
    ].join('\n');

    const res = await callWithAutoFailover({
      messages: [{ role: 'user', content: autoPrompt }],
    });

    if (res.ok && res.content) {
      const switchNote = res.switchedTo
        ? `> ⚙️ Model "${res.switchedFrom}" đang quá tải / hết hạn mức — đã tự động chuyển sang model "${res.switchedTo}".\n\n`
        : '';
      return {
        content: switchNote + res.content,
        fromGateway: true,
      };
    }

    return {
      content: buildMasterAutoReadingOffline(profile, chart, horoscope, selectedDate),
      fromGateway: false,
      gatewayError: res.error,
    };
  })();

  inFlightAutoReadingMap.set(dedupeKey, runPromise);
  try {
    return await runPromise;
  } finally {
    inFlightAutoReadingMap.delete(dedupeKey);
  }
}

/**
 * Gửi câu hỏi tương tác của người dùng trong khung Chat ở Tab 4 tới Đại Sư Tử Vi AI.
 */
export async function sendChatToMasterAi(params: {
  question: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  profile: PersonProfile;
  chart: NatalChart;
  horoscope: DailyHoroscope | null;
  selectedDate: Date;
}): Promise<{
  ok: boolean;
  reply: string;
  fromGateway: boolean;
  gatewayError?: string;
}> {
  const { question, history, profile, chart, horoscope, selectedDate } = params;
  const y = selectedDate.getFullYear();
  const m = selectedDate.getMonth() + 1;
  const d = selectedDate.getDate();
  const dateStr = `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
  const lunarInfo = getLunarDateInfo(y, m, d);
  const astroCtx = buildFullAstroContext(profile, chart, horoscope, lunarInfo, dateStr);

  const recentHistory = history.slice(-12);
  const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
    {
      role: 'system',
      content: `${getAiGatewayConfig().systemPersona}\n\n${astroCtx}`,
    },
    ...recentHistory,
    {
      role: 'user',
      content: question,
    },
  ];

  const res = await callWithAutoFailover({ messages });
  if (res.ok && res.content) {
    const switchNote = res.switchedTo
      ? `> ⚙️ Model "${res.switchedFrom}" đang quá tải / hết hạn mức — đã tự động chuyển sang model "${res.switchedTo}".\n\n`
      : '';
    return {
      ok: true,
      reply: switchNote + res.content,
      fromGateway: true,
    };
  }

  // Nếu Gateway chưa cấu hình tài khoản hoặc lỗi upstream, phân tích trực tiếp theo câu hỏi từ 12 cung
  const fallbackReply = buildContextualMasterAnswerOffline(
    question,
    profile,
    chart,
    horoscope,
    lunarInfo,
    dateStr,
    res.error
  );
  return {
    ok: true,
    reply: fallbackReply,
    fromGateway: false,
    gatewayError: res.error,
  };
}

function buildContextualMasterAnswerOffline(
  question: string,
  profile: PersonProfile,
  chart: NatalChart,
  horoscope: DailyHoroscope | null,
  lunarInfo: LunarDateInfo,
  dateStr: string,
  gatewayError?: string
): string {
  const q = question.toLowerCase();
  const matchedPalaces = chart.palaces.filter((p) => {
    const pName = p.name.toLowerCase();
    if (q.includes('tài') || q.includes('tiền') || q.includes('vàng') || q.includes('đầu tư')) {
      return pName.includes('tài') || pName.includes('điền') || pName.includes('phúc');
    }
    if (q.includes('quan') || q.includes('việc') || q.includes('sự nghiệp') || q.includes('công danh')) {
      return pName.includes('quan') || pName.includes('mệnh') || pName.includes('di');
    }
    if (q.includes('phu thê') || q.includes('tình') || q.includes('duyên') || q.includes('gia đạo') || q.includes('vợ') || q.includes('chồng')) {
      return pName.includes('phu') || pName.includes('phối') || pName.includes('phúc') || pName.includes('tử');
    }
    return pName.includes('mệnh') || pName.includes('tài') || pName.includes('quan');
  });

  const palaceDetails = (matchedPalaces.length > 0 ? matchedPalaces : chart.palaces.slice(0, 3))
    .map((p) => formatPalaceLine(p))
    .join('\n');

  const mutagens: string[] = [];
  for (const p of chart.palaces) {
    for (const s of [...p.majorStars, ...p.minorStars]) {
      if (s.mutagen) {
        mutagens.push(`• Sao **${s.name}** hóa **${s.mutagen}** tại cung **${p.name}** (${p.ganZhi})`);
      }
    }
  }

  return [
    `🧙‍♂️ **Luận Giải Chuyên Sâu Từ Đại Sư Tử Vi Cho ${profile.name}:**`,
    ``,
    `Xét câu hỏi của gia chủ trên nền lá số **${chart.fiveElement}** (Mệnh chủ **${chart.soul}**, Thân chủ **${chart.body}**):`,
    ``,
    `**1. Các cung vị & Chính tinh trực tiếp chi phối vấn đề của bạn:**`,
    palaceDetails,
    ``,
    mutagens.length > 0
      ? `**2. Điểm huyệt Tứ Hóa (Cơ hội & Nút thắt cần lưu tâm):**\n${mutagens.slice(0, 6).join('\n')}`
      : '',
    ``,
    `**3. Chiếu theo Nhật Vận ngày ${dateStr} (Ngày ${lunarInfo.dayCanChi} — Trực ${lunarInfo.zhi}, Sao ${lunarInfo.xiu}):**`,
    `• Hôm nay là ${
      lunarInfo.isHuangDao
        ? 'ngày Hoàng Đạo cát khí hội tụ, rất thuận để triển khai bước đi có tính toán'
        : 'ngày Hắc Đạo, châm ngôn của bậc trí giả là "lấy tĩnh chế động", chuẩn bị kỹ hồ sơ và nguồn lực trước khi xuất chiêu'
    }.`,
    `• Việc thuận lợi: ${lunarInfo.yiList.slice(0, 5).join(', ') || 'Giữ nhịp ổn định'}.`,
    `• Lời khuyên phong thủy: Giữ tâm thế điềm tĩnh của ${chart.soul}, ưu tiên khung giờ Hoàng Đạo buổi sáng (Giờ Thìn 07h–09h hoặc Giờ Tỵ 09h–11h) để quyết việc lớn.`,
    gatewayError
      ? `\n*(Ghi chú kết nối Gateway ` +
        '`gemini-argon`' +
        `: ${gatewayError})*`
      : '',
  ]
    .filter(Boolean)
    .join('\n');
}

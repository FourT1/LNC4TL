// ============================================================================
// ai/gateway_config.ts — Cấu hình AI Gateway, Presets & Prompt hệ thống Tử Vi
// ============================================================================

import { invoke } from '@tauri-apps/api/core';
import type {
  AiGatewayConfig,
  GatewayProviderPreset,
  GatewayProviderProfile,
} from '../types';

export const DEFAULT_AI_MODEL = '';
export const DEFAULT_GATEWAY_URL = 'http://127.0.0.1:8787/v1/chat/completions';
export const DEFAULT_VIRTUAL_KEY = 'sk-lnc4tl-argon-local';

const AI_GATEWAY_CFG_KEY = 'lnc4tl:ai_gateway_config_v2';

export const isAiTauriRuntime = (): boolean =>
  typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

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

/** Lấy hồ sơ cấu hình riêng (URL, API Key, Model) của từng Provider */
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
    if (isAiTauriRuntime()) {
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

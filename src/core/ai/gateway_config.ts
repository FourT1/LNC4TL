// ============================================================================
// ai/gateway_config.ts — Cấu hình AI Gateway (nháp cục bộ của Admin), nhận diện Preset & URL
// ============================================================================
// Presets nằm ở `gateway/presets.ts`, prompt hệ thống ở `gateway/system_prompt.ts` (re-export bên dưới).
// ============================================================================

import { invoke } from '@tauri-apps/api/core';
import { isTauriRuntime } from '../shared/runtime';
import { fetchWithTimeout, isHttpError } from '../shared/http';
import type { AiGatewayConfig, GatewayProviderPreset, GatewayProviderProfile } from '../types';
import {
  DEFAULT_AI_MODEL,
  DEFAULT_GATEWAY_URL,
  DEFAULT_GOOGLE_DIRECT_URL,
  GATEWAY_PRESETS,
  getPresetInfo,
  isProxyPreset,
} from './gateway/presets';
import { MASTER_TUVI_SYSTEM_PROMPT } from './gateway/system_prompt';

export {
  DEFAULT_AI_MODEL,
  DEFAULT_GATEWAY_URL,
  DEFAULT_GOOGLE_DIRECT_URL,
  DIRECT_GATEWAY_PRESETS,
  GATEWAY_PRESETS,
  PROXY_GATEWAY_PRESETS,
  getPresetInfo,
  isProxyPreset,
} from './gateway/presets';
export type { GatewayPresetInfo } from './gateway/presets';
export { MASTER_QUICK_PROMPTS, MASTER_TUVI_SYSTEM_PROMPT } from './gateway/system_prompt';

const AI_GATEWAY_CFG_KEY = 'lnc4tl:ai_gateway_config_v2';

export const isAiTauriRuntime = (): boolean => isTauriRuntime();

/** Tự động nhận diện loại Preset dựa trên URL */
export function detectPresetFromUrl(url: string): GatewayProviderPreset {
  const u = (url || '').trim().toLowerCase();
  if (u.includes('api.anthropic.com') || u.includes('anthropic.com')) return 'claude';
  if (u.includes('generativelanguage.googleapis.com')) return 'lnc_google';
  if (u.includes(':20128') || u.includes('9router')) return '9router';
  if (u.includes('openrouter.ai')) return 'openrouter';
  if (u.includes('api.groq.com') || u.includes('groq.com')) return 'groq';
  return 'custom';
}

function isLegacyLncLocalUrl(url: string): boolean {
  const u = (url || '').trim().toLowerCase();
  return u.includes('127.0.0.1:8787') || u.includes('localhost:8787');
}

/** Kiểm tra xem URL có trỏ tới localhost hoặc IP nội bộ không (không dùng được từ Supabase Edge Function) */
export function isLocalOrPrivateGatewayUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL((rawUrl || '').trim());
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '[::1]' ||
      host.endsWith('.local') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    );
  } catch {
    return true;
  }
}

/**
 * Chuẩn hóa bất kỳ URL Gateway nào người dùng nhập (dù nhập gốc, /v1, /v1/chat/completions hay /v1/messages)
 * thành bộ đường dẫn chuẩn và cờ nhận diện giao thức (Anthropic / Google Direct / LNC Local).
 */
export function resolveGatewayEndpoints(rawUrl: string): {
  baseUrl: string;
  chatCompletionsUrl: string;
  modelsUrl: string;
  isLncLocal: boolean;
  isAnthropic: boolean;
  isGoogleDirect: boolean;
} {
  let clean = (rawUrl || DEFAULT_GATEWAY_URL).trim().replace(/\/+$/, '');
  clean = clean
    .replace(/\/chat\/completions$/i, '')
    .replace(/\/messages$/i, '')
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

  const lower = clean.toLowerCase();
  const isAnthropic = lower.includes('api.anthropic.com');
  const isGoogleDirect = lower.includes('generativelanguage.googleapis.com');
  const isLncLocal = isLegacyLncLocalUrl(clean);
  return {
    baseUrl: clean,
    chatCompletionsUrl: isAnthropic ? `${clean}/messages` : `${clean}/chat/completions`,
    modelsUrl: `${clean}/models`,
    isLncLocal,
    isAnthropic,
    isGoogleDirect,
  };
}

/** Lấy hồ sơ cấu hình riêng (URL, API Key, Model) của từng Provider */
export function getProviderProfile(
  preset: GatewayProviderPreset,
  cfg?: AiGatewayConfig
): GatewayProviderProfile {
  const currentCfg = cfg ?? getAiGatewayConfig();
  const saved = currentCfg.providerProfiles?.[preset];
  const presetInfo = getPresetInfo(preset);
  if (saved) {
    const gatewayUrl = (saved.gatewayUrl || presetInfo?.defaultUrl || '').trim();
    const apiKey = (saved.apiKey ?? '').trim();
    const model = (saved.model ?? '').trim() || (!isProxyPreset(preset) ? presetInfo?.defaultModel || '' : '');
    return { gatewayUrl, apiKey, model };
  }
  if (currentCfg.providerPreset === preset) {
    const gatewayUrl = (currentCfg.gatewayUrl || presetInfo?.defaultUrl || '').trim();
    const apiKey = (currentCfg.virtualKey ?? '').trim();
    const model =
      (currentCfg.model ?? '').trim() || (!isProxyPreset(preset) ? presetInfo?.defaultModel || '' : '');
    return { gatewayUrl, apiKey, model };
  }
  return {
    gatewayUrl: presetInfo?.defaultUrl || '',
    apiKey: '',
    model: !isProxyPreset(preset) ? presetInfo?.defaultModel || '' : '',
  };
}

/** Đọc cấu hình AI nháp cục bộ phục vụ giao diện chỉnh sửa của Admin (KHÔNG dùng để User gọi AI trực tiếp) */
export function getAiGatewayConfig(): AiGatewayConfig {
  try {
    const raw = localStorage.getItem(AI_GATEWAY_CFG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AiGatewayConfig>;
      const gwUrl = (parsed.gatewayUrl || DEFAULT_GOOGLE_DIRECT_URL).trim();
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
      const presetInfo = getPresetInfo(activePreset);
      const activeUrl = (activeProf.gatewayUrl || presetInfo?.defaultUrl || gwUrl).trim();
      const activeModel =
        (activeProf.model ?? '').trim() ||
        (!isProxyPreset(activePreset) ? presetInfo?.defaultModel || '' : '');
      const rawPersona = (parsed.systemPersona || '').trim();
      const isLegacyDefaultPersona =
        !rawPersona ||
        rawPersona.includes('Phạm Nhật Vượng') ||
        rawPersona.includes('đại sư quốc tế') ||
        rawPersona.includes('@gmail.com') ||
        !rawPersona.includes('của đương số được cung cấp') ||
        (rawPersona.includes('Bố cục chuẩn 3 phần tinh gọn') &&
          !rawPersona.includes('Câu hỏi lý thuyết'));
      return {
        providerPreset: activePreset,
        gatewayUrl: activeUrl,
        virtualKey: (activeProf.apiKey ?? '').trim(),
        model: activeModel,
        thinkingLevel:
          parsed.thinkingLevel === 'LOW' || parsed.thinkingLevel === 'HIGH'
            ? parsed.thinkingLevel
            : 'MEDIUM',
        systemPersona: isLegacyDefaultPersona ? MASTER_TUVI_SYSTEM_PROMPT : rawPersona,
        providerProfiles: profiles,
      };
    }
  } catch {
    // ignore
  }
  return {
    providerPreset: 'lnc_google',
    gatewayUrl: DEFAULT_GOOGLE_DIRECT_URL,
    virtualKey: '',
    model: DEFAULT_AI_MODEL,
    thinkingLevel: 'MEDIUM',
    systemPersona: MASTER_TUVI_SYSTEM_PROMPT,
    providerProfiles: {
      lnc_google: {
        gatewayUrl: DEFAULT_GOOGLE_DIRECT_URL,
        apiKey: '',
        model: DEFAULT_AI_MODEL,
      },
    },
  };
}

/** `fetchWithTimeout` bọc lỗi mạng thành `HttpError('network')`; lấy lại lỗi gốc của `fetch` */
function unwrapNetworkError(err: unknown): unknown {
  const cause = (err as { cause?: unknown }).cause;
  return isHttpError(err) && err.kind === 'network' && cause !== undefined ? cause : err;
}

/** Lưu Key / Token tài khoản Google vào LNC Local Gateway cũ (giữ tương thích kiểu export) */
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
      // Giữ hành vi fetch cũ: không timeout (timeoutMs: 0); lỗi mạng trả lại lỗi gốc để thông báo y hệt
      const res = await fetchWithTimeout(`${base}/auth/setup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: bodyJson,
        timeoutMs: 0,
      }).catch((err: unknown) => {
        throw unwrapNetworkError(err);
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

/** Lưu bản nháp cấu hình giao diện cục bộ của Admin (KHÔNG lưu raw API Key vào localStorage!) */
export function saveAiGatewayConfig(cfg: Partial<AiGatewayConfig>): AiGatewayConfig {
  const cur = getAiGatewayConfig();
  const nextPreset =
    cfg.providerPreset ??
    (cfg.gatewayUrl ? detectPresetFromUrl(cfg.gatewayUrl) : cur.providerPreset || 'lnc_google');
  const presetInfo = GATEWAY_PRESETS.find((p) => p.id === nextPreset);
  const prevProfile = getProviderProfile(nextPreset, cur);

  const nextUrl =
    (cfg.gatewayUrl !== undefined ? cfg.gatewayUrl : prevProfile.gatewayUrl).trim() ||
    presetInfo?.defaultUrl ||
    '';
  const nextModel = (cfg.model !== undefined ? cfg.model : prevProfile.model).trim();

  // Không lưu raw API Key vào localStorage nữa (API Key được ký gửi trên Supabase Vault)
  const nextProfiles: Partial<Record<GatewayProviderPreset, GatewayProviderProfile>> = {
    ...(cur.providerProfiles || {}),
    ...(cfg.providerProfiles || {}),
    [nextPreset]: {
      gatewayUrl: nextUrl,
      apiKey: '',
      model: nextModel,
    },
  };

  const next: AiGatewayConfig = {
    providerPreset: nextPreset,
    gatewayUrl: nextUrl,
    virtualKey: '',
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
  return next;
}

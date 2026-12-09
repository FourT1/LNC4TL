// ============================================================================
// ai/gateway/presets.ts — Hằng số mặc định & danh sách nguồn AI (Presets)
// ============================================================================

import type { GatewayModelItem, GatewayProviderGroup, GatewayProviderPreset } from '../../types';

export const DEFAULT_AI_MODEL = 'gemini-2.5-flash';
export const DEFAULT_GOOGLE_DIRECT_URL = 'https://generativelanguage.googleapis.com/v1beta/openai';
export const DEFAULT_GATEWAY_URL = DEFAULT_GOOGLE_DIRECT_URL;

export interface GatewayPresetInfo {
  id: GatewayProviderPreset;
  group: GatewayProviderGroup;
  label: string;
  shortDesc: string;
  defaultUrl: string;
  defaultModel?: string;
  keyPlaceholder: string;
  docsUrl: string;
  docsLabel: string;
  fallbackModels?: GatewayModelItem[];
}

/** Danh sách các nguồn AI (3 nguồn gọi trực tiếp + các nhánh Gateway trung gian gộp chung) */
export const GATEWAY_PRESETS: GatewayPresetInfo[] = [
  {
    id: 'claude',
    group: 'direct',
    label: '🟣 Claude (Anthropic)',
    shortDesc: 'Trực tiếp Anthropic API: Claude Sonnet 4.5, Opus 4.1, Haiku...',
    defaultUrl: 'https://api.anthropic.com/v1',
    defaultModel: 'claude-sonnet-4-5',
    keyPlaceholder: 'Dán Anthropic / Claude API Key (sk-ant-...) vào đây...',
    docsUrl: 'https://console.anthropic.com/settings/keys',
    docsLabel: 'Lấy Key Claude (Anthropic)',
    fallbackModels: [
      { id: 'claude-sonnet-4-5', displayName: 'Claude Sonnet 4.5 (Cân bằng & Sắc sảo)' },
      { id: 'claude-opus-4-1', displayName: 'Claude Opus 4.1 (Suy luận sâu nhất)' },
      { id: 'claude-3-7-sonnet-latest', displayName: 'Claude 3.7 Sonnet' },
      { id: 'claude-3-5-haiku-latest', displayName: 'Claude 3.5 Haiku (Phản hồi nhanh)' },
    ],
  },
  {
    id: 'lnc_google',
    group: 'direct',
    label: '🔑 Google Gemini',
    shortDesc: 'Gọi trực tiếp Google AI Studio qua Supabase Cloud',
    defaultUrl: DEFAULT_GOOGLE_DIRECT_URL,
    defaultModel: 'gemini-2.5-flash',
    keyPlaceholder: 'Dán Google AI Studio Key (AIza...) vào đây...',
    docsUrl: 'https://aistudio.google.com/apikey',
    docsLabel: 'Lấy Key Google AI Studio',
    fallbackModels: [
      { id: 'gemini-2.5-pro', displayName: 'Gemini 2.5 Pro (Chuyên sâu)' },
      { id: 'gemini-2.5-flash', displayName: 'Gemini 2.5 Flash (Nhanh & Cân bằng)' },
      { id: 'gemini-2.5-flash-lite', displayName: 'Gemini 2.5 Flash Lite (Tiết kiệm)' },
      { id: 'gemini-2.0-flash', displayName: 'Gemini 2.0 Flash' },
    ],
  },
  {
    id: 'groq',
    group: 'direct',
    label: '⚡ Groq (Miễn Phí)',
    shortDesc: 'Free Tier siêu nhanh (>300 tok/s): Llama 3.3 70B, Qwen3, Kimi...',
    defaultUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'llama-3.3-70b-versatile',
    keyPlaceholder: 'Dán Groq API Key (gsk_...) vào đây...',
    docsUrl: 'https://console.groq.com/keys',
    docsLabel: 'Lấy Key Groq Miễn Phí',
    fallbackModels: [
      { id: 'llama-3.3-70b-versatile', displayName: 'Llama 3.3 70B Versatile' },
      { id: 'qwen/qwen3-32b', displayName: 'Qwen 3 32B' },
      { id: 'moonshotai/kimi-k2-instruct', displayName: 'Kimi K2 Instruct' },
      { id: 'llama-3.1-8b-instant', displayName: 'Llama 3.1 8B Instant' },
    ],
  },
  {
    id: '9router',
    group: 'proxy',
    label: '🚀 9Router',
    shortDesc: 'AI Router (chỉ dùng domain HTTPS công khai khi chạy qua Supabase Cloud)',
    defaultUrl: 'http://localhost:20128/v1',
    keyPlaceholder: 'Nhập API Key của 9Router...',
    docsUrl: 'http://localhost:20128',
    docsLabel: 'Mở 9Router Dashboard',
  },
  {
    id: 'openrouter',
    group: 'proxy',
    label: '🌐 OpenRouter',
    shortDesc: 'Cổng tổng hợp Claude, Gemini, GPT, DeepSeek...',
    defaultUrl: 'https://openrouter.ai/api/v1',
    keyPlaceholder: 'Dán OpenRouter API Key (sk-or-v1-...)...',
    docsUrl: 'https://openrouter.ai/keys',
    docsLabel: 'Lấy Key OpenRouter',
  },
  {
    id: 'custom',
    group: 'proxy',
    label: '⚙️ Custom Gateway',
    shortDesc: 'Tự nhập bất kỳ endpoint HTTPS chuẩn OpenAI (/v1) nào khác',
    defaultUrl: '',
    keyPlaceholder: 'Nhập Bearer API Key (sk-...)...',
    docsUrl: '',
    docsLabel: '',
  },
];

export const DIRECT_GATEWAY_PRESETS = GATEWAY_PRESETS.filter((p) => p.group === 'direct');
export const PROXY_GATEWAY_PRESETS = GATEWAY_PRESETS.filter((p) => p.group === 'proxy');

export function isProxyPreset(preset?: GatewayProviderPreset): boolean {
  return preset === '9router' || preset === 'openrouter' || preset === 'custom';
}

export function getPresetInfo(preset: GatewayProviderPreset): GatewayPresetInfo | undefined {
  return GATEWAY_PRESETS.find((p) => p.id === preset);
}

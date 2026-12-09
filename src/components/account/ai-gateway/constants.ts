import type { GatewayProviderPreset } from '../../../core/types';
import { detectPresetFromUrl } from '../../../core/ai_chat_service';

/** Nhận diện nhánh Gateway trung gian (9Router / OpenRouter / Custom) từ Base URL */
export function detectProxyBranch(url: string): '9router' | 'openrouter' | 'custom' {
  const detected = detectPresetFromUrl(url);
  if (detected === '9router' || detected === 'openrouter') return detected;
  return 'custom';
}

/** Tự nhận diện nhà cung cấp từ tiền tố API key khi Admin nhập ở chế độ đơn giản */
export function detectPresetFromApiKey(key: string): GatewayProviderPreset | null {
  const trimmed = key.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('sk-ant-')) return 'claude';
  if (trimmed.startsWith('AIza')) return 'lnc_google';
  if (trimmed.startsWith('gsk_')) return 'groq';
  if (trimmed.startsWith('sk-or-')) return 'openrouter';
  return null;
}

/** Tên hiển thị gọn không chứa emoji cho nhà cung cấp AI */
export const SIMPLE_PROVIDER_LABELS: Record<GatewayProviderPreset, string> = {
  claude: 'Claude (Anthropic)',
  lnc_google: 'Google Gemini',
  groq: 'Groq',
  '9router': '9Router',
  openrouter: 'OpenRouter',
  custom: 'Custom Gateway',
};

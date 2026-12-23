import React from 'react';
import { ExternalLink, Eye, EyeOff, SlidersHorizontal } from 'lucide-react';
import { PROXY_GATEWAY_PRESETS, isLocalOrPrivateGatewayUrl } from '../../../core/ai_chat_service';
import { openExternalUrl } from '../../../data/db';
import { SIMPLE_PROVIDER_LABELS } from './constants';
import type { AiGatewaySettingsState } from './useAiGatewaySettings';

interface ProviderKeyFieldsProps {
  state: AiGatewaySettingsState;
}

/** Ô nhập Base URL + API Key: dạng Gateway trung gian hoặc nhà cung cấp trực tiếp */
const ProviderKeyFields: React.FC<ProviderKeyFieldsProps> = ({ state }) => {
  const {
    providerPreset,
    gatewayUrl,
    setGatewayUrl,
    apiKeyInput,
    setApiKeyInput,
    hasVaultKey,
    vaultKeyHint,
    showApiKey,
    setShowApiKey,
    showAdvancedUrl,
    setShowAdvancedUrl,
    handleProxyUrlChange,
    inProxyMode,
    activePresetInfo,
    detectedProxyBadge,
  } = state;

  return (
    <>
      {inProxyMode ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-1 flex-wrap">
              <div className="flex items-center gap-1.5">
                <label className="text-xs text-ink-soft font-medium">
                  Địa chỉ HTTPS Gateway Base URL (/v1)
                </label>
                <span className="px-1.5 py-0.5 rounded bg-sky-600/15 border border-sky-600/35 text-sky-700 text-[10px] max-md:text-[12px] font-semibold">
                  {detectedProxyBadge}
                </span>
              </div>
              {activePresetInfo?.docsUrl && !isLocalOrPrivateGatewayUrl(activePresetInfo.docsUrl) && (
                <button
                  type="button"
                  onClick={() => void openExternalUrl(activePresetInfo.docsUrl)}
                  className="text-[11px] max-md:text-[12px] text-accent-fg hover:text-accent-fg flex items-center gap-1"
                >
                  <ExternalLink className="w-3 h-3" strokeWidth={1.5} />
                  <span>{activePresetInfo.docsLabel}</span>
                </button>
              )}
            </div>
            <input
              type="url"
              value={gatewayUrl}
              onChange={(e) => handleProxyUrlChange(e.target.value)}
              placeholder="VD: https://openrouter.ai/api/v1"
              className="input-field text-xs max-md:text-[14px] font-mono"
            />
            <div className="flex items-center gap-1.5 flex-wrap text-[11px] max-md:text-[12px] text-ink-soft">
              <span>Điền nhanh Cloud:</span>
              {PROXY_GATEWAY_PRESETS.filter(
                (p) => p.id !== 'custom' && !isLocalOrPrivateGatewayUrl(p.defaultUrl)
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleProxyUrlChange(p.defaultUrl)}
                  className={`px-2 py-0.5 rounded border transition-colors ${
                    providerPreset === p.id
                      ? 'bg-accent/20 border-accent/60 text-accent-fg font-semibold'
                      : 'bg-paper-rail border-line text-ink-soft hover:border-line-strong'
                  }`}
                >
                  {SIMPLE_PROVIDER_LABELS[p.id] || p.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs text-ink-soft font-medium">
                API Key / Bearer Token ({detectedProxyBadge})
              </label>
              {hasVaultKey && vaultKeyHint && (
                <span className="text-[11px] max-md:text-[12px] text-emerald-700 font-mono">
                  Vault: {vaultKeyHint}
                </span>
              )}
            </div>
            <div className="relative">
              <input
                type={showApiKey ? 'text' : 'password'}
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder={
                  hasVaultKey
                    ? `Đang dùng key trên Vault (${vaultKeyHint || '••••'}) — Nhập để ghi đè...`
                    : activePresetInfo?.keyPlaceholder || 'Nhập Bearer API Key...'
                }
                className="input-field text-xs max-md:text-[14px] font-mono pr-11 md:pr-9"
              />
              <button
                type="button"
                onClick={() => setShowApiKey((v) => !v)}
                title={showApiKey ? 'Ẩn API Key' : 'Hiện API Key'}
                className="absolute right-2.5 max-md:right-0 max-md:w-11 max-md:inline-flex max-md:items-center max-md:justify-center top-1/2 -translate-y-1/2 text-ink-soft hover:text-ink"
              >
                {showApiKey ? (
                  <EyeOff className="w-3.5 h-3.5" strokeWidth={1.5} />
                ) : (
                  <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
                )}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5 pt-1">
          <div>
            <div className="flex items-center justify-between mb-1 flex-wrap gap-2">
              <label className="text-xs text-ink-soft font-medium">
                {providerPreset === 'claude'
                  ? 'Anthropic / Claude API Key (sk-ant-...)'
                  : providerPreset === 'lnc_google'
                  ? 'Google AI Studio API Key (AIza...)'
                  : 'Groq API Key (gsk_...)'}
              </label>
              <div className="flex items-center gap-3">
                {activePresetInfo?.docsUrl && (
                  <button
                    type="button"
                    onClick={() => void openExternalUrl(activePresetInfo.docsUrl)}
                    className="text-[11px] max-md:text-[12px] text-accent-fg hover:text-accent-fg flex items-center gap-1"
                  >
                    <ExternalLink className="w-3 h-3" strokeWidth={1.5} />
                    <span>{activePresetInfo.docsLabel}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowAdvancedUrl((v) => !v)}
                  className="text-[11px] max-md:text-[12px] text-ink-soft hover:text-ink flex items-center gap-1"
                >
                  <SlidersHorizontal className="w-3 h-3" strokeWidth={1.5} />
                  <span>{showAdvancedUrl ? 'Ẩn URL nâng cao' : 'Tùy chỉnh URL nâng cao'}</span>
                </button>
              </div>
            </div>
            <div className="relative">
              <input
                type={showApiKey ? 'text' : 'password'}
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder={
                  hasVaultKey
                    ? `Đang dùng key trên Vault (${vaultKeyHint || '••••'}) — Nhập để ghi đè...`
                    : activePresetInfo?.keyPlaceholder || 'Nhập API Key...'
                }
                className="input-field text-xs max-md:text-[14px] font-mono pr-11 md:pr-9"
              />
              <button
                type="button"
                onClick={() => setShowApiKey((v) => !v)}
                title={showApiKey ? 'Ẩn API Key' : 'Hiện API Key'}
                className="absolute right-2.5 max-md:right-0 max-md:w-11 max-md:inline-flex max-md:items-center max-md:justify-center top-1/2 -translate-y-1/2 text-ink-soft hover:text-ink"
              >
                {showApiKey ? (
                  <EyeOff className="w-3.5 h-3.5" strokeWidth={1.5} />
                ) : (
                  <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
                )}
              </button>
            </div>
          </div>

          {showAdvancedUrl && (
            <div>
              <label className="block text-[11px] max-md:text-[12px] text-ink-soft mb-1">
                Endpoint HTTPS Base URL (mặc định:{' '}
                <code className="text-ink-soft">{activePresetInfo?.defaultUrl}</code>)
              </label>
              <input
                type="url"
                value={gatewayUrl}
                onChange={(e) => setGatewayUrl(e.target.value)}
                placeholder={activePresetInfo?.defaultUrl}
                className="input-field text-xs max-md:text-[14px] font-mono"
              />
            </div>
          )}
        </div>
      )}
    </>
  );
};

export default ProviderKeyFields;

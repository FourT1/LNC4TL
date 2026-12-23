import React from 'react';
import { ExternalLink, Eye, EyeOff, KeyRound, ShieldCheck, Zap } from 'lucide-react';
import { openExternalUrl } from '../../../data/db';
import ConnectionTestPanel from './ConnectionTestPanel';
import type { AiGatewaySettingsState } from './useAiGatewaySettings';

interface ApiKeyMainFormProps {
  state: AiGatewaySettingsState;
  busy: boolean;
}

/** Mặt chính mặc định: 1 ô nhập API Key đẩy lên Supabase Vault + nút Lưu / Kiểm tra kết nối */
const ApiKeyMainForm: React.FC<ApiKeyMainFormProps> = ({ state, busy }) => {
  const {
    loadingStatus,
    apiKeyInput,
    hasVaultKey,
    vaultKeyHint,
    model,
    showApiKey,
    setShowApiKey,
    testingConn,
    scanningModels,
    handleSimpleKeyChange,
    handleSaveGatewaySettings,
    handleRunConnectionTest,
    activeProviderLabel,
    defaultDocsUrl,
    defaultDocsLabel,
  } = state;

  return (
    <form
      onSubmit={(e) => void handleSaveGatewaySettings(e)}
      className="p-4 rounded-xl bg-paper-rail/70 border border-accent/35 space-y-3.5"
    >
      <div className="flex items-start justify-between flex-wrap gap-2">
        <div>
          <h4 className="text-sm font-bold text-accent-fg flex items-center gap-2">
            <KeyRound className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            <span>API Key AI (Supabase Vault)</span>
          </h4>
          <p className="text-xs max-md:text-[14px] text-ink-soft mt-0.5 leading-relaxed">
            API Key được mã hoá trong Supabase Vault trên máy chủ để phục vụ Đại Sư Tử Vi AI cho toàn bộ người dùng mà không lộ key xuống thiết bị.
          </p>
        </div>

        <span
          className={`px-2.5 py-1 rounded-full text-[11px] max-md:text-[12px] font-semibold border inline-flex items-center gap-1.5 ${
            loadingStatus
              ? 'bg-paper-rail border-line text-ink-soft'
              : hasVaultKey
              ? 'bg-emerald-600/15 border-emerald-600/40 text-emerald-700'
              : 'bg-paper-rail border-line text-ink-soft'
          }`}
        >
          {hasVaultKey && !loadingStatus && (
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" strokeWidth={1.5} aria-hidden="true" />
          )}
          <span>
            {loadingStatus
              ? 'Đang đồng bộ Vault...'
              : hasVaultKey
              ? `Đã lưu trên Vault • ${activeProviderLabel}`
              : 'Chưa lưu trên Vault'}
          </span>
        </span>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <label htmlFor="lnc-ai-api-key" className="text-xs text-ink-soft font-medium">
            {hasVaultKey ? 'Cập nhật API Key mới lên Vault (để trống nếu giữ nguyên)' : 'API Key mặc định'}
          </label>
          {defaultDocsUrl && (
            <button
              type="button"
              onClick={() => void openExternalUrl(defaultDocsUrl)}
              className="text-[11px] max-md:text-[12px] text-accent-fg hover:text-accent-fg flex items-center gap-1"
            >
              <ExternalLink className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
              <span>{defaultDocsLabel}</span>
            </button>
          )}
        </div>

        <div className="relative">
          <input
            id="lnc-ai-api-key"
            type={showApiKey ? 'text' : 'password'}
            value={apiKeyInput}
            onChange={(e) => handleSimpleKeyChange(e.target.value)}
            placeholder={
              hasVaultKey
                ? `Đang lưu trên Vault (${vaultKeyHint || '••••'}) — Dán key mới nếu muốn thay đổi...`
                : 'Dán API Key đám mây (Gemini AIza..., Claude sk-ant-..., Groq gsk_..., OpenRouter sk-or-...)...'
            }
            className="input-field text-xs max-md:text-[14px] font-mono pr-11 md:pr-9"
          />
          <button
            type="button"
            onClick={() => setShowApiKey((v) => !v)}
            title={showApiKey ? 'Ẩn API Key' : 'Hiện API Key'}
            aria-label={showApiKey ? 'Ẩn API Key' : 'Hiện API Key'}
            className="absolute right-2.5 max-md:right-0 max-md:w-11 max-md:inline-flex max-md:items-center max-md:justify-center top-1/2 -translate-y-1/2 text-ink-soft hover:text-ink"
          >
            {showApiKey ? (
              <EyeOff className="w-3.5 h-3.5" strokeWidth={1.5} />
            ) : (
              <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
            )}
          </button>
        </div>

        <div className="text-[11px] max-md:text-[12px] text-ink-soft space-y-0.5 leading-relaxed">
          <p>
            {apiKeyInput.trim() || hasVaultKey ? (
              <>
                Nguồn đang chọn: <strong className="text-ink">{activeProviderLabel}</strong>
                {hasVaultKey && vaultKeyHint && !apiKeyInput.trim() ? (
                  <>
                    {' '}
                    • Key trên Vault: <code className="text-emerald-700">{vaultKeyHint}</code>
                  </>
                ) : null}
                {model.trim() ? (
                  <>
                    {' '}
                    • Model: <code className="text-ink-soft">{model.trim()}</code>
                  </>
                ) : null}
              </>
            ) : (
              'Hỗ trợ tự nhận diện Google Gemini, Claude, Groq và OpenRouter theo tiền tố key.'
            )}
          </p>
          <p className="text-ink-mute">
            Lưu ý: Để mọi User dùng được qua Supabase Cloud, hãy chọn nguồn AI đám mây (Google Gemini, Claude, Groq, OpenRouter hoặc HTTPS Gateway công khai — không dùng localhost).
          </p>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 pt-0.5 flex-wrap">
        <button
          type="button"
          disabled={busy || loadingStatus || testingConn || scanningModels}
          onClick={() => void handleRunConnectionTest(false)}
          className="px-3.5 py-2 rounded-xl bg-sky-600/20 hover:bg-sky-600/30 text-sky-700 border border-sky-600/40 font-bold text-xs flex items-center gap-1.5 disabled:opacity-50 focus-ring"
        >
          <Zap className={`w-3.5 h-3.5 ${testingConn ? 'animate-pulse' : ''}`} strokeWidth={1.5} />
          <span>{testingConn ? 'Đang kiểm tra...' : 'Kiểm tra kết nối'}</span>
        </button>
        <button
          type="submit"
          disabled={busy || loadingStatus || testingConn}
          className="px-4 py-2 rounded-xl bg-accent hover:bg-accent-hover text-accent-on font-bold text-xs shadow-lg disabled:opacity-50 focus-ring"
        >
          {busy ? 'Đang lưu...' : 'Lưu API Key'}
        </button>
      </div>

      <ConnectionTestPanel state={state} />
    </form>
  );
};

export default ApiKeyMainForm;

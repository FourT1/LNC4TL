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
      className="p-4 rounded-xl bg-slate-950/70 border border-amber-500/35 space-y-3.5"
    >
      <div className="flex items-start justify-between flex-wrap gap-2">
        <div>
          <h4 className="text-sm font-bold text-amber-300 flex items-center gap-2">
            <KeyRound className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            <span>API Key AI (Supabase Vault)</span>
          </h4>
          <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
            API Key được mã hoá trong Supabase Vault trên máy chủ để phục vụ Đại Sư Tử Vi AI cho toàn bộ người dùng mà không lộ key xuống thiết bị.
          </p>
        </div>

        <span
          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border inline-flex items-center gap-1.5 ${
            loadingStatus
              ? 'bg-slate-900 border-slate-700 text-slate-400'
              : hasVaultKey
              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
              : 'bg-slate-900 border-slate-700 text-slate-400'
          }`}
        >
          {hasVaultKey && !loadingStatus && (
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" strokeWidth={1.5} aria-hidden="true" />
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
          <label htmlFor="lnc-ai-api-key" className="text-xs text-slate-300 font-medium">
            {hasVaultKey ? 'Cập nhật API Key mới lên Vault (để trống nếu giữ nguyên)' : 'API Key mặc định'}
          </label>
          {defaultDocsUrl && (
            <button
              type="button"
              onClick={() => void openExternalUrl(defaultDocsUrl)}
              className="text-[11px] text-amber-400 hover:text-amber-300 flex items-center gap-1"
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
            className="input-field text-xs font-mono pr-9"
          />
          <button
            type="button"
            onClick={() => setShowApiKey((v) => !v)}
            title={showApiKey ? 'Ẩn API Key' : 'Hiện API Key'}
            aria-label={showApiKey ? 'Ẩn API Key' : 'Hiện API Key'}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
          >
            {showApiKey ? (
              <EyeOff className="w-3.5 h-3.5" strokeWidth={1.5} />
            ) : (
              <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
            )}
          </button>
        </div>

        <div className="text-[11px] text-slate-400 space-y-0.5 leading-relaxed">
          <p>
            {apiKeyInput.trim() || hasVaultKey ? (
              <>
                Nguồn đang chọn: <strong className="text-slate-200">{activeProviderLabel}</strong>
                {hasVaultKey && vaultKeyHint && !apiKeyInput.trim() ? (
                  <>
                    {' '}
                    • Key trên Vault: <code className="text-emerald-300">{vaultKeyHint}</code>
                  </>
                ) : null}
                {model.trim() ? (
                  <>
                    {' '}
                    • Model: <code className="text-slate-300">{model.trim()}</code>
                  </>
                ) : null}
              </>
            ) : (
              'Hỗ trợ tự nhận diện Google Gemini, Claude, Groq và OpenRouter theo tiền tố key.'
            )}
          </p>
          <p className="text-slate-500">
            Lưu ý: Để mọi User dùng được qua Supabase Cloud, hãy chọn nguồn AI đám mây (Google Gemini, Claude, Groq, OpenRouter hoặc HTTPS Gateway công khai — không dùng localhost).
          </p>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 pt-0.5 flex-wrap">
        <button
          type="button"
          disabled={busy || loadingStatus || testingConn || scanningModels}
          onClick={() => void handleRunConnectionTest(false)}
          className="px-3.5 py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/40 font-bold text-xs flex items-center gap-1.5 disabled:opacity-50 focus-ring"
        >
          <Zap className={`w-3.5 h-3.5 ${testingConn ? 'animate-pulse' : ''}`} strokeWidth={1.5} />
          <span>{testingConn ? 'Đang kiểm tra...' : 'Kiểm tra kết nối'}</span>
        </button>
        <button
          type="submit"
          disabled={busy || loadingStatus || testingConn}
          className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-lg disabled:opacity-50 focus-ring"
        >
          {busy ? 'Đang lưu...' : 'Lưu API Key'}
        </button>
      </div>

      <ConnectionTestPanel state={state} />
    </form>
  );
};

export default ApiKeyMainForm;

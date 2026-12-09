import React from 'react';
import { AlertCircle, Server, Zap } from 'lucide-react';
import { DIRECT_GATEWAY_PRESETS } from '../../../core/ai_chat_service';
import { SIMPLE_PROVIDER_LABELS } from './constants';
import ProviderKeyFields from './ProviderKeyFields';
import ScanTriedLogPanel from './ScanTriedLogPanel';
import type { AiGatewaySettingsState } from './useAiGatewaySettings';

interface ProviderSourceStepProps {
  state: AiGatewaySettingsState;
  busy: boolean;
}

/** Mục Nâng cao — cảnh báo địa chỉ cục bộ và Bước 1: chọn nguồn AI đám mây */
const ProviderSourceStep: React.FC<ProviderSourceStepProps> = ({ state, busy }) => {
  const {
    providerPreset,
    hasVaultKey,
    testingConn,
    handleSelectPreset,
    handleSelectProxyMode,
    handleRunConnectionTest,
    inProxyMode,
    isLocalUrl,
    detectedProxyBadge,
  } = state;

  return (
    <>
      {isLocalUrl && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/40 text-xs text-amber-200 flex items-start gap-2.5 leading-relaxed">
          <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" strokeWidth={1.5} />
          <div>
            <p className="font-bold text-amber-300">
              Cảnh báo địa chỉ cục bộ (localhost / LAN)
            </p>
            <p className="mt-0.5 text-amber-100/90">
              Edge Function chạy trên Supabase Cloud chỉ kết nối được tới API công khai trên Internet. Vui lòng chọn <strong>Google Gemini</strong>, <strong>Claude</strong>, <strong>Groq</strong>, <strong>OpenRouter</strong> hoặc điền địa chỉ <strong>HTTPS Gateway công khai</strong>.
            </p>
          </div>
        </div>
      )}

      {/* Bước 1: Chọn Nguồn AI */}
      <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-3.5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h4 className="text-sm font-bold text-amber-300 flex items-center gap-2">
              <Server className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              <span>1. Chọn Nguồn AI Đám Mây (Trực Tiếp Hoặc HTTPS Gateway)</span>
            </h4>
            <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
              Dùng thẳng API của <strong>Claude</strong>, <strong>Google Gemini</strong>,{' '}
              <strong>Groq</strong> hoặc cổng tổng hợp <strong>OpenRouter / Custom HTTPS</strong> (không dùng localhost).
            </p>
          </div>

          <button
            type="button"
            disabled={busy || testingConn}
            onClick={() => void handleRunConnectionTest(false)}
            className="px-3.5 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-300 font-bold text-xs flex items-center gap-1.5 disabled:opacity-50 focus-ring"
          >
            <Zap className={`w-3.5 h-3.5 ${testingConn ? 'animate-pulse' : ''}`} strokeWidth={1.5} />
            <span>{testingConn ? 'Đang kiểm tra...' : 'Kiểm Tra Kết Nối'}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {DIRECT_GATEWAY_PRESETS.map((p) => {
            const isActive = providerPreset === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSelectPreset(p.id)}
                className={`p-2.5 rounded-xl border text-left transition-all focus-ring ${
                  isActive
                    ? 'bg-amber-500/20 border-amber-400 text-amber-200 shadow-md'
                    : 'bg-slate-900/90 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <p className="text-xs font-bold truncate leading-normal py-[0.08em]">
                    {SIMPLE_PROVIDER_LABELS[p.id] || p.label}
                  </p>
                  {isActive && hasVaultKey && (
                    <span
                      className="w-2 h-2 rounded-full bg-emerald-400 shrink-0"
                      title="Đang lưu key trên Supabase Vault"
                    />
                  )}
                </div>
                <p className="text-[10px] text-slate-400 truncate mt-0.5 leading-normal py-[0.08em]">
                  {p.shortDesc}
                </p>
              </button>
            );
          })}

          <button
            type="button"
            onClick={handleSelectProxyMode}
            className={`p-2.5 rounded-xl border text-left transition-all focus-ring ${
              inProxyMode
                ? 'bg-amber-500/20 border-amber-400 text-amber-200 shadow-md'
                : 'bg-slate-900/90 border-slate-800 text-slate-300 hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <p className="text-xs font-bold truncate leading-normal py-[0.08em]">
                Gateway Trung Gian
              </p>
              {inProxyMode && hasVaultKey && (
                <span
                  className="w-2 h-2 rounded-full bg-emerald-400 shrink-0"
                  title="Đang lưu key trên Supabase Vault"
                />
              )}
            </div>
            <p className="text-[10px] text-slate-400 truncate mt-0.5 leading-normal py-[0.08em]">
              {inProxyMode
                ? `Đang dùng: ${detectedProxyBadge}`
                : 'OpenRouter • HTTPS Gateway'}
            </p>
          </button>
        </div>

        <ProviderKeyFields state={state} />

        <ScanTriedLogPanel state={state} />
      </div>
    </>
  );
};

export default ProviderSourceStep;

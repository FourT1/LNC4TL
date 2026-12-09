import React from 'react';
import { AlertCircle, CheckCircle2, RotateCcw, Search } from 'lucide-react';
import type { AiGatewaySettingsState } from './useAiGatewaySettings';

interface ConnectionTestPanelProps {
  state: AiGatewaySettingsState;
}

/** Kết quả "Kiểm tra kết nối" qua Supabase Edge Function và thanh tiến trình dò model */
const ConnectionTestPanel: React.FC<ConnectionTestPanelProps> = ({ state }) => {
  const {
    connTestResult,
    scanningModels,
    scanProgress,
    handleAutoFindWorkingModel,
  } = state;

  return (
    <>
      {connTestResult && (
        <div
          className={`p-3.5 rounded-xl border text-xs space-y-2 ${
            connTestResult.ok
              ? 'bg-emerald-950/40 border-emerald-500/45 text-emerald-200'
              : 'bg-red-950/40 border-red-500/45 text-red-200'
          }`}
        >
          <div className="flex items-center justify-between flex-wrap gap-2">
            <span className="font-bold flex items-center gap-1.5 text-sm">
              {connTestResult.ok ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" strokeWidth={1.5} />
                  <span>Kết nối AI trên Supabase Cloud thông suốt!</span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-4 h-4 text-red-400" strokeWidth={1.5} />
                  <span>
                    Kiểm tra kết nối phát hiện lỗi
                    {connTestResult.status ? ` (HTTP ${connTestResult.status})` : ''}
                  </span>
                </>
              )}
            </span>
            <div className="flex items-center gap-2 text-[11px] font-mono num-tabular">
              {connTestResult.requestedModel && (
                <span className="px-2 py-0.5 rounded bg-slate-900/80 border border-slate-700">
                  {connTestResult.requestedModel}
                </span>
              )}
              {typeof connTestResult.latencyMs === 'number' && (
                <span className="px-2 py-0.5 rounded bg-slate-900/80 border border-slate-700">
                  {connTestResult.latencyMs} ms
                </span>
              )}
            </div>
          </div>

          {connTestResult.ok ? (
            <p className="text-slate-200 leading-relaxed whitespace-pre-wrap break-words">
              <strong>Phản hồi thử nghiệm:</strong>{' '}
              {connTestResult.sampleReply || connTestResult.message}
            </p>
          ) : (
            <div className="space-y-1.5 leading-relaxed whitespace-pre-wrap break-words">
              <p className="font-semibold text-red-200">{connTestResult.error}</p>
              {connTestResult.quotaHint && (
                <p className="text-amber-200/95 bg-slate-950/60 p-2.5 rounded-lg border border-amber-500/30">
                  {connTestResult.quotaHint}
                </p>
              )}
              <button
                type="button"
                disabled={scanningModels}
                onClick={() => void handleAutoFindWorkingModel(connTestResult)}
                className="mt-1 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 disabled:opacity-50 focus-ring"
              >
                <Search className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span>
                  {scanningModels
                    ? 'Đang dò model...'
                    : 'Tự động dò model hoạt động'}
                </span>
              </button>
            </div>
          )}
        </div>
      )}

      {scanningModels && scanProgress && (
        <div className="p-3 rounded-xl border border-sky-500/40 bg-sky-950/40 text-xs text-sky-200 flex items-center gap-2">
          <RotateCcw className="w-3.5 h-3.5 animate-spin shrink-0" strokeWidth={1.5} />
          <span>{scanProgress}</span>
        </div>
      )}
    </>
  );
};

export default ConnectionTestPanel;

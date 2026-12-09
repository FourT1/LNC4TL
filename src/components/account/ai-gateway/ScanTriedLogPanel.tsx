import React from 'react';
import type { AiGatewaySettingsState } from './useAiGatewaySettings';

interface ScanTriedLogPanelProps {
  state: AiGatewaySettingsState;
}

/** Nhật ký các model đã thử khi tự dò thất bại, kèm gợi ý chuyển sang Groq */
const ScanTriedLogPanel: React.FC<ScanTriedLogPanelProps> = ({ state }) => {
  const {
    providerPreset,
    model,
    scanningModels,
    scanTriedLog,
    handleSelectPreset,
  } = state;

  return (
    <>
      {!scanningModels && scanTriedLog.length > 0 && (
        <div className="p-3.5 rounded-xl border border-amber-500/35 bg-slate-900/90 text-xs space-y-2.5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <span className="font-bold text-amber-300">
              Nhật ký dò ({scanTriedLog.length} model đã thử từ mạnh đến yếu):
            </span>
            {providerPreset !== 'groq' && (
              <button
                type="button"
                onClick={() => handleSelectPreset('groq')}
                className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 font-bold text-[11px]"
              >
                Thử Nguồn Thay Thế: Groq (Miễn Phí)
              </button>
            )}
          </div>
          <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
            {scanTriedLog.map((item, idx) => (
              <div
                key={`${item.model}-${idx}`}
                className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-slate-950/70 border border-slate-800/80 text-[11px]"
              >
                <span className="font-mono text-slate-200 truncate">{item.model}</span>
                <span className="px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 font-mono shrink-0 num-tabular">
                  HTTP {item.status || '?'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
};

export default ScanTriedLogPanel;

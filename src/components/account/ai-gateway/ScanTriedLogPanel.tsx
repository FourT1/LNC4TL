import React from 'react';
import type { AiGatewaySettingsState } from './useAiGatewaySettings';

interface ScanTriedLogPanelProps {
  state: AiGatewaySettingsState;
}

/** Nhật ký các model đã thử khi tự dò thất bại, kèm gợi ý chuyển sang Groq */
const ScanTriedLogPanel: React.FC<ScanTriedLogPanelProps> = ({ state }) => {
  const {
    providerPreset,
    scanningModels,
    scanTriedLog,
    handleSelectPreset,
  } = state;

  return (
    <>
      {!scanningModels && scanTriedLog.length > 0 && (
        <div className="p-3.5 rounded-xl border border-accent/35 bg-paper-rail/90 text-xs space-y-2.5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <span className="font-bold text-accent-fg">
              Nhật ký dò ({scanTriedLog.length} model đã thử từ mạnh đến yếu):
            </span>
            {providerPreset !== 'groq' && (
              <button
                type="button"
                onClick={() => handleSelectPreset('groq')}
                className="px-2.5 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-700 border border-emerald-600/40 font-bold text-[11px] max-md:text-[12px]"
              >
                Thử Nguồn Thay Thế: Groq (Miễn Phí)
              </button>
            )}
          </div>
          <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
            {scanTriedLog.map((item, idx) => (
              <div
                key={`${item.model}-${idx}`}
                className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-paper-rail/70 border border-line/80 text-[11px] max-md:text-[12px]"
              >
                <span className="font-mono text-ink truncate">{item.model}</span>
                <span className="px-1.5 py-0.5 rounded bg-red-600/20 text-red-700 font-mono shrink-0 num-tabular">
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

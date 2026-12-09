import React from 'react';
import type { AiGatewaySettingsState } from './useAiGatewaySettings';
import type { AiGatewaySettingsSectionProps } from './types';

interface ModelPickerProps {
  state: AiGatewaySettingsState;
  onFeedback: AiGatewaySettingsSectionProps['onFeedback'];
}

/** Ghi chú nguồn model + ô tìm nhanh và lưới chọn model (tối đa 80 mục) */
const ModelPicker: React.FC<ModelPickerProps> = ({ state, onFeedback }) => {
  const {
    model,
    setModel,
    modelSearch,
    setModelSearch,
    accountModels,
    modelsNote,
  } = state;

  return (
    <>
      {modelsNote && (
        <p className="text-[11px] text-amber-200/90 bg-amber-500/10 border border-amber-500/25 rounded-lg p-2.5 leading-relaxed">
          {modelsNote}
        </p>
      )}

      {accountModels.length > 0 && (
        <div className="space-y-2">
          <input
            type="text"
            value={modelSearch}
            onChange={(e) => setModelSearch(e.target.value)}
            placeholder={`Tìm nhanh trong ${accountModels.length} model (VD: gemini, claude, gpt, deepseek, free...)`}
            className="input-field text-xs py-1.5"
          />
          <div className="max-h-44 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
            {accountModels
              .filter((m) => {
                const q = modelSearch.trim().toLowerCase();
                if (!q) return true;
                return (
                  m.id.toLowerCase().includes(q) ||
                  m.displayName.toLowerCase().includes(q)
                );
              })
              .slice(0, 80)
              .map((m) => {
                const selected = model === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setModel(m.id);
                      onFeedback({
                        ok: true,
                        text: `Đã chọn model "${m.id}". Bấm "Lưu Cấu Hình AI & Vault" hoặc "Lưu & Kiểm Tra Kết Nối" để áp dụng lên Supabase!`,
                      });
                    }}
                    className={`p-2 rounded-lg border text-left text-xs transition-all focus-ring ${
                      selected
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-bold'
                        : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <p className="font-mono truncate">{m.id}</p>
                    <p className="text-[10px] text-slate-400 truncate leading-normal py-[0.08em]">
                      {m.displayName}
                    </p>
                  </button>
                );
              })}
          </div>
        </div>
      )}
    </>
  );
};

export default ModelPicker;

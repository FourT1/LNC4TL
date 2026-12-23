import React from 'react';
import { RotateCcw, Search, Sparkles, Zap } from 'lucide-react';
import type { AiThinkingLevel } from '../../../core/types';
import { MASTER_TUVI_SYSTEM_PROMPT } from '../../../core/ai_chat_service';
import ModelPicker from './ModelPicker';
import type { AiGatewaySettingsState } from './useAiGatewaySettings';
import type { AiGatewaySettingsSectionProps } from './types';

interface ModelConfigStepProps {
  state: AiGatewaySettingsState;
  busy: boolean;
  onFeedback: AiGatewaySettingsSectionProps['onFeedback'];
}

/** Mục Nâng cao — Bước 2: chọn model, cấp độ suy luận, system prompt và lưu lên Supabase */
const ModelConfigStep: React.FC<ModelConfigStepProps> = ({ state, busy, onFeedback }) => {
  const {
    model,
    setModel,
    thinkingLevel,
    setThinkingLevel,
    systemPersona,
    setSystemPersona,
    testingConn,
    scanningModels,
    handleSaveGatewaySettings,
    handleInspectAccountModels,
    handleAutoFindWorkingModel,
    handleRunConnectionTest,
  } = state;

  return (
    <form
      onSubmit={(e) => void handleSaveGatewaySettings(e)}
      className="p-4 rounded-xl bg-paper-rail/70 border border-line space-y-3.5"
    >
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h4 className="text-sm font-bold text-ink flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-accent-fg" strokeWidth={1.5} aria-hidden="true" />
          <span>2. Chọn Model, Cấp Độ Suy Luận &amp; Lưu Lên Supabase</span>
        </h4>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleInspectAccountModels()}
            className="px-3 py-1.5 rounded-lg bg-sky-600/20 hover:bg-sky-600/30 text-sky-700 border border-sky-600/40 flex items-center gap-1.5 text-xs font-bold disabled:opacity-50 focus-ring"
          >
            <Search className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>
              {busy
                ? 'Đang tải danh sách...'
                : 'Tải Danh Sách Model Từ Server (/models)'}
            </span>
          </button>
          <button
            type="button"
            disabled={scanningModels || busy}
            onClick={() => void handleAutoFindWorkingModel(null)}
            title="Thử lần lượt các model từ mạnh nhất đến yếu nhất trên máy chủ và lưu model đầu tiên hoạt động"
            className="px-3 py-1.5 rounded-lg bg-accent/20 hover:bg-accent/30 text-accent-fg border border-accent/40 flex items-center gap-1.5 text-xs font-bold disabled:opacity-50 focus-ring"
          >
            <Zap className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>{scanningModels ? 'Đang dò...' : 'Tự Chọn Model Tốt Nhất'}</span>
          </button>
        </div>
      </div>

      <ModelPicker state={state} onFeedback={onFeedback} />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-ink-soft mb-1">
            Mã Model Đang Chọn (Hoặc tự gõ tên model)
          </label>
          <input
            type="text"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            placeholder="VD: gemini-2.5-flash, claude-sonnet-4-5, openrouter/auto..."
            className="input-field text-xs font-mono"
          />
        </div>

        <div>
          <label className="block text-xs text-ink-soft mb-1">
            Cấp độ suy luận (thinking_level)
          </label>
          <select
            value={thinkingLevel}
            onChange={(e) => setThinkingLevel(e.target.value as AiThinkingLevel)}
            className="input-field text-xs"
          >
            <option value="LOW">LOW (Phản hồi nhanh &amp; Tiết kiệm hạn mức)</option>
            <option value="MEDIUM">MEDIUM (Cân bằng chiều sâu &amp; tốc độ)</option>
            <option value="HIGH">HIGH (Suy luận mệnh lý chuyên sâu tối đa)</option>
          </select>
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="text-xs text-ink-soft">
            Quy tắc mặc định của Chuyên Gia Tử Vi AI (System Prompt)
          </label>
          <button
            type="button"
            onClick={() => setSystemPersona(MASTER_TUVI_SYSTEM_PROMPT)}
            className="text-[11px] max-md:text-[12px] text-accent-fg hover:text-accent-fg flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" strokeWidth={1.5} />
            <span>Khôi phục gốc</span>
          </button>
        </div>
        <textarea
          rows={3}
          value={systemPersona}
          onChange={(e) => setSystemPersona(e.target.value)}
          className="input-field text-xs leading-relaxed"
        />
      </div>

      <div className="flex justify-end gap-2 pt-1 flex-wrap">
        <button
          type="button"
          disabled={busy || testingConn}
          onClick={() => void handleRunConnectionTest(true)}
          className="px-4 py-2 rounded-xl bg-sky-600/20 hover:bg-sky-600/30 text-sky-700 border border-sky-600/40 font-bold text-xs flex items-center gap-1.5 disabled:opacity-50 focus-ring"
        >
          <Zap className="w-3.5 h-3.5" strokeWidth={1.5} />
          <span>{testingConn ? 'Đang kiểm tra...' : 'Lưu & Kiểm Tra Kết Nối'}</span>
        </button>
        <button
          type="submit"
          disabled={busy || testingConn}
          className="px-5 py-2 rounded-xl bg-accent hover:bg-accent-hover text-accent-on font-bold text-xs shadow-lg disabled:opacity-50 focus-ring"
        >
          {busy ? 'Đang lưu...' : 'Lưu Cấu Hình AI & Vault'}
        </button>
      </div>
    </form>
  );
};

export default ModelConfigStep;

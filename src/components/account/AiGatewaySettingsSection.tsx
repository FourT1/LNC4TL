import React from 'react';
import { ChevronDown, ChevronRight, SlidersHorizontal } from 'lucide-react';
import ApiKeyMainForm from './ai-gateway/ApiKeyMainForm';
import ModelConfigStep from './ai-gateway/ModelConfigStep';
import ProviderSourceStep from './ai-gateway/ProviderSourceStep';
import type { AiGatewaySettingsSectionProps } from './ai-gateway/types';
import { useAiGatewaySettings } from './ai-gateway/useAiGatewaySettings';

/**
 * Tab cấu hình AI dành riêng cho Admin (kết nối Supabase Edge Function `vault-key-escrow`):
 * - Mặt chính giữ nguyên 1 ô nhập API Key + nút Lưu / Kiểm tra kết nối.
 * - Mọi tuỳ chọn nâng cao (Nguồn AI, Endpoint URL, Model, Dò Model, Cấp độ suy luận, System Prompt)
 *   nằm gọn bên trong mục thu gọn "Nâng cao" (`showAdvanced = false` mặc định).
 */
const AiGatewaySettingsSection: React.FC<AiGatewaySettingsSectionProps> = ({
  busy,
  onBusyChange,
  onFeedback,
}) => {
  const state = useAiGatewaySettings({ onBusyChange, onFeedback });
  const { showAdvanced, setShowAdvanced } = state;

  return (
    <div className="space-y-4">
      {/* Mặt chính mặc định: 1 ô nhập API Key đẩy lên Supabase Vault + Lưu / Kiểm tra */}
      <ApiKeyMainForm state={state} busy={busy} />

      {/* Mục Nâng cao (thu gọn mặc định theo S3 / Q3) */}
      <button
        type="button"
        aria-expanded={showAdvanced}
        onClick={() => setShowAdvanced((v) => !v)}
        className="w-full px-3.5 py-2.5 rounded-xl bg-paper-rail/50 hover:bg-paper-rail/80 border border-line text-xs text-ink-soft flex items-center justify-between transition-colors focus-ring"
      >
        <span className="flex items-center gap-2 font-medium">
          <SlidersHorizontal className="w-3.5 h-3.5 text-ink-soft" strokeWidth={1.5} />
          <span>Nâng cao</span>
          <span className="text-[11px] max-md:text-[12px] text-ink-mute font-normal">
            (Chọn nguồn AI, endpoint, model, suy luận, system prompt)
          </span>
        </span>
        {showAdvanced ? (
          <ChevronDown className="w-4 h-4 text-ink-soft shrink-0" strokeWidth={1.5} />
        ) : (
          <ChevronRight className="w-4 h-4 text-ink-soft shrink-0" strokeWidth={1.5} />
        )}
      </button>

      {showAdvanced && (
        <div className="space-y-4">
          <ProviderSourceStep state={state} busy={busy} />

          {/* Bước 2: Tải Danh Sách Model & Lưu cấu hình lên Supabase */}
          <ModelConfigStep state={state} busy={busy} onFeedback={onFeedback} />
        </div>
      )}
    </div>
  );
};

export default AiGatewaySettingsSection;

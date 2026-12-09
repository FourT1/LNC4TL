import type React from 'react';
import type {
  AiThinkingLevel,
  GatewayModelItem,
  GatewayProviderPreset,
  ServerAiGatewayPublicConfig,
} from '../../../core/types';
import {
  DEFAULT_GOOGLE_DIRECT_URL,
  MASTER_TUVI_SYSTEM_PROMPT,
  autoFindVaultWorkingModel,
  detectPresetFromUrl,
  fetchVaultAiGatewayModels,
  getPresetInfo,
  isLocalOrPrivateGatewayUrl,
  isProxyPreset,
  isSwitchableModelError,
  saveVaultAiGatewayConfig,
  testVaultAiGateway,
  type GatewayConnectionTestResult,
} from '../../../core/ai_chat_service';
import { SIMPLE_PROVIDER_LABELS, detectPresetFromApiKey } from './constants';
import type { AiGatewaySettingsSectionProps, ScanTriedItem } from './types';

type Setter<T> = React.Dispatch<React.SetStateAction<T>>;

/** Giá trị state hiện tại + setter mà các thao tác Vault cần đọc / ghi */
export interface AiGatewayVaultActionsContext {
  apiKeyInput: string;
  showAdvanced: boolean;
  providerPreset: GatewayProviderPreset;
  gatewayUrl: string;
  model: string;
  thinkingLevel: AiThinkingLevel;
  systemPersona: string;
  onBusyChange: AiGatewaySettingsSectionProps['onBusyChange'];
  onFeedback: AiGatewaySettingsSectionProps['onFeedback'];
  applyServerConfigToState: (cfg: ServerAiGatewayPublicConfig) => void;
  setApiKeyInput: Setter<string>;
  setProviderPreset: Setter<GatewayProviderPreset>;
  setGatewayUrl: Setter<string>;
  setModel: Setter<string>;
  setConnTestResult: Setter<GatewayConnectionTestResult | null>;
  setAccountModels: Setter<GatewayModelItem[]>;
  setModelsNote: Setter<string | null>;
  setTestingConn: Setter<boolean>;
  setScanningModels: Setter<boolean>;
  setScanProgress: Setter<string | null>;
  setScanTriedLog: Setter<ScanTriedItem[]>;
}

/**
 * Các thao tác gọi Supabase Edge Function `vault-key-escrow` (lưu, tải model, dò model, kiểm tra).
 * Tạo lại mỗi lần render (không memo) để luôn đọc state mới nhất, giống hệt closure gốc trong component.
 */
export function createAiGatewayVaultActions(ctx: AiGatewayVaultActionsContext) {
  const {
    apiKeyInput,
    showAdvanced,
    providerPreset,
    gatewayUrl,
    model,
    thinkingLevel,
    systemPersona,
    onBusyChange,
    onFeedback,
    applyServerConfigToState,
    setApiKeyInput,
    setProviderPreset,
    setGatewayUrl,
    setModel,
    setConnTestResult,
    setAccountModels,
    setModelsNote,
    setTestingConn,
    setScanningModels,
    setScanProgress,
    setScanTriedLog,
  } = ctx;

  /** Chuẩn bị payload cấu hình gửi lên `vault-key-escrow`, tự suy ra nguồn khi dán key ở mặt chính */
  const buildVaultPayload = () => {
    const trimmedKey = apiKeyInput.trim();
    if (!showAdvanced && trimmedKey) {
      const detected = detectPresetFromApiKey(trimmedKey);
      if (detected && detected !== providerPreset) {
        const info = getPresetInfo(detected);
        const autoModel =
          info?.defaultModel || (detected === 'openrouter' ? 'openrouter/auto' : model.trim());
        return {
          providerPreset: detected,
          gatewayUrl: info?.defaultUrl || DEFAULT_GOOGLE_DIRECT_URL,
          model: autoModel,
          thinkingLevel,
          systemPersona: systemPersona.trim() || MASTER_TUVI_SYSTEM_PROMPT,
          apiKey: trimmedKey,
        };
      }
    }

    const info = getPresetInfo(providerPreset);
    const resolvedUrl = gatewayUrl.trim() || info?.defaultUrl || DEFAULT_GOOGLE_DIRECT_URL;
    const resolvedModel =
      model.trim() ||
      (!isProxyPreset(providerPreset)
        ? info?.defaultModel || ''
        : providerPreset === 'openrouter'
        ? 'openrouter/auto'
        : '');

    return {
      providerPreset,
      gatewayUrl: resolvedUrl,
      model: resolvedModel,
      thinkingLevel,
      systemPersona: systemPersona.trim() || MASTER_TUVI_SYSTEM_PROMPT,
      ...(trimmedKey ? { apiKey: trimmedKey } : {}),
    };
  };

  /** Cập nhật API key ở ô nhập mặc định và tự nhận diện nguồn theo tiền tố key */
  const handleSimpleKeyChange = (nextKey: string) => {
    setApiKeyInput(nextKey);
    const detected = detectPresetFromApiKey(nextKey);
    if (detected && detected !== providerPreset) {
      const info = getPresetInfo(detected);
      setProviderPreset(detected);
      setGatewayUrl(info?.defaultUrl || DEFAULT_GOOGLE_DIRECT_URL);
      setModel(
        info?.defaultModel || (detected === 'openrouter' ? 'openrouter/auto' : '')
      );
      setConnTestResult(null);
      if (!isProxyPreset(detected) && info?.fallbackModels?.length) {
        setAccountModels(info.fallbackModels);
      }
    }
  };

  const validateCloudGatewayUrl = (urlToCheck: string): boolean => {
    if (isLocalOrPrivateGatewayUrl(urlToCheck)) {
      onFeedback({
        ok: false,
        text: 'Edge Function trên Supabase Cloud không thể gọi tới localhost / mạng nội bộ. Vui lòng chọn nguồn AI đám mây (Google Gemini, Claude, Groq, OpenRouter hoặc HTTPS Gateway công khai).',
      });
      return false;
    }
    return true;
  };

  const handleSaveGatewaySettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = buildVaultPayload();
    if (!validateCloudGatewayUrl(payload.gatewayUrl)) return;

    onBusyChange(true);
    onFeedback(null);
    try {
      const res = await saveVaultAiGatewayConfig(payload);
      if (!res.ok || !res.config) {
        onFeedback({
          ok: false,
          text: res.error || 'Không thể lưu cấu hình AI Gateway lên Supabase Vault.',
        });
        return;
      }

      applyServerConfigToState(res.config);
      setApiKeyInput('');
      const resolvedPreset =
        res.config.providerPreset || detectPresetFromUrl(res.config.gatewayUrl);
      const providerName = SIMPLE_PROVIDER_LABELS[resolvedPreset] || resolvedPreset;
      onFeedback({
        ok: true,
        text: res.config.hasApiKey
          ? `Đã mã hoá API Key trên Supabase Vault và lưu cấu hình (${providerName}${
              res.config.model ? ` • ${res.config.model}` : ''
            }).`
          : `Đã lưu cấu hình AI trên Supabase (${providerName} • Chưa lưu API Key trên Vault).`,
      });
    } finally {
      onBusyChange(false);
    }
  };

  const handleInspectAccountModels = async () => {
    const payload = buildVaultPayload();
    if (!validateCloudGatewayUrl(payload.gatewayUrl)) return;

    onBusyChange(true);
    onFeedback(null);
    setModelsNote(null);
    try {
      const res = await fetchVaultAiGatewayModels({
        providerPreset: payload.providerPreset,
        gatewayUrl: payload.gatewayUrl,
        apiKey: payload.apiKey,
      });
      if (res.ok) {
        setAccountModels(res.models);
        setModelsNote(res.note || null);
        onFeedback({
          ok: true,
          text: `Đã tải ${res.models.length} model từ máy chủ qua Supabase Vault. Hãy chọn 1 model bên dưới rồi bấm Lưu cấu hình!`,
        });
      } else {
        setAccountModels(res.models || []);
        setModelsNote(res.note || null);
        onFeedback({
          ok: false,
          text: res.error || 'Không tải được danh sách model từ nhà cung cấp AI.',
        });
      }
    } finally {
      onBusyChange(false);
    }
  };

  const handleAutoFindWorkingModel = async (failed?: GatewayConnectionTestResult | null) => {
    const payload = buildVaultPayload();
    if (!validateCloudGatewayUrl(payload.gatewayUrl)) return;

    const failedModel = failed?.requestedModel || payload.model;
    const slashIdx = failedModel ? failedModel.indexOf('/') : -1;
    const skipPrefix =
      failed?.errorType === 'FreeUsageLimitError' && slashIdx > 0
        ? failedModel.slice(0, slashIdx + 1)
        : '';

    setScanningModels(true);
    setScanTriedLog([]);
    setScanProgress('Đang dò model hoạt động tốt nhất thông qua Supabase Edge Function...');
    try {
      const found = await autoFindVaultWorkingModel({
        providerPreset: payload.providerPreset,
        gatewayUrl: payload.gatewayUrl,
        apiKey: payload.apiKey,
        excludeModels: failedModel ? [failedModel] : [],
        skipProviderPrefix: skipPrefix,
        maxCandidates: 12,
        onProgress: ({ index, total, model: m }) =>
          setScanProgress(`Đang thử model ${index}/${total} trên máy chủ: ${m}`),
      });

      if (found.ok && found.model) {
        setModel(found.model);
        if (found.testResult) setConnTestResult(found.testResult);
        setScanTriedLog([]);

        const savedRes = await saveVaultAiGatewayConfig({
          ...payload,
          model: found.model,
        });
        if (savedRes.ok && savedRes.config) {
          applyServerConfigToState(savedRes.config);
          setApiKeyInput('');
        }

        onFeedback({
          ok: true,
          text: failedModel
            ? `Model "${failedModel}" đang lỗi — đã tự động chuyển và lưu model hoạt động trên Supabase: "${found.model}".`
            : `Đã tìm thấy và lưu model hoạt động tốt nhất trên Supabase: "${found.model}".`,
        });
      } else {
        setScanTriedLog(found.tried || []);
        onFeedback({
          ok: false,
          text: found.error || 'Không tìm được model nào đang hoạt động từ máy chủ.',
        });
      }
    } finally {
      setScanningModels(false);
      setScanProgress(null);
    }
  };

  const handleRunConnectionTest = async (saveBeforeTest = false) => {
    const payload = buildVaultPayload();
    if (!validateCloudGatewayUrl(payload.gatewayUrl)) return;

    setTestingConn(true);
    setConnTestResult(null);
    onFeedback(null);
    try {
      let activePayload = payload;
      if (saveBeforeTest || Boolean(payload.apiKey)) {
        const saved = await saveVaultAiGatewayConfig(payload);
        if (saved.ok && saved.config) {
          applyServerConfigToState(saved.config);
          setApiKeyInput('');
          activePayload = {
            providerPreset: saved.config.providerPreset,
            gatewayUrl: saved.config.gatewayUrl,
            model: saved.config.model,
            thinkingLevel: saved.config.thinkingLevel,
            systemPersona: saved.config.systemPersona,
          };
        } else if (!saved.ok) {
          onFeedback({
            ok: false,
            text: saved.error || 'Không thể lưu API Key lên Supabase Vault trước khi kiểm tra.',
          });
          return;
        }
      }

      const res = await testVaultAiGateway({
        providerPreset: activePayload.providerPreset,
        gatewayUrl: activePayload.gatewayUrl,
        model: activePayload.model,
        thinkingLevel: activePayload.thinkingLevel,
      });
      setConnTestResult(res);
      if (!res.ok && activePayload.model && isSwitchableModelError(res.status, res.errorType)) {
        setTestingConn(false);
        await handleAutoFindWorkingModel(res);
      }
    } finally {
      setTestingConn(false);
    }
  };

  return {
    handleSimpleKeyChange,
    handleSaveGatewaySettings,
    handleInspectAccountModels,
    handleAutoFindWorkingModel,
    handleRunConnectionTest,
  };
}

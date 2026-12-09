import { useState, useEffect, useCallback } from 'react';
import type {
  AiThinkingLevel,
  GatewayModelItem,
  GatewayProviderPreset,
  ServerAiGatewayPublicConfig,
} from '../../../core/types';
import {
  DEFAULT_AI_MODEL,
  DEFAULT_GOOGLE_DIRECT_URL,
  MASTER_TUVI_SYSTEM_PROMPT,
  detectPresetFromUrl,
  fetchVaultAiGatewayStatus,
  getPresetInfo,
  isLocalOrPrivateGatewayUrl,
  isProxyPreset,
  saveAiGatewayConfig,
  type GatewayConnectionTestResult,
} from '../../../core/ai_chat_service';
import { SIMPLE_PROVIDER_LABELS, detectProxyBranch } from './constants';
import type { AiGatewaySettingsSectionProps, ScanTriedItem } from './types';
import { createAiGatewayVaultActions } from './vaultActions';

type UseAiGatewaySettingsArgs = Pick<AiGatewaySettingsSectionProps, 'onBusyChange' | 'onFeedback'>;

/**
 * Toàn bộ state + handler của tab cấu hình AI (Admin): đồng bộ trạng thái Vault khi mở,
 * chọn nguồn / Gateway, và các thao tác Vault (tách sang `vaultActions.ts`).
 */
export function useAiGatewaySettings({ onBusyChange, onFeedback }: UseAiGatewaySettingsArgs) {
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [providerPreset, setProviderPreset] = useState<GatewayProviderPreset>('lnc_google');
  const [gatewayUrl, setGatewayUrl] = useState(DEFAULT_GOOGLE_DIRECT_URL);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [hasVaultKey, setHasVaultKey] = useState(false);
  const [vaultKeyHint, setVaultKeyHint] = useState('');
  const [model, setModel] = useState(DEFAULT_AI_MODEL);
  const [modelSearch, setModelSearch] = useState('');
  const [thinkingLevel, setThinkingLevel] = useState<AiThinkingLevel>('MEDIUM');
  const [systemPersona, setSystemPersona] = useState(MASTER_TUVI_SYSTEM_PROMPT);
  const [showApiKey, setShowApiKey] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showAdvancedUrl, setShowAdvancedUrl] = useState(false);
  const [accountModels, setAccountModels] = useState<GatewayModelItem[]>([]);
  const [modelsNote, setModelsNote] = useState<string | null>(null);
  const [testingConn, setTestingConn] = useState(false);
  const [connTestResult, setConnTestResult] = useState<GatewayConnectionTestResult | null>(null);
  const [scanningModels, setScanningModels] = useState(false);
  const [scanProgress, setScanProgress] = useState<string | null>(null);
  const [scanTriedLog, setScanTriedLog] = useState<ScanTriedItem[]>([]);

  const applyServerConfigToState = useCallback((cfg: ServerAiGatewayPublicConfig) => {
    const resolvedPreset = cfg.providerPreset || detectPresetFromUrl(cfg.gatewayUrl);
    setProviderPreset(resolvedPreset);
    setGatewayUrl(cfg.gatewayUrl || DEFAULT_GOOGLE_DIRECT_URL);
    setModel(cfg.model || DEFAULT_AI_MODEL);
    setThinkingLevel(cfg.thinkingLevel || 'MEDIUM');
    setSystemPersona(cfg.systemPersona || MASTER_TUVI_SYSTEM_PROMPT);
    setHasVaultKey(Boolean(cfg.hasApiKey));
    setVaultKeyHint(cfg.keyHint || '');

    // Chỉ đồng bộ metadata không nhạy cảm xuống localStorage, tuyệt đối không lưu raw API Key
    saveAiGatewayConfig({
      providerPreset: resolvedPreset,
      gatewayUrl: cfg.gatewayUrl || DEFAULT_GOOGLE_DIRECT_URL,
      virtualKey: '',
      model: cfg.model || DEFAULT_AI_MODEL,
      thinkingLevel: cfg.thinkingLevel || 'MEDIUM',
      systemPersona: cfg.systemPersona || MASTER_TUVI_SYSTEM_PROMPT,
    });

    const presetInfo = getPresetInfo(resolvedPreset);
    if (!isProxyPreset(resolvedPreset) && presetInfo?.fallbackModels?.length) {
      setAccountModels((prev) => (prev.length > 0 ? prev : presetInfo.fallbackModels || []));
      setModelsNote((prev) =>
        prev ||
        'Đang hiển thị sẵn các model đám mây phổ biến. Bạn có thể bấm Kiểm tra kết nối ngay hoặc tải danh sách mới nhất từ máy chủ.'
      );
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoadingStatus(true);
    void fetchVaultAiGatewayStatus()
      .then((res) => {
        if (cancelled) return;
        if (res.ok && res.config) {
          applyServerConfigToState(res.config);
        } else if (res.error) {
          const fallbackInfo = getPresetInfo('lnc_google');
          if (fallbackInfo?.fallbackModels?.length) {
            setAccountModels(fallbackInfo.fallbackModels);
          }
          onFeedback({
            ok: false,
            text: res.error,
          });
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingStatus(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [applyServerConfigToState, onFeedback]);

  const handleSelectPreset = (presetId: GatewayProviderPreset) => {
    const presetInfo = getPresetInfo(presetId);
    const nextUrl =
      presetId === 'openrouter'
        ? 'https://openrouter.ai/api/v1'
        : presetInfo?.defaultUrl || '';
    const nextModel =
      presetInfo?.defaultModel || (presetId === 'openrouter' ? 'openrouter/auto' : '');

    setProviderPreset(presetId);
    setGatewayUrl(nextUrl);
    setModel(nextModel);
    setShowAdvancedUrl(false);
    onFeedback(null);
    setConnTestResult(null);
    setScanTriedLog([]);

    if (!isProxyPreset(presetId) && presetInfo?.fallbackModels?.length) {
      setAccountModels(presetInfo.fallbackModels);
      setModelsNote(
        'Đã nạp sẵn model mặc định & danh sách phổ biến. Bấm Lưu cấu hình hoặc Kiểm tra kết nối để áp dụng lên Supabase Vault.'
      );
    } else {
      setAccountModels([]);
      setModelsNote(null);
    }
  };

  const handleSelectProxyMode = () => {
    const targetPreset: GatewayProviderPreset = isProxyPreset(providerPreset)
      ? providerPreset
      : 'openrouter';
    handleSelectPreset(targetPreset);
  };

  const handleProxyUrlChange = (nextUrl: string) => {
    const nextBranch = detectProxyBranch(nextUrl);
    if (nextBranch !== providerPreset) {
      setProviderPreset(nextBranch);
      setConnTestResult(null);
      setAccountModels([]);
      setModelsNote(null);
      if (nextBranch === 'openrouter' && !model.trim()) {
        setModel('openrouter/auto');
      }
    }
    setGatewayUrl(nextUrl);
  };

  const {
    handleSimpleKeyChange,
    handleSaveGatewaySettings,
    handleInspectAccountModels,
    handleAutoFindWorkingModel,
    handleRunConnectionTest,
  } = createAiGatewayVaultActions({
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
  });

  const inProxyMode = isProxyPreset(providerPreset);
  const activePresetInfo = getPresetInfo(providerPreset);
  const isLocalUrl = isLocalOrPrivateGatewayUrl(gatewayUrl);
  const detectedProxyBadge =
    SIMPLE_PROVIDER_LABELS[providerPreset] || activePresetInfo?.label || 'Custom Gateway';

  const activeProviderLabel = SIMPLE_PROVIDER_LABELS[providerPreset] || 'Custom Gateway';
  const defaultDocsUrl = activePresetInfo?.docsUrl && !isLocalOrPrivateGatewayUrl(activePresetInfo.docsUrl)
    ? activePresetInfo.docsUrl
    : 'https://aistudio.google.com/apikey';
  const defaultDocsLabel =
    activePresetInfo?.docsLabel && !isLocalOrPrivateGatewayUrl(activePresetInfo.docsUrl || '')
      ? activePresetInfo.docsLabel
      : 'Lấy Key Google AI Studio';

  return {
    loadingStatus,
    providerPreset,
    gatewayUrl,
    setGatewayUrl,
    apiKeyInput,
    setApiKeyInput,
    hasVaultKey,
    vaultKeyHint,
    model,
    setModel,
    modelSearch,
    setModelSearch,
    thinkingLevel,
    setThinkingLevel,
    systemPersona,
    setSystemPersona,
    showApiKey,
    setShowApiKey,
    showAdvanced,
    setShowAdvanced,
    showAdvancedUrl,
    setShowAdvancedUrl,
    accountModels,
    modelsNote,
    testingConn,
    connTestResult,
    scanningModels,
    scanProgress,
    scanTriedLog,
    handleSelectPreset,
    handleSelectProxyMode,
    handleProxyUrlChange,
    handleSimpleKeyChange,
    handleSaveGatewaySettings,
    handleInspectAccountModels,
    handleAutoFindWorkingModel,
    handleRunConnectionTest,
    inProxyMode,
    activePresetInfo,
    isLocalUrl,
    detectedProxyBadge,
    activeProviderLabel,
    defaultDocsUrl,
    defaultDocsLabel,
  };
}

export type AiGatewaySettingsState = ReturnType<typeof useAiGatewaySettings>;

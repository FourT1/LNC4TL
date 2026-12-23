// ============================================================================
// ai_chat_service.ts — Barrel Facade giữ 100% tương thích đường dẫn import
// (Tách thành các module chuyên biệt trong src/core/ai/*; không import React)
// ============================================================================

export {
  DEFAULT_AI_MODEL,
  DEFAULT_GOOGLE_DIRECT_URL,
  DIRECT_GATEWAY_PRESETS,
  GATEWAY_PRESETS,
  PROXY_GATEWAY_PRESETS,
  MASTER_TUVI_SYSTEM_PROMPT,
  MASTER_QUICK_PROMPTS,
  detectPresetFromUrl,
  getPresetInfo,
  isProxyPreset,
  isLocalOrPrivateGatewayUrl,
  getProviderProfile,
  getAiGatewayConfig,
  saveAiGatewayConfig,
  setupGatewayAccountAuth,
  type GatewayPresetInfo,
} from './ai/gateway_config';

export {
  SWITCHABLE_HTTP_STATUSES,
  scoreModelQuality,
  rankModelsBestToWorst,
  classifyGatewayError,
  fetchVaultAiGatewayStatus,
  saveVaultAiGatewayConfig,
  testVaultAiGateway,
  fetchVaultAiGatewayModels,
  autoFindVaultWorkingModel,
  isSwitchableModelError,
  buildSmartProbeQueue,
  callMasterGatewayCompletion,
  callWithAutoFailover,
  type GatewayConnectionTestResult,
  type FindWorkingModelResult,
} from './ai/gateway_transport';

export {
  buildFullAstroContext,
  buildSessionTitle,
  buildConversationSummary,
  getMasterModerationState,
  recordMasterAbuseStrike,
  autoGenerateMasterChartReading,
  sendChatToMasterAi,
  type MasterModerationState,
} from './ai/master_tuvi_prompts';

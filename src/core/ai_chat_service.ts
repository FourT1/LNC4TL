// ============================================================================
// ai_chat_service.ts — Barrel Facade giữ 100% tương thích đường dẫn import
// (Tách thành các module chuyên biệt trong src/core/ai/*; không import React)
// ============================================================================

export {
  DEFAULT_AI_MODEL,
  DEFAULT_GATEWAY_URL,
  DEFAULT_VIRTUAL_KEY,
  GATEWAY_PRESETS,
  MASTER_TUVI_SYSTEM_PROMPT,
  MASTER_QUICK_PROMPTS,
  detectPresetFromUrl,
  resolveGatewayEndpoints,
  getProviderProfile,
  getAiGatewayConfig,
  saveAiGatewayConfig,
  setupGatewayAccountAuth,
  type GatewayPresetInfo,
} from './ai/gateway_config';

export {
  SWITCHABLE_HTTP_STATUSES,
  extractDetailedGatewayError,
  scoreModelQuality,
  rankModelsBestToWorst,
  checkGatewayHealth,
  fetchAccountModelsFromGateway,
  testAiGatewayConnection,
  isSwitchableModelError,
  buildSmartProbeQueue,
  findWorkingModelOnGateway,
  callMasterGatewayCompletion,
  type DetailedGatewayError,
  type GatewayConnectionTestResult,
  type FindWorkingModelResult,
} from './ai/gateway_transport';

export {
  buildFullAstroContext,
  buildMasterAutoReadingOffline,
  autoGenerateMasterChartReading,
  sendChatToMasterAi,
} from './ai/master_tuvi_prompts';

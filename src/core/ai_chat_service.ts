// ============================================================================
// ai_chat_service.ts — Cổng chung của dịch vụ AI: cấu hình gateway, client Edge
// Function (`vault-key-escrow` cho Admin, `master-ai-gateway` cho mọi người dùng),
// xếp hạng/dò model và prompt Đại Sư. Phần thân nằm trong src/core/ai/*.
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
  type GatewayPresetInfo,
} from './ai/gateway_config';

export {
  SWITCHABLE_HTTP_STATUSES,
  classifyGatewayError,
  isSwitchableModelError,
} from './ai/gateway/errors';
export {
  buildSmartProbeQueue,
  rankModelsBestToWorst,
  scoreModelQuality,
} from './ai/gateway/model_ranking';
export type { FindWorkingModelResult, GatewayConnectionTestResult } from './ai/gateway/types';
export {
  autoFindVaultWorkingModel,
  fetchVaultAiGatewayModels,
  fetchVaultAiGatewayStatus,
  saveVaultAiGatewayConfig,
  testVaultAiGateway,
} from './ai/gateway/vault_client';
export { callMasterGatewayCompletion, callWithAutoFailover } from './ai/gateway/master_client';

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

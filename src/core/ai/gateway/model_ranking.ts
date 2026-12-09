// ============================================================================
// ai/gateway/model_ranking.ts — Chấm điểm, xếp hạng Model & xây hàng đợi dò Model
// ============================================================================

import type { AiGatewayConfig, GatewayModelItem } from '../../types';
import { detectPresetFromUrl } from '../gateway_config';

/** Lấy tiền tố nhà cung cấp (VD: "oc/" từ "oc/deepseek-v4.1-flash-free") */
export function providerPrefixOf(modelId: string): string {
  const idx = modelId.indexOf('/');
  return idx > 0 ? modelId.slice(0, idx + 1) : '';
}

/**
 * Chấm điểm "chất lượng" model theo tên để sắp xếp từ TỐT NHẤT đến TỆ NHẤT.
 */
export function scoreModelQuality(modelId: string): number {
  const id = (modelId || '').toLowerCase();
  if (
    /(embed|tts|whisper|imagen|image-gen|veo|aqa|moderation|audio|transcrib|rerank|robotics|computer-use|deep-research|native-audio|learnlm|safeguard|prompt-guard|llama-guard|shieldgemma|\blive\b)/.test(
      id
    )
  ) {
    return -999;
  }

  const tiers: Array<[RegExp, number]> = [
    [/opus/, 100],
    [/\bgpt-5\b/, 95],
    [/\bo3\b|o3-pro/, 92],
    [/gemini-[\d.]+-pro|gemini-pro|-pro\b/, 90],
    [/sonnet/, 88],
    [/grok-4/, 86],
    [/gpt-4\.1|gpt-4o/, 84],
    [/deepseek-(r1|reasoner)/, 84],
    [/deepseek/, 80],
    [/qwen3|qwen-max|qwen-plus/, 78],
    [/kimi|glm-4|minimax/, 76],
    [/flash/, 70],
    [/haiku/, 68],
    [/llama/, 60],
    [/mistral|mixtral/, 60],
    [/gemma/, 55],
  ];
  let score = 40;
  for (const [re, val] of tiers) {
    if (re.test(id)) score = Math.max(score, val);
  }

  const ver = /(?:^|[-_/ v])(\d{1,2}(?:\.\d{1,2})?)(?=[-_.:]|$)/.exec(id);
  if (ver) {
    const v = parseFloat(ver[1]);
    if (v > 0 && v < 20) score += v * 3;
  }
  const size = /(\d{2,3})b\b/.exec(id);
  if (size) score += Math.min(10, parseInt(size[1], 10) / 40);

  if (/(?:^|[-_/.])(mini|nano|lite|small|tiny)\b/.test(id)) score -= 15;
  if (/\b([1-9])b\b/.test(id)) score -= 20;
  if (/preview|exp/.test(id)) score -= 3;
  if (/:free|-free\b/.test(id)) score -= 2;
  if (/thinking/.test(id)) score += 2;
  return score;
}

/** Sắp xếp danh sách model từ tốt nhất đến tệ nhất, bỏ model không dùng để chat */
export function rankModelsBestToWorst<T extends { id: string }>(models: T[]): T[] {
  return models
    .map((m) => ({ m, s: scoreModelQuality(m.id) }))
    .filter((x) => x.s > -999)
    .sort((a, b) => b.s - a.s)
    .map((x) => x.m);
}

function interleaveByGroup<T>(items: T[], getGroup: (item: T) => string): T[] {
  const buckets = new Map<string, T[]>();
  for (const item of items) {
    const key = getGroup(item);
    const list = buckets.get(key);
    if (list) list.push(item);
    else buckets.set(key, [item]);
  }
  const result: T[] = [];
  const queues = Array.from(buckets.values());
  let remaining = true;
  while (remaining) {
    remaining = false;
    for (const q of queues) {
      if (q.length > 0) {
        result.push(q.shift()!);
        if (q.length > 0) remaining = true;
      }
    }
  }
  return result;
}

/**
 * Xây dựng hàng đợi ứng viên thông minh (từ tốt nhất đến tệ nhất) theo từng loại Gateway.
 */
export function buildSmartProbeQueue(
  models: GatewayModelItem[],
  cfg: Pick<AiGatewayConfig, 'providerPreset' | 'gatewayUrl'>,
  opts?: { excludeModels?: string[]; skipProviderPrefix?: string; maxCandidates?: number }
): string[] {
  const exclude = new Set((opts?.excludeModels || []).map((m) => m.trim()).filter(Boolean));
  const skipPrefix = (opts?.skipProviderPrefix || '').trim();
  const limit = opts?.maxCandidates ?? 12;
  const preset = cfg.providerPreset || detectPresetFromUrl(cfg.gatewayUrl);

  const ranked = rankModelsBestToWorst(models)
    .filter((m) => !exclude.has(m.id))
    .filter((m) => !skipPrefix || !m.id.startsWith(skipPrefix));

  const seen = new Set<string>();
  const out: string[] = [];
  const pushUnique = (id: string) => {
    if (!id || seen.has(id) || exclude.has(id)) return;
    seen.add(id);
    out.push(id);
  };

  if (preset === 'openrouter') {
    const paid = ranked.filter((m) => !/:free\b/i.test(m.id) && m.id !== 'openrouter/free');
    for (const m of paid.slice(0, 2)) pushUnique(m.id);
    pushUnique('openrouter/free');
    const freeList = ranked.filter((m) => /:free\b/i.test(m.id));
    for (const m of interleaveByGroup(freeList, (x) => providerPrefixOf(x.id) || 'other')) {
      pushUnique(m.id);
    }
    return out.slice(0, limit);
  }

  if (preset === 'lnc_google') {
    const pros = ranked.filter((m) => /\bpro\b|-pro\b/i.test(m.id));
    const flashes = ranked.filter(
      (m) => /flash/i.test(m.id) && !/lite/i.test(m.id) && !/\bpro\b|-pro\b/i.test(m.id)
    );
    const litesAndGemma = ranked.filter(
      (m) => /lite|gemma/i.test(m.id) && !/\bpro\b|-pro\b/i.test(m.id)
    );
    for (const m of pros.slice(0, 2)) pushUnique(m.id);
    for (const m of flashes.slice(0, 5)) pushUnique(m.id);
    for (const m of litesAndGemma.slice(0, 5)) pushUnique(m.id);
    for (const m of ranked) pushUnique(m.id);
    return out.slice(0, limit);
  }

  const diverse = interleaveByGroup(ranked, (x) => providerPrefixOf(x.id) || '_root');
  for (const m of diverse) pushUnique(m.id);
  return out.slice(0, limit);
}

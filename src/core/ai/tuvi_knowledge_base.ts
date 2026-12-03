// ============================================================================
// ai/tuvi_knowledge_base.ts — Bộ chọn tri thức Tử Vi 4 Khối theo chủ đề & ưu tiên
// (Tách biệt hoàn toàn với MASTER_TUVI_SYSTEM_PROMPT để tránh trùng lặp & tốn token)
// ============================================================================

import { TUVI_KNOWLEDGE_BLOCKS } from '../../data/tuvi/knowledge_blocks';
import { normalizeViText } from './tuvi_context_engine';

const VARIANT_TRIGGER_RE =
  /(di ban|phai khac|can canh|can nham|can quy|thang nhuan|ty muon|khac phai)/;
const MAX_KNOWLEDGE_CHARS = 1900;

/**
 * Chọn tối đa 3 mảnh tri thức chuyên môn khớp nhất với câu hỏi hiện tại (ưu tiên thuật ngữ
 * ở câu hỏi hiện tại cao hơn ngữ cảnh cũ để tránh ngữ cảnh cũ đè mất câu hỏi lý thuyết mới).
 */
export function selectKnowledgeSnippets(
  question: string,
  contextTexts: string[] = []
): string {
  const normQuestion = normalizeViText((question || '').trim());
  if (!normQuestion) return '';

  const normContext = normalizeViText(contextTexts.filter(Boolean).join('\n'));
  const asksVariant = VARIANT_TRIGGER_RE.test(normQuestion);

  const scored = TUVI_KNOWLEDGE_BLOCKS.map((entry) => {
    if (entry.variantOnly && !asksVariant) {
      return { entry, score: 0 };
    }
    let score = 0;
    if (entry.priorityKeywords && entry.priorityKeywords.test(normQuestion)) {
      score += 10;
    }
    if (entry.keywords.test(normQuestion)) {
      score += 5;
    }
    if (!entry.variantOnly && normContext && entry.keywords.test(normContext)) {
      score += 2;
    }
    return { entry, score };
  })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) return '';

  const picked: string[] = [];
  let totalLen = 0;
  for (const item of scored.slice(0, 3)) {
    if (picked.length > 0 && totalLen + item.entry.content.length > MAX_KNOWLEDGE_CHARS) {
      break;
    }
    picked.push(item.entry.content);
    totalLen += item.entry.content.length;
  }

  return [
    `=== TRI THỨC TỬ VI & PHONG THỦY THAM CHIẾU (4 KHỐI CỐT LÕI) ===`,
    ...picked,
  ].join('\n');
}

/**
 * Mảnh tri thức cố định gọn cho chế độ Luận Tổng Quan tự động (dùng chung nền tri thức với chat).
 */
export function getOverviewKnowledgeSnippet(): string {
  const overviewIds = new Set(['yinyang_wuxing', 'timing_4_layers', 'modern_symbolism']);
  const blocks = TUVI_KNOWLEDGE_BLOCKS.filter((b) => overviewIds.has(b.id)).map((b) => b.content);
  if (blocks.length === 0) return '';
  return [
    `=== NGUYÊN TẮC LUẬN TỔNG QUAN (4 KHỐI CỐT LÕI) ===`,
    ...blocks,
  ].join('\n');
}

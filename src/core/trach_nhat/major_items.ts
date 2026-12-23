// ============================================================================
// trach_nhat/major_items.ts — Chọn vài việc lớn nhất trong danh sách Nghi / Kỵ
// để hiện gọn ở thẻ ngày (danh sách đầy đủ có thể tới 30 việc).
// ============================================================================
import { ITEM_WEIGHT, hanToViet } from './constants';

/** Trọng số theo tên tiếng Việt, vì yiList / jiList của lịch đã dịch sẵn */
const WEIGHT_BY_NAME = new Map(
  Object.entries(ITEM_WEIGHT).map(([han, weight]) => [hanToViet(han), weight] as const)
);

/** Tối đa `limit` việc, ưu tiên việc trọng yếu; cùng trọng số thì giữ thứ tự của lịch. */
export function pickMajorItems(items: readonly string[], limit = 4): string[] {
  return items
    .map((name, order) => ({ name, order, weight: WEIGHT_BY_NAME.get(name) ?? 1 }))
    .sort((a, b) => b.weight - a.weight || a.order - b.order)
    .slice(0, limit)
    .map((item) => item.name);
}

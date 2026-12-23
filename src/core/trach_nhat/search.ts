// ============================================================================
// trach_nhat/search.ts — Tìm ngày đẹp trong khoảng, chọn top N, gom theo tháng
// và ngày đẹp nhất cho từng nhóm việc
// ============================================================================
import { CATEGORY_LABEL, DO_MANH_ORDER, MAX_SCAN_DAYS } from './constants';
import { countDays, isWeekend, startOfDay } from './date_helpers';
import { getDayContext, type DayContext } from './day_context';
import { evaluateDay, scoreWithContext } from './scoring';
import type { BestDayFilter, NgayTotResult, TieuChiLoc, ViecCategory } from './types';

export function findGoodDays(tieuChi: TieuChiLoc): NgayTotResult[] {
  const from = startOfDay(tieuChi.tuNgay);
  const to = startOfDay(tieuChi.denNgay);
  const results: NgayTotResult[] = [];
  if (to.getTime() < from.getTime()) return results;

  const minOrder = DO_MANH_ORDER[tieuChi.doManhToiThieu];
  const limit = Math.min(countDays(from, to), MAX_SCAN_DAYS);

  for (let i = 0; i < limit; i += 1) {
    const cur = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i);
    try {
      const r = evaluateDay(cur, tieuChi);
      const pass =
        DO_MANH_ORDER[r.doManh] >= minOrder &&
        (!tieuChi.chiHoangDao || r.hoangDao) &&
        (!tieuChi.chiCuoiTuan || isWeekend(cur)) &&
        (!tieuChi.chiNgayRam || r.info.lunarDay === 15) &&
        !r.biXungTuoi;
      if (pass) results.push(r);
    } catch {
      // Bỏ qua ngày lỗi, không làm hỏng cả lần tìm
    }
  }

  results.sort((a, b) => b.diem - a.diem || a.dateKey.localeCompare(b.dateKey));
  return results;
}

/**
 * Ngày đẹp nhất cho từng loại việc trong một khoảng.
 * Chỉ dựng dữ liệu lịch một lần cho mỗi ngày, sau đó chấm cho 8 nhóm việc.
 */
export function bestDayPerCategory(
  tuNgay: Date,
  denNgay: Date,
  filter: BestDayFilter = {},
): Array<{ cat: ViecCategory; label: string; best: NgayTotResult | null }> {
  const cats = Object.keys(CATEGORY_LABEL) as ViecCategory[];
  const bestMap = new Map<ViecCategory, NgayTotResult>();
  const from = startOfDay(tuNgay);
  const to = startOfDay(denNgay);
  if (to.getTime() < from.getTime()) {
    return cats.map((cat) => ({ cat, label: CATEGORY_LABEL[cat], best: null }));
  }

  const limit = Math.min(countDays(from, to), MAX_SCAN_DAYS);
  const minOrder = DO_MANH_ORDER[filter.doManhToiThieu ?? 'kha'];
  const minLevel = filter.doManhToiThieu ?? 'kha';

  for (let i = 0; i < limit; i += 1) {
    const cur = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i);
    let ctx: DayContext;
    try {
      ctx = getDayContext(cur);
    } catch {
      continue;
    }

    if (filter.chiHoangDao && !ctx.info.isHuangDao) continue;
    if (filter.chiCuoiTuan && !isWeekend(cur)) continue;
    if (filter.chiNgayRam && ctx.info.lunarDay !== 15) continue;

    for (const cat of cats) {
      const r = scoreWithContext(cur, ctx, {
        categories: [cat],
        doManhToiThieu: minLevel,
        chiHoangDao: !!filter.chiHoangDao,
        chiCuoiTuan: !!filter.chiCuoiTuan,
        chiNgayRam: !!filter.chiNgayRam,
        tuoiLoc: filter.tuoiLoc ?? 'none',
        userProfile: filter.userProfile ?? null,
        partnerTemp: cat === 'honNhan' ? (filter.partnerTemp ?? null) : null,
        tuNgay: from,
        denNgay: to,
      });
      if (r.biXungTuoi) continue;
      if (DO_MANH_ORDER[r.doManh] < minOrder) continue;
      const prev = bestMap.get(cat);
      if (!prev || r.diem > prev.diem || (r.diem === prev.diem && r.dateKey < prev.dateKey)) {
        bestMap.set(cat, r);
      }
    }
  }

  return cats.map((cat) => ({
    cat,
    label: CATEGORY_LABEL[cat],
    best: bestMap.get(cat) ?? null,
  }));
}

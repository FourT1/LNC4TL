// ============================================================================
// people.ts — Bộ lọc người hiển thị (T / L / cả hai) dùng chung cho 4 tab
// ============================================================================

import type { PersonId, CoupleDayScore, DayScore } from './types';

/** Danh sách người đang được chọn; luôn có ít nhất 1 người, thứ tự T → L. */
export type PeopleSelection = PersonId[];

/** Mặc định khi mở app: chọn cả T và L. */
export const ALL_PEOPLE: PeopleSelection = ['T', 'L'];

/** Bật/tắt một người; không cho tắt người cuối cùng (tránh màn hình trống). */
export function togglePerson(sel: PeopleSelection, id: PersonId): PeopleSelection {
  if (sel.includes(id)) {
    return sel.length > 1 ? sel.filter((p) => p !== id) : sel;
  }
  return ALL_PEOPLE.filter((p) => p === id || sel.includes(p));
}

/** Đang chọn cả hai người? */
export function isBoth(sel: PeopleSelection): boolean {
  return sel.includes('T') && sel.includes('L');
}

/** Người duy nhất đang chọn; null nếu chọn cả hai. */
export function soloPerson(sel: PeopleSelection): PersonId | null {
  return isBoth(sel) ? null : sel[0] ?? null;
}

/** Điểm ngày theo lựa chọn: cả hai → điểm cặp đôi, một người → điểm riêng. */
export function pickDayScore(score: CoupleDayScore, sel: PeopleSelection): DayScore {
  const solo = soloPerson(sel);
  if (solo === 'T') return score.scoreT;
  if (solo === 'L') return score.scoreL;
  return score.combined;
}

/** Lọc sự kiện/nhật ký: một người → mục của người đó + mục chung ('both'). */
export function filterByPeople<T extends { personId: PersonId | 'both' }>(
  items: T[],
  sel: PeopleSelection,
): T[] {
  const solo = soloPerson(sel);
  if (!solo) return items;
  return items.filter((it) => it.personId === solo || it.personId === 'both');
}

/** Người mặc định khi tạo mục mới trong JournalModal. */
export function defaultEntryPerson(sel: PeopleSelection): PersonId | 'both' {
  return soloPerson(sel) ?? 'both';
}

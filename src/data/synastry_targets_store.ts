// ============================================================================
// synastry_targets_store.ts — Lưu trữ lịch sử đối tượng so sánh Duyên Phận
// Cô lập theo cặp (familyId, memberId) trong localStorage (tối đa 10 đối tượng).
// ============================================================================

import type { SavedSynastryTarget } from '../core/types';

const MAX_SAVED_TARGETS = 10;

const storageKey = (familyId: string, memberId: string): string =>
  `lnc4tl:synastry_targets_v1:${familyId || 'default'}:${memberId || 'T'}`;

/** Tạo khóa nhận diện trùng hồ sơ để cập nhật thay vì nhân bản */
const signatureOf = (t: Pick<SavedSynastryTarget, 'name' | 'solarBirthDate' | 'birthTimeIndex' | 'gender'>): string =>
  `${(t.name || '').trim().toLowerCase()}|${t.solarBirthDate}|${t.birthTimeIndex}|${t.gender}`;

/** Đọc danh sách đối tượng so sánh đã lưu gần đây cho tài khoản hiện tại */
export function getSavedSynastryTargets(
  familyId: string,
  memberId: string
): SavedSynastryTarget[] {
  try {
    const raw = localStorage.getItem(storageKey(familyId, memberId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedSynastryTarget =>
        Boolean(item && typeof item.id === 'string' && typeof item.name === 'string' && typeof item.solarBirthDate === 'string')
    );
  } catch {
    return [];
  }
}

/** Lưu hoặc cập nhật một đối tượng so sánh duyên phận (mới nhất lên đầu, tối đa 10 mục) */
export function saveSynastryTarget(
  familyId: string,
  memberId: string,
  target: Omit<SavedSynastryTarget, 'savedAt'>
): SavedSynastryTarget[] {
  const current = getSavedSynastryTargets(familyId, memberId);
  const sig = signatureOf(target);
  const entry: SavedSynastryTarget = {
    ...target,
    savedAt: new Date().toISOString(),
  };

  const filtered = current.filter(
    (item) => item.id !== target.id && signatureOf(item) !== sig
  );
  const next = [entry, ...filtered].slice(0, MAX_SAVED_TARGETS);

  try {
    localStorage.setItem(storageKey(familyId, memberId), JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

/** Xoá một đối tượng khỏi danh sách đã so sánh gần đây */
export function deleteSynastryTarget(
  familyId: string,
  memberId: string,
  targetId: string
): SavedSynastryTarget[] {
  const next = getSavedSynastryTargets(familyId, memberId).filter(
    (item) => item.id !== targetId
  );
  try {
    localStorage.setItem(storageKey(familyId, memberId), JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

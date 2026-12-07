// ============================================================================
// profile_store.ts — Kho trạng thái đơn cho 1 Hồ sơ Cá nhân đang đăng nhập
// ============================================================================

import type { PersonProfile } from '../core/types';

let activeProfile: PersonProfile | null = null;
let storeVersion = 0;
const listeners = new Set<() => void>();

function notifyListeners(): void {
  storeVersion += 1;
  for (const fn of listeners) {
    try {
      fn();
    } catch (err) {
      console.error('[ProfileStore] Listener error:', err);
    }
  }
}

function isSameProfile(a: PersonProfile | null, b: PersonProfile | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.id === b.id &&
    a.name === b.name &&
    a.gender === b.gender &&
    a.solarBirthDate === b.solarBirthDate &&
    a.birthTimeIndex === b.birthTimeIndex &&
    a.avatar === b.avatar &&
    a.birthTimeExact === b.birthTimeExact &&
    a.birthTimeZone === b.birthTimeZone &&
    a.birthTimeAccuracy === b.birthTimeAccuracy
  );
}

/** Lấy hồ sơ cá nhân của tài khoản đang đăng nhập (`null` khi chưa đăng nhập) */
export function getActiveProfile(): PersonProfile | null {
  return activeProfile;
}

/** Cập nhật hồ sơ cá nhân đang đăng nhập (truyền `null` khi đăng xuất) */
export function setActiveProfile(profile: PersonProfile | null): void {
  const next = profile ? { ...profile } : null;
  if (isSameProfile(activeProfile, next)) {
    return;
  }
  activeProfile = next;
  notifyListeners();
}

/** Đăng ký lắng nghe khi hồ sơ cá nhân thay đổi */
export function subscribeProfileStore(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** Phiên bản store tăng dần mỗi khi hồ sơ thay đổi (dùng cho dependency của React hooks) */
export function getProfileStoreVersion(): number {
  return storeVersion;
}

/**
 * Tạo chuỗi định danh bất biến cho các thông số mệnh lý của hồ sơ cá nhân.
 * Dùng làm `profile_hash` trong cache điểm ngày & bản luận giải tháng để tự làm mới khi sửa ngày/giờ sinh.
 */
export function getProfileFingerprint(profile?: PersonProfile | null): string {
  const p = profile === undefined ? activeProfile : profile;
  if (!p) return 'guest';
  return `${p.id}|${p.name}|${p.gender}|${p.solarBirthDate}|${p.birthTimeIndex}`;
}

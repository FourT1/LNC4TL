// ============================================================================
// profile_store.ts — Kho quản lý Hồ sơ Thành viên Gia đình (tối đa 5 thành viên)
// Đồng bộ trực tiếp với profiles.json để giữ nguyên 100% tương thích với mọi Engine.
// ============================================================================

import rawProfiles from './profiles.json';
import type {
  PersonId,
  PersonProfile,
  ProfilesData,
  FamilyMember,
} from '../core/types';
import { DEFAULT_FAMILY_ID, MAX_FAMILY_MEMBERS } from '../core/auth';

/** Bản sao gốc bất biến của T và L từ profiles.json */
export const DEFAULT_PROFILES: ProfilesData = {
  T: {
    id: 'T',
    name: rawProfiles.T.name,
    gender: rawProfiles.T.gender as '男' | '女',
    solarBirthDate: rawProfiles.T.solarBirthDate,
    birthTimeIndex: rawProfiles.T.birthTimeIndex,
    avatar: rawProfiles.T.avatar,
  },
  L: {
    id: 'L',
    name: rawProfiles.L.name,
    gender: rawProfiles.L.gender as '男' | '女',
    solarBirthDate: rawProfiles.L.solarBirthDate,
    birthTimeIndex: rawProfiles.L.birthTimeIndex,
    avatar: rawProfiles.L.avatar,
  },
};

/**
 * Nhận diện bản ghi "Bạn Đời" giữ chỗ (placeholder) do luồng đăng ký cũ tự tạo
 * khi người dùng bỏ qua nhập bạn đời. Gia đình gốc T & L luôn được xem là thật.
 */
export function isPlaceholderPartnerMember(member: FamilyMember): boolean {
  if (member.familyId === DEFAULT_FAMILY_ID) return false;
  if (member.role !== 'partner') return false;
  const normName = (member.name || '').trim().toLowerCase();
  return (
    normName === 'bạn đời' &&
    member.solarBirthDate === DEFAULT_PROFILES.L.solarBirthDate
  );
}

/** Tạo 2 thành viên mặc định (T và L) cho gia đình gốc */
export function getDefaultFamilyMembers(familyId: string = DEFAULT_FAMILY_ID): FamilyMember[] {
  return [
    {
      ...DEFAULT_PROFILES.T,
      familyId,
      slotKey: 'T',
      role: 'owner',
    },
    {
      ...DEFAULT_PROFILES.L,
      familyId,
      slotKey: 'L',
      role: 'partner',
    },
  ];
}

let currentMembers: FamilyMember[] = getDefaultFamilyMembers();
let selectedMemberIds: string[] = ['T', 'L'];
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

/**
 * Cập nhật đồng bộ đối tượng `rawProfiles.T` và `rawProfiles.L` trong bộ nhớ
 * để toàn bộ các Engine (`tuvi_engine`, `trach_cat_engine`,
 * `trach_nhat_engine`, `expense_engine`) tự động nhận đúng hồ sơ của thành viên đang chọn.
 */
function syncRawProfilesObject(): void {
  const memberT =
    currentMembers.find((m) => m.id === 'T' || m.slotKey === 'T') ||
    currentMembers[0] ||
    DEFAULT_PROFILES.T;
  const memberL =
    currentMembers.find((m) => (m.id === 'L' || m.slotKey === 'L') && m.id !== memberT.id) ||
    currentMembers[1] ||
    DEFAULT_PROFILES.L;

  // Kiểm tra xem người dùng có đang chọn các thành viên thứ 3, 4, 5 hay không
  const activeMembers = selectedMemberIds
    .map((id) => currentMembers.find((m) => m.id === id))
    .filter((m): m is FamilyMember => Boolean(m));

  type ProfileFields = Pick<
    PersonProfile,
    'name' | 'gender' | 'solarBirthDate' | 'birthTimeIndex' | 'avatar'
  >;
  let slotTSource: ProfileFields = memberT;
  let slotLSource: ProfileFields = memberL;

  if (activeMembers.length === 1) {
    const only = activeMembers[0];
    if (only.id === memberL.id) {
      slotLSource = only;
    } else {
      slotTSource = only;
    }
  } else if (activeMembers.length >= 2) {
    const hasDefaultPair =
      activeMembers.some((m) => m.id === memberT.id) &&
      activeMembers.some((m) => m.id === memberL.id);
    if (!hasDefaultPair) {
      slotTSource = activeMembers[0];
      slotLSource = activeMembers[1];
    }
  }

  Object.assign(rawProfiles.T, {
    id: 'T',
    name: slotTSource.name,
    gender: slotTSource.gender,
    solarBirthDate: slotTSource.solarBirthDate,
    birthTimeIndex: slotTSource.birthTimeIndex,
    avatar: slotTSource.avatar,
  });

  Object.assign(rawProfiles.L, {
    id: 'L',
    name: slotLSource.name,
    gender: slotLSource.gender,
    solarBirthDate: slotLSource.solarBirthDate,
    birthTimeIndex: slotLSource.birthTimeIndex,
    avatar: slotLSource.avatar,
  });
}

/** Đặt danh sách thành viên của gia đình đang đăng nhập (tối đa 5 thành viên) */
export function setActiveFamilyMembers(
  members: FamilyMember[],
  preferredMemberIds?: string[]
): void {
  const valid = (members || []).slice(0, MAX_FAMILY_MEMBERS);
  currentMembers = valid.length > 0 ? valid : getDefaultFamilyMembers();

  if (preferredMemberIds && preferredMemberIds.length > 0) {
    const filtered = preferredMemberIds.filter((id) =>
      currentMembers.some((m) => m.id === id)
    );
    selectedMemberIds =
      filtered.length > 0 ? filtered : currentMembers.slice(0, 2).map((m) => m.id);
  } else {
    // Mặc định chọn 2 thành viên chính (T & L) khi mở app
    selectedMemberIds = currentMembers.slice(0, 2).map((m) => m.id);
  }

  syncRawProfilesObject();
  notifyListeners();
}

/** Lấy danh sách toàn bộ thành viên trong gia đình hiện tại (tối đa 5 người) */
export function getFamilyMembers(): FamilyMember[] {
  return currentMembers;
}

/** Lấy danh sách mã thành viên đang được bật hiển thị trên Sidebar */
export function getSelectedMemberIds(): string[] {
  return selectedMemberIds;
}

/** Lấy danh sách đối tượng FamilyMember đang được bật hiển thị */
export function getSelectedFamilyMembers(): FamilyMember[] {
  const list = selectedMemberIds
    .map((id) => currentMembers.find((m) => m.id === id))
    .filter((m): m is FamilyMember => Boolean(m));
  return list.length > 0 ? list : currentMembers.slice(0, 1);
}

/**
 * Bật/tắt một thành viên trong bộ lọc "Hiển thị cho" (không cho tắt người cuối cùng).
 * Trả về mảng `PersonId[]` ('T' | 'L') tương thích ngược với 6 tab hiện tại.
 */
export function toggleFamilyMemberSelection(memberId: string): {
  memberIds: string[];
  peopleSelection: PersonId[];
} {
  if (selectedMemberIds.includes(memberId)) {
    if (selectedMemberIds.length > 1) {
      selectedMemberIds = selectedMemberIds.filter((id) => id !== memberId);
    }
  } else {
    selectedMemberIds = currentMembers
      .map((m) => m.id)
      .filter((id) => id === memberId || selectedMemberIds.includes(id));
  }

  syncRawProfilesObject();
  notifyListeners();
  return {
    memberIds: selectedMemberIds,
    peopleSelection: deriveLegacyPeopleSelection(),
  };
}

/**
 * Chuyển đổi lựa chọn thành viên hiện tại sang mảng `PersonId[]` ('T' | 'L')
 * cho các Tab 1–5.
 */
export function deriveLegacyPeopleSelection(): PersonId[] {
  const memberT = currentMembers.find((m) => m.id === 'T' || m.slotKey === 'T') || currentMembers[0];
  const memberL =
    currentMembers.find((m) => (m.id === 'L' || m.slotKey === 'L') && m.id !== memberT?.id) ||
    currentMembers[1];

  if (selectedMemberIds.length >= 2) {
    return ['T', 'L'];
  }
  const onlyId = selectedMemberIds[0];
  if (memberL && onlyId === memberL.id) {
    return ['L'];
  }
  return ['T'];
}

/** Lấy bộ hồ sơ 2 slot { T, L } đang hoạt động */
export function getActiveProfiles(): ProfilesData {
  return {
    T: rawProfiles.T as PersonProfile,
    L: rawProfiles.L as PersonProfile,
  };
}

/** Tìm hồ sơ của một thành viên cụ thể theo ID ('T', 'L', 'M3', 'M4', 'M5') */
export function getMemberById(memberId: string): FamilyMember {
  const found = currentMembers.find((m) => m.id === memberId);
  if (found) return found;
  if (memberId === 'L') {
    return (
      currentMembers[1] || {
        ...DEFAULT_PROFILES.L,
        familyId: DEFAULT_FAMILY_ID,
        slotKey: 'L',
        role: 'partner',
      }
    );
  }
  return (
    currentMembers[0] || {
      ...DEFAULT_PROFILES.T,
      familyId: DEFAULT_FAMILY_ID,
      slotKey: 'T',
      role: 'owner',
    }
  );
}

/** Kiểm tra xem cặp hồ sơ hiện tại có phải là T & L mặc định hay không */
export function isDefaultTLProfile(personId: PersonId): boolean {
  const p = personId === 'T' ? rawProfiles.T : rawProfiles.L;
  const def = personId === 'T' ? DEFAULT_PROFILES.T : DEFAULT_PROFILES.L;
  return (
    p.solarBirthDate === def.solarBirthDate &&
    p.birthTimeIndex === def.birthTimeIndex &&
    p.gender === def.gender
  );
}

/** Đăng ký lắng nghe khi danh sách thành viên gia đình hoặc lựa chọn thay đổi */
export function subscribeProfileStore(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getProfileStoreVersion(): number {
  return storeVersion;
}

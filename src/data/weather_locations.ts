// ============================================================================
// weather_locations.ts — 34 tỉnh/thành Việt Nam (tìm được cả 63 tên cũ), tìm kiếm không dấu,
// khoảng cách Haversine và lưu vị trí dự báo thời tiết.
// ============================================================================

export type WeatherRegion = 'Miền Bắc' | 'Miền Trung' | 'Miền Nam';

export interface VietnamPlace {
  id: string;
  name: string;
  region: WeatherRegion;
  lat: number;
  lon: number;
  aliases?: string[];
  /** Thành phố / điểm ứng với tọa độ, khi khác tên tỉnh (vd. Khánh Hòa → Nha Trang) */
  city?: string;
  /** id tỉnh/thành mới mà tỉnh cũ này đã nhập vào */
  mergedInto?: string;
}

/** `auto`: theo GPS của máy · `manual`: tỉnh/thành tự chọn */
export type WeatherLocationMode = 'auto' | 'manual';

export interface SavedWeatherLocation {
  mode: WeatherLocationMode;
  source: 'gps' | 'manual';
  lat: number;
  lon: number;
  label: string;
  provinceId?: string;
  resolvedAt: number;
}

const LOCATION_STORAGE_KEY = 'lnc4tl:weather_location_v2';

/**
 * 63 địa danh cấp tỉnh cũ kèm tọa độ. Từ 1/7/2025 còn 34 tỉnh/thành (Nghị quyết 202/2025/QH15):
 * mục có `mergedInto` là tỉnh cũ đã nhập vào tỉnh mới đó, vẫn giữ để tìm theo tên cũ và
 * dự báo đúng tọa độ cũ (tỉnh mới rộng, một tọa độ trung tâm không đại diện hết).
 */
export const VIETNAM_PLACES: VietnamPlace[] = [
  // Thành phố trực thuộc Trung ương
  { id: 'ha-noi', name: 'Hà Nội', region: 'Miền Bắc', lat: 21.0285, lon: 105.8542, aliases: ['hn', 'thu do', 'ha noi'] },
  { id: 'tp-hcm', name: 'TP. Hồ Chí Minh', region: 'Miền Nam', lat: 10.7769, lon: 106.7009, aliases: ['hcm', 'sai gon', 'saigon', 'tphcm', 'tp hcm'] },
  { id: 'da-nang', name: 'Đà Nẵng', region: 'Miền Trung', lat: 16.0544, lon: 108.2022, aliases: ['dn', 'da nang'] },
  { id: 'hai-phong', name: 'Hải Phòng', region: 'Miền Bắc', lat: 20.8449, lon: 106.6881, aliases: ['hp', 'hai phong'] },
  { id: 'can-tho', name: 'Cần Thơ', region: 'Miền Nam', lat: 10.0452, lon: 105.7469, aliases: ['ct', 'can tho'] },

  // Miền Bắc
  { id: 'quang-ninh', name: 'Quảng Ninh', region: 'Miền Bắc', lat: 20.9599, lon: 107.0425, aliases: ['ha long', 'quang ninh', 'qn'], city: 'Hạ Long' },
  { id: 'lao-cai', name: 'Lào Cai', region: 'Miền Bắc', lat: 22.3364, lon: 103.8438, aliases: ['sapa', 'sa pa', 'lao cai'], city: 'Sa Pa' },
  { id: 'bac-ninh', name: 'Bắc Ninh', region: 'Miền Bắc', lat: 21.1861, lon: 106.0763, aliases: ['bn', 'bac ninh'] },
  { id: 'bac-giang', name: 'Bắc Giang', region: 'Miền Bắc', lat: 21.2731, lon: 106.1946, mergedInto: 'bac-ninh' },
  { id: 'hai-duong', name: 'Hải Dương', region: 'Miền Bắc', lat: 20.9373, lon: 106.3146, mergedInto: 'hai-phong' },
  { id: 'hung-yen', name: 'Hưng Yên', region: 'Miền Bắc', lat: 20.6464, lon: 106.0511 },
  { id: 'vinh-phuc', name: 'Vĩnh Phúc', region: 'Miền Bắc', lat: 21.3089, lon: 105.6049, aliases: ['vinh yen', 'tam dao'], mergedInto: 'phu-tho' },
  { id: 'ha-nam', name: 'Hà Nam', region: 'Miền Bắc', lat: 20.5411, lon: 105.9229, aliases: ['phu ly'], mergedInto: 'ninh-binh' },
  { id: 'nam-dinh', name: 'Nam Định', region: 'Miền Bắc', lat: 20.4388, lon: 106.1621, mergedInto: 'ninh-binh' },
  { id: 'thai-binh', name: 'Thái Bình', region: 'Miền Bắc', lat: 20.4463, lon: 106.3366, mergedInto: 'hung-yen' },
  { id: 'ninh-binh', name: 'Ninh Bình', region: 'Miền Bắc', lat: 20.2506, lon: 105.9745 },
  { id: 'phu-tho', name: 'Phú Thọ', region: 'Miền Bắc', lat: 21.3227, lon: 105.4019, aliases: ['viet tri'] },
  { id: 'thai-nguyen', name: 'Thái Nguyên', region: 'Miền Bắc', lat: 21.5672, lon: 105.8252 },
  { id: 'lang-son', name: 'Lạng Sơn', region: 'Miền Bắc', lat: 21.8537, lon: 106.7615 },
  { id: 'cao-bang', name: 'Cao Bằng', region: 'Miền Bắc', lat: 22.6657, lon: 106.2579 },
  { id: 'bac-kan', name: 'Bắc Kạn', region: 'Miền Bắc', lat: 22.1470, lon: 105.8348, mergedInto: 'thai-nguyen' },
  { id: 'tuyen-quang', name: 'Tuyên Quang', region: 'Miền Bắc', lat: 21.8233, lon: 105.2140 },
  { id: 'ha-giang', name: 'Hà Giang', region: 'Miền Bắc', lat: 22.8233, lon: 104.9836, mergedInto: 'tuyen-quang' },
  { id: 'yen-bai', name: 'Yên Bái', region: 'Miền Bắc', lat: 21.7168, lon: 104.8986, mergedInto: 'lao-cai' },
  { id: 'hoa-binh', name: 'Hòa Bình', region: 'Miền Bắc', lat: 20.8133, lon: 105.3383, mergedInto: 'phu-tho' },
  { id: 'son-la', name: 'Sơn La', region: 'Miền Bắc', lat: 21.3256, lon: 103.9188, aliases: ['moc chau'] },
  { id: 'dien-bien', name: 'Điện Biên', region: 'Miền Bắc', lat: 21.3860, lon: 103.0230, aliases: ['dien bien phu'] },
  { id: 'lai-chau', name: 'Lai Châu', region: 'Miền Bắc', lat: 22.3864, lon: 103.4703 },

  // Miền Trung & Tây Nguyên
  { id: 'hue', name: 'Huế', region: 'Miền Trung', lat: 16.4637, lon: 107.5909, aliases: ['thua thien hue'] },
  { id: 'khanh-hoa', name: 'Khánh Hòa', region: 'Miền Trung', lat: 12.2388, lon: 109.1967, aliases: ['nha trang', 'khanh hoa'], city: 'Nha Trang' },
  { id: 'lam-dong', name: 'Lâm Đồng', region: 'Miền Trung', lat: 11.9404, lon: 108.4583, aliases: ['da lat', 'lam dong'], city: 'Đà Lạt' },
  { id: 'thanh-hoa', name: 'Thanh Hóa', region: 'Miền Trung', lat: 19.8067, lon: 105.7852 },
  { id: 'nghe-an', name: 'Nghệ An', region: 'Miền Trung', lat: 18.6796, lon: 105.6813, aliases: ['vinh', 'nghe an'], city: 'Vinh' },
  { id: 'ha-tinh', name: 'Hà Tĩnh', region: 'Miền Trung', lat: 18.3559, lon: 105.8877 },
  { id: 'quang-binh', name: 'Quảng Bình', region: 'Miền Trung', lat: 17.4689, lon: 106.6223, aliases: ['dong hoi'], mergedInto: 'quang-tri' },
  { id: 'quang-tri', name: 'Quảng Trị', region: 'Miền Trung', lat: 16.8163, lon: 107.1003, aliases: ['dong ha'] },
  { id: 'quang-nam', name: 'Quảng Nam', region: 'Miền Trung', lat: 15.5736, lon: 108.4740, aliases: ['hoi an', 'tam ky'], mergedInto: 'da-nang' },
  { id: 'quang-ngai', name: 'Quảng Ngãi', region: 'Miền Trung', lat: 15.1214, lon: 108.8044 },
  { id: 'binh-dinh', name: 'Bình Định', region: 'Miền Trung', lat: 13.7820, lon: 109.2197, aliases: ['quy nhon', 'binh dinh'], city: 'Quy Nhơn', mergedInto: 'gia-lai' },
  { id: 'phu-yen', name: 'Phú Yên', region: 'Miền Trung', lat: 13.0955, lon: 109.3209, aliases: ['tuy hoa', 'phu yen'], city: 'Tuy Hòa', mergedInto: 'dak-lak' },
  { id: 'ninh-thuan', name: 'Ninh Thuận', region: 'Miền Trung', lat: 11.5643, lon: 108.9886, aliases: ['phan rang'], mergedInto: 'khanh-hoa' },
  { id: 'binh-thuan', name: 'Bình Thuận', region: 'Miền Trung', lat: 10.9289, lon: 108.1021, aliases: ['phan thiet', 'mui ne'], mergedInto: 'lam-dong' },
  { id: 'kon-tum', name: 'Kon Tum', region: 'Miền Trung', lat: 14.3498, lon: 108.0005, mergedInto: 'quang-ngai' },
  { id: 'gia-lai', name: 'Gia Lai', region: 'Miền Trung', lat: 13.9833, lon: 108.0000, aliases: ['pleiku', 'gia lai'], city: 'Pleiku' },
  { id: 'dak-lak', name: 'Đắk Lắk', region: 'Miền Trung', lat: 12.6667, lon: 108.0500, aliases: ['bmt', 'buon ma thuot', 'dak lak'], city: 'Buôn Ma Thuột' },
  { id: 'dak-nong', name: 'Đắk Nông', region: 'Miền Trung', lat: 12.0042, lon: 107.6907, aliases: ['gia nghia'], mergedInto: 'lam-dong' },

  // Miền Nam
  { id: 'ba-ria-vung-tau', name: 'Bà Rịa - Vũng Tàu', region: 'Miền Nam', lat: 10.3460, lon: 107.0843, aliases: ['vung tau', 'ba ria', 'brvt'], mergedInto: 'tp-hcm' },
  { id: 'binh-duong', name: 'Bình Dương', region: 'Miền Nam', lat: 10.9804, lon: 106.6519, aliases: ['thu dau mot'], mergedInto: 'tp-hcm' },
  { id: 'dong-nai', name: 'Đồng Nai', region: 'Miền Nam', lat: 10.9453, lon: 106.8243, aliases: ['bien hoa', 'dong nai'], city: 'Biên Hòa' },
  { id: 'tay-ninh', name: 'Tây Ninh', region: 'Miền Nam', lat: 11.3100, lon: 106.0983 },
  { id: 'binh-phuoc', name: 'Bình Phước', region: 'Miền Nam', lat: 11.5350, lon: 106.8832, aliases: ['dong xoai'], mergedInto: 'dong-nai' },
  { id: 'long-an', name: 'Long An', region: 'Miền Nam', lat: 10.5333, lon: 106.4167, aliases: ['tan an'], mergedInto: 'tay-ninh' },
  { id: 'tien-giang', name: 'Tiền Giang', region: 'Miền Nam', lat: 10.3600, lon: 106.3600, aliases: ['my tho', 'tien giang'], city: 'Mỹ Tho', mergedInto: 'dong-thap' },
  { id: 'ben-tre', name: 'Bến Tre', region: 'Miền Nam', lat: 10.2434, lon: 106.3756, mergedInto: 'vinh-long' },
  { id: 'tra-vinh', name: 'Trà Vinh', region: 'Miền Nam', lat: 9.9347, lon: 106.3453, mergedInto: 'vinh-long' },
  { id: 'vinh-long', name: 'Vĩnh Long', region: 'Miền Nam', lat: 10.2537, lon: 105.9722 },
  { id: 'dong-thap', name: 'Đồng Tháp', region: 'Miền Nam', lat: 10.4603, lon: 105.6329, aliases: ['cao lanh', 'sa dec'] },
  { id: 'an-giang', name: 'An Giang', region: 'Miền Nam', lat: 10.3864, lon: 105.4352, aliases: ['long xuyen', 'chau doc'] },
  { id: 'kien-giang', name: 'Kiên Giang', region: 'Miền Nam', lat: 10.2899, lon: 103.9840, aliases: ['phu quoc', 'rach gia', 'kien giang'], city: 'Phú Quốc', mergedInto: 'an-giang' },
  { id: 'hau-giang', name: 'Hậu Giang', region: 'Miền Nam', lat: 9.7845, lon: 105.4701, aliases: ['vi thanh'], mergedInto: 'can-tho' },
  { id: 'soc-trang', name: 'Sóc Trăng', region: 'Miền Nam', lat: 9.6037, lon: 105.9800, mergedInto: 'can-tho' },
  { id: 'bac-lieu', name: 'Bạc Liêu', region: 'Miền Nam', lat: 9.2941, lon: 105.7278, mergedInto: 'ca-mau' },
  { id: 'ca-mau', name: 'Cà Mau', region: 'Miền Nam', lat: 9.1768, lon: 105.1524 },
];

/** 34 tỉnh/thành hiện hành (không gồm tên cũ đã nhập) */
export const VIETNAM_PROVINCES: VietnamPlace[] = VIETNAM_PLACES.filter((p) => !p.mergedInto);

/** Nhãn hiển thị: "Đồng Nai", hoặc tên cũ kèm tỉnh mới: "Bình Dương (TP. Hồ Chí Minh)" */
export function placeLabel(place: VietnamPlace): string {
  const parent = place.mergedInto && VIETNAM_PLACES.find((p) => p.id === place.mergedInto);
  return parent ? `${place.name} (${parent.name})` : place.name;
}

/** Chuẩn hóa chuỗi tiếng Việt về không dấu chữ thường để tìm kiếm nhanh */
export function normalizeSearchText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

/**
 * Tìm theo từ khóa có dấu hoặc không dấu, trên cả tên cũ, thành phố và tên viết tắt.
 * Từ khóa trống → 34 tỉnh/thành hiện hành. Tên bắt đầu bằng từ khóa xếp trước.
 */
export function searchVietnamPlaces(keyword: string): VietnamPlace[] {
  const q = normalizeSearchText(keyword);
  if (!q) return VIETNAM_PROVINCES;
  const matches = VIETNAM_PLACES.filter((p) =>
    [placeLabel(p), p.city ?? '', ...(p.aliases ?? [])].some((text) => normalizeSearchText(text).includes(q))
  );
  const rank = (p: VietnamPlace) => (normalizeSearchText(p.name).startsWith(q) ? 0 : 1);
  return matches.sort((a, b) => rank(a) - rank(b));
}

/**
 * Công thức Haversine tính khoảng cách mặt cầu Trái Đất (km) giữa 2 cặp tọa độ,
 * dùng để tìm tỉnh/thành gần nhất khi không tra cứu được tên địa danh trực tuyến.
 */
export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371; // Bán kính trung bình Trái Đất (km)
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** Địa danh gần tọa độ nhất — nhãn dự phòng khi không tra được tên trực tuyến */
export function findNearestVietnamPlace(lat: number, lon: number): VietnamPlace {
  return VIETNAM_PLACES.reduce((best, p) =>
    haversineKm(lat, lon, p.lat, p.lon) < haversineKm(lat, lon, best.lat, best.lon) ? p : best
  );
}

/** Làm tròn 2 chữ số thập phân (~1 km): đủ cho thời tiết mà không lộ vị trí chính xác */
export const roundCoord = (value: number): number => Math.round(value * 100) / 100;

/**
 * Đọc vị trí đã lưu; `null` = chưa có (thẻ hiện lời mời bật vị trí / chọn tỉnh).
 * Dữ liệu từ bản ≤ 0.3.0: vị trí đoán theo IP, theo Windows hoặc Hà Nội mặc định bị bỏ;
 * tỉnh tự chọn được giữ nguyên tọa độ và đổi sang nhãn mới.
 */
export function getSavedWeatherLocation(): SavedWeatherLocation | null {
  try {
    const raw = localStorage.getItem(LOCATION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const { lat, lon, label, mode, source, provinceId, resolvedAt } = parsed;
    const isManual = mode === 'manual';
    const valid =
      Number.isFinite(lat) &&
      Number.isFinite(lon) &&
      typeof label === 'string' &&
      label.trim() !== '' &&
      (isManual || (mode === 'auto' && source === 'gps'));
    if (!valid) {
      localStorage.removeItem(LOCATION_STORAGE_KEY);
      return null;
    }
    const place = isManual ? VIETNAM_PLACES.find((p) => p.id === provinceId) : undefined;
    return {
      mode: isManual ? 'manual' : 'auto',
      source: isManual ? 'manual' : 'gps',
      lat: lat as number,
      lon: lon as number,
      label: place ? placeLabel(place) : (label as string),
      provinceId: place?.id,
      resolvedAt: typeof resolvedAt === 'number' ? resolvedAt : 0,
    };
  } catch {
    return null;
  }
}

export function saveWeatherLocation(loc: SavedWeatherLocation): void {
  try {
    localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(loc));
  } catch {
    /* bỏ qua lỗi ghi localStorage */
  }
}

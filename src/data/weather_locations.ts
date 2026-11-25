// ============================================================================
// weather_locations.ts — Danh sách 63 tỉnh/thành phố Việt Nam, tìm kiếm không dấu,
// tính khoảng cách Haversine và lưu cấu hình vị trí thời tiết.
// ============================================================================

export type WeatherRegion = 'Miền Bắc' | 'Miền Trung' | 'Miền Nam';

export interface VietnamProvince {
  id: string;
  name: string;
  region: WeatherRegion;
  lat: number;
  lon: number;
  aliases?: string[];
}

export type WeatherLocationMode = 'auto' | 'default_location' | 'manual';

export type WeatherLocationSource =
  | 'gps'
  | 'windows'
  | 'default_location'
  | 'ip'
  | 'manual'
  | 'fallback';

export interface SavedWeatherLocation {
  mode: WeatherLocationMode;
  source: WeatherLocationSource;
  lat: number;
  lon: number;
  label: string;
  provinceId?: string;
  accuracyMeters?: number | null;
  resolvedAt: number;
}

const LOCATION_STORAGE_KEY = 'lnc4tl:weather_location_v2';

/** Danh sách đầy đủ 63 tỉnh/thành phố Việt Nam (ưu tiên 5 thành phố trực thuộc TW ở đầu) */
export const VIETNAM_PROVINCES: VietnamProvince[] = [
  // Thành phố trực thuộc Trung ương
  { id: 'ha-noi', name: 'Hà Nội', region: 'Miền Bắc', lat: 21.0285, lon: 105.8542, aliases: ['hn', 'thu do', 'ha noi'] },
  { id: 'tp-hcm', name: 'TP. Hồ Chí Minh', region: 'Miền Nam', lat: 10.7769, lon: 106.7009, aliases: ['hcm', 'sai gon', 'saigon', 'tphcm', 'tp hcm'] },
  { id: 'da-nang', name: 'Đà Nẵng', region: 'Miền Trung', lat: 16.0544, lon: 108.2022, aliases: ['dn', 'da nang'] },
  { id: 'hai-phong', name: 'Hải Phòng', region: 'Miền Bắc', lat: 20.8449, lon: 106.6881, aliases: ['hp', 'hai phong'] },
  { id: 'can-tho', name: 'Cần Thơ', region: 'Miền Nam', lat: 10.0452, lon: 105.7469, aliases: ['ct', 'can tho'] },

  // Miền Bắc
  { id: 'quang-ninh', name: 'Quảng Ninh (Hạ Long)', region: 'Miền Bắc', lat: 20.9599, lon: 107.0425, aliases: ['ha long', 'quang ninh', 'qn'] },
  { id: 'lao-cai', name: 'Lào Cai (Sa Pa)', region: 'Miền Bắc', lat: 22.3364, lon: 103.8438, aliases: ['sapa', 'sa pa', 'lao cai'] },
  { id: 'bac-ninh', name: 'Bắc Ninh', region: 'Miền Bắc', lat: 21.1861, lon: 106.0763, aliases: ['bn', 'bac ninh'] },
  { id: 'bac-giang', name: 'Bắc Giang', region: 'Miền Bắc', lat: 21.2731, lon: 106.1946 },
  { id: 'hai-duong', name: 'Hải Dương', region: 'Miền Bắc', lat: 20.9373, lon: 106.3146 },
  { id: 'hung-yen', name: 'Hưng Yên', region: 'Miền Bắc', lat: 20.6464, lon: 106.0511 },
  { id: 'vinh-phuc', name: 'Vĩnh Phúc', region: 'Miền Bắc', lat: 21.3089, lon: 105.6049, aliases: ['vinh yen', 'tam dao'] },
  { id: 'ha-nam', name: 'Hà Nam', region: 'Miền Bắc', lat: 20.5411, lon: 105.9229, aliases: ['phu ly'] },
  { id: 'nam-dinh', name: 'Nam Định', region: 'Miền Bắc', lat: 20.4388, lon: 106.1621 },
  { id: 'thai-binh', name: 'Thái Bình', region: 'Miền Bắc', lat: 20.4463, lon: 106.3366 },
  { id: 'ninh-binh', name: 'Ninh Bình', region: 'Miền Bắc', lat: 20.2506, lon: 105.9745 },
  { id: 'phu-tho', name: 'Phú Thọ', region: 'Miền Bắc', lat: 21.3227, lon: 105.4019, aliases: ['viet tri'] },
  { id: 'thai-nguyen', name: 'Thái Nguyên', region: 'Miền Bắc', lat: 21.5672, lon: 105.8252 },
  { id: 'lang-son', name: 'Lạng Sơn', region: 'Miền Bắc', lat: 21.8537, lon: 106.7615 },
  { id: 'cao-bang', name: 'Cao Bằng', region: 'Miền Bắc', lat: 22.6657, lon: 106.2579 },
  { id: 'bac-kan', name: 'Bắc Kạn', region: 'Miền Bắc', lat: 22.1470, lon: 105.8348 },
  { id: 'tuyen-quang', name: 'Tuyên Quang', region: 'Miền Bắc', lat: 21.8233, lon: 105.2140 },
  { id: 'ha-giang', name: 'Hà Giang', region: 'Miền Bắc', lat: 22.8233, lon: 104.9836 },
  { id: 'yen-bai', name: 'Yên Bái', region: 'Miền Bắc', lat: 21.7168, lon: 104.8986 },
  { id: 'hoa-binh', name: 'Hòa Bình', region: 'Miền Bắc', lat: 20.8133, lon: 105.3383 },
  { id: 'son-la', name: 'Sơn La', region: 'Miền Bắc', lat: 21.3256, lon: 103.9188, aliases: ['moc chau'] },
  { id: 'dien-bien', name: 'Điện Biên', region: 'Miền Bắc', lat: 21.3860, lon: 103.0230, aliases: ['dien bien phu'] },
  { id: 'lai-chau', name: 'Lai Châu', region: 'Miền Bắc', lat: 22.3864, lon: 103.4703 },

  // Miền Trung & Tây Nguyên
  { id: 'hue', name: 'Thừa Thiên Huế', region: 'Miền Trung', lat: 16.4637, lon: 107.5909, aliases: ['hue'] },
  { id: 'khanh-hoa', name: 'Khánh Hòa (Nha Trang)', region: 'Miền Trung', lat: 12.2388, lon: 109.1967, aliases: ['nha trang', 'khanh hoa'] },
  { id: 'lam-dong', name: 'Lâm Đồng (Đà Lạt)', region: 'Miền Trung', lat: 11.9404, lon: 108.4583, aliases: ['da lat', 'lam dong'] },
  { id: 'thanh-hoa', name: 'Thanh Hóa', region: 'Miền Trung', lat: 19.8067, lon: 105.7852 },
  { id: 'nghe-an', name: 'Nghệ An (TP. Vinh)', region: 'Miền Trung', lat: 18.6796, lon: 105.6813, aliases: ['vinh', 'nghe an'] },
  { id: 'ha-tinh', name: 'Hà Tĩnh', region: 'Miền Trung', lat: 18.3559, lon: 105.8877 },
  { id: 'quang-binh', name: 'Quảng Bình', region: 'Miền Trung', lat: 17.4689, lon: 106.6223, aliases: ['dong hoi'] },
  { id: 'quang-tri', name: 'Quảng Trị', region: 'Miền Trung', lat: 16.8163, lon: 107.1003, aliases: ['dong ha'] },
  { id: 'quang-nam', name: 'Quảng Nam', region: 'Miền Trung', lat: 15.5736, lon: 108.4740, aliases: ['hoi an', 'tam ky'] },
  { id: 'quang-ngai', name: 'Quảng Ngãi', region: 'Miền Trung', lat: 15.1214, lon: 108.8044 },
  { id: 'binh-dinh', name: 'Bình Định (Quy Nhơn)', region: 'Miền Trung', lat: 13.7820, lon: 109.2197, aliases: ['quy nhon', 'binh dinh'] },
  { id: 'phu-yen', name: 'Phú Yên (Tuy Hòa)', region: 'Miền Trung', lat: 13.0955, lon: 109.3209, aliases: ['tuy hoa', 'phu yen'] },
  { id: 'ninh-thuan', name: 'Ninh Thuận', region: 'Miền Trung', lat: 11.5643, lon: 108.9886, aliases: ['phan rang'] },
  { id: 'binh-thuan', name: 'Bình Thuận', region: 'Miền Trung', lat: 10.9289, lon: 108.1021, aliases: ['phan thiet', 'mui ne'] },
  { id: 'kon-tum', name: 'Kon Tum', region: 'Miền Trung', lat: 14.3498, lon: 108.0005 },
  { id: 'gia-lai', name: 'Gia Lai (Pleiku)', region: 'Miền Trung', lat: 13.9833, lon: 108.0000, aliases: ['pleiku', 'gia lai'] },
  { id: 'dak-lak', name: 'Đắk Lắk (Buôn Ma Thuột)', region: 'Miền Trung', lat: 12.6667, lon: 108.0500, aliases: ['bmt', 'buon ma thuot', 'dak lak'] },
  { id: 'dak-nong', name: 'Đắk Nông', region: 'Miền Trung', lat: 12.0042, lon: 107.6907, aliases: ['gia nghia'] },

  // Miền Nam
  { id: 'ba-ria-vung-tau', name: 'Bà Rịa - Vũng Tàu', region: 'Miền Nam', lat: 10.3460, lon: 107.0843, aliases: ['vung tau', 'ba ria', 'brvt'] },
  { id: 'binh-duong', name: 'Bình Dương', region: 'Miền Nam', lat: 10.9804, lon: 106.6519, aliases: ['thu dau mot'] },
  { id: 'dong-nai', name: 'Đồng Nai (Biên Hòa)', region: 'Miền Nam', lat: 10.9453, lon: 106.8243, aliases: ['bien hoa', 'dong nai'] },
  { id: 'tay-ninh', name: 'Tây Ninh', region: 'Miền Nam', lat: 11.3100, lon: 106.0983 },
  { id: 'binh-phuoc', name: 'Bình Phước', region: 'Miền Nam', lat: 11.5350, lon: 106.8832, aliases: ['dong xoai'] },
  { id: 'long-an', name: 'Long An', region: 'Miền Nam', lat: 10.5333, lon: 106.4167, aliases: ['tan an'] },
  { id: 'tien-giang', name: 'Tiền Giang (Mỹ Tho)', region: 'Miền Nam', lat: 10.3600, lon: 106.3600, aliases: ['my tho', 'tien giang'] },
  { id: 'ben-tre', name: 'Bến Tre', region: 'Miền Nam', lat: 10.2434, lon: 106.3756 },
  { id: 'tra-vinh', name: 'Trà Vinh', region: 'Miền Nam', lat: 9.9347, lon: 106.3453 },
  { id: 'vinh-long', name: 'Vĩnh Long', region: 'Miền Nam', lat: 10.2537, lon: 105.9722 },
  { id: 'dong-thap', name: 'Đồng Tháp', region: 'Miền Nam', lat: 10.4603, lon: 105.6329, aliases: ['cao lanh', 'sa dec'] },
  { id: 'an-giang', name: 'An Giang', region: 'Miền Nam', lat: 10.3864, lon: 105.4352, aliases: ['long xuyen', 'chau doc'] },
  { id: 'kien-giang', name: 'Kiên Giang (Phú Quốc)', region: 'Miền Nam', lat: 10.2899, lon: 103.9840, aliases: ['phu quoc', 'rach gia', 'kien giang'] },
  { id: 'hau-giang', name: 'Hậu Giang', region: 'Miền Nam', lat: 9.7845, lon: 105.4701, aliases: ['vi thanh'] },
  { id: 'soc-trang', name: 'Sóc Trăng', region: 'Miền Nam', lat: 9.6037, lon: 105.9800 },
  { id: 'bac-lieu', name: 'Bạc Liêu', region: 'Miền Nam', lat: 9.2941, lon: 105.7278 },
  { id: 'ca-mau', name: 'Cà Mau', region: 'Miền Nam', lat: 9.1768, lon: 105.1524 },
];

/** Chuẩn hóa chuỗi tiếng Việt về không dấu chữ thường để tìm kiếm nhanh */
export function normalizeSearchText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

/** Lọc nhanh danh sách 63 tỉnh/thành phố theo từ khóa có dấu hoặc không dấu */
export function searchVietnamProvinces(keyword: string): VietnamProvince[] {
  const q = normalizeSearchText(keyword);
  if (!q) return VIETNAM_PROVINCES;
  return VIETNAM_PROVINCES.filter((p) => {
    const haystack = normalizeSearchText([p.name, p.region, ...(p.aliases ?? [])].join(' '));
    return haystack.includes(q);
  });
}

/**
 * Công thức Haversine tính khoảng cách mặt cầu Trái Đất (km) giữa 2 cặp tọa độ,
 * dùng để tìm tỉnh/thành gần nhất khi không tra cứu được tên địa danh trực tuyến.
 */
function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371; // Bán kính trung bình Trái Đất (km)
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function findNearestVietnamProvince(lat: number, lon: number): VietnamProvince {
  let best = VIETNAM_PROVINCES[0];
  let bestDist = Infinity;
  for (const p of VIETNAM_PROVINCES) {
    const dist = haversineKm(lat, lon, p.lat, p.lon);
    if (dist < bestDist) {
      bestDist = dist;
      best = p;
    }
  }
  return best;
}

/** Vị trí dự phòng cuối cùng (Hà Nội) nhưng vẫn giữ mode='auto' để tự định vị lại khi có mạng/quyền */
export function getDefaultFallbackLocation(): SavedWeatherLocation {
  const hanoi = VIETNAM_PROVINCES[0];
  return {
    mode: 'auto',
    source: 'fallback',
    lat: hanoi.lat,
    lon: hanoi.lon,
    label: hanoi.name,
    provinceId: hanoi.id,
    resolvedAt: 0,
  };
}

/** Đọc cấu hình vị trí đã lưu; mặc định luôn ở chế độ tự động định vị chính xác ('auto') */
export function getSavedWeatherLocation(): SavedWeatherLocation {
  try {
    const raw = localStorage.getItem(LOCATION_STORAGE_KEY);
    if (!raw) return getDefaultFallbackLocation();
    const parsed = JSON.parse(raw) as Partial<SavedWeatherLocation>;
    if (
      typeof parsed.lat === 'number' &&
      Number.isFinite(parsed.lat) &&
      typeof parsed.lon === 'number' &&
      Number.isFinite(parsed.lon) &&
      typeof parsed.label === 'string' &&
      parsed.label.trim()
    ) {
      const mode: WeatherLocationMode =
        parsed.mode === 'manual' || parsed.mode === 'default_location' ? parsed.mode : 'auto';
      return {
        mode,
        source: parsed.source ?? 'fallback',
        lat: parsed.lat,
        lon: parsed.lon,
        label: parsed.label,
        provinceId: parsed.provinceId,
        accuracyMeters: parsed.accuracyMeters ?? null,
        resolvedAt: typeof parsed.resolvedAt === 'number' ? parsed.resolvedAt : 0,
      };
    }
  } catch {
    /* bỏ qua lỗi đọc localStorage */
  }
  return getDefaultFallbackLocation();
}

export function saveWeatherLocation(loc: SavedWeatherLocation): void {
  try {
    localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(loc));
  } catch {
    /* bỏ qua lỗi ghi localStorage */
  }
}

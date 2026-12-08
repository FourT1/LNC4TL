// ============================================================================
// types.ts — Toàn bộ TypeScript Interfaces/Types cho Lưu Nhật Các (Cá nhân 1–1)
// ============================================================================

// ---------------------------------------------------------------------------
// Personal Profile (1 Tài khoản = 1 Hồ sơ cá nhân)
// ---------------------------------------------------------------------------

/** Giá trị đánh dấu chưa rõ hoặc chưa nhập giờ sinh Âm lịch (0..12 là 13 khung giờ hợp lệ) */
export const UNKNOWN_BIRTH_TIME_INDEX = -1;

/** Cấp độ yêu cầu thông tin hồ sơ sinh cho từng tính năng */
export type ProfileRequirementLevel = 'birth_date' | 'full_chart';

/** Quyền hạn tài khoản trên hệ thống (chỉ nâng lên 'admin' từ Supabase Dashboard) */
export type AccountRole = 'admin' | 'user';

/** Hồ sơ cá nhân gắn 1–1 với tài khoản đang đăng nhập (`id` chính là Supabase `user.id` uuid) */
export interface PersonProfile {
  id: string;
  name: string;
  gender: '男' | '女';
  /** Ngày sinh dương lịch dạng 'dd/mm/yyyy' ('' khi chưa nhập) */
  solarBirthDate: string;
  /** Chỉ số giờ sinh: -1 = chưa rõ/chưa nhập, 0..12 = 13 khung giờ Âm lịch */
  birthTimeIndex: number;
  /** Giờ/phút gốc dạng 'HH:mm' (tùy chọn, dùng khi cần quy đổi múi giờ) */
  birthTimeExact?: string;
  /** Múi giờ IANA nơi sinh (tùy chọn, VD 'Asia/Ho_Chi_Minh', 'America/Los_Angeles') */
  birthTimeZone?: string;
  /** Độ chính xác giờ sinh (tùy chọn) */
  birthTimeAccuracy?: 'exact' | 'approximate' | 'unknown';
  /** Emoji avatar */
  avatar: string;
}

// ---------------------------------------------------------------------------
// Lunar Calendar
// ---------------------------------------------------------------------------

/** Thông tin Âm lịch đầy đủ cho một ngày */
export interface LunarDateInfo {
  // Dương lịch
  solarYear: number;
  solarMonth: number;
  solarDay: number;
  dayOfWeek: string;

  // Âm lịch
  lunarYear: number;
  lunarMonth: number;
  lunarDay: number;
  lunarMonthName: string;
  lunarDayName: string;
  isLeapMonth: boolean;

  // Can Chi
  yearCanChi: string;
  monthCanChi: string;
  dayCanChi: string;
  timeCanChi: string; // Cho giờ hiện tại hoặc giờ chỉ định

  // Con giáp
  zodiac: string;

  // Tiết khí
  jieQi: string | null;
  nextJieQi: { name: string; date: string } | null;

  // 12 Trực
  zhi: string;

  // 28 Sao
  xiu: string;
  xiuLuck: string; // Cát/Hung

  // Hoàng Đạo / Hắc Đạo
  isHuangDao: boolean;

  // Nghi / Kỵ (đã dịch sang tiếng Việt)
  yiList: string[];
  jiList: string[];
}

// ---------------------------------------------------------------------------
// Tử Vi (Purple Star Astrology)
// ---------------------------------------------------------------------------

/** Thông tin một sao trong cung */
export interface StarData {
  name: string;
  /** Miếu / Vượng / Đắc / Bình / Hãm / (empty) */
  brightness: string;
  /** Tứ Hóa: Lộc / Quyền / Khoa / Kỵ */
  mutagen: string;
  type: 'major' | 'minor' | 'adjective' | 'yearly' | 'monthly' | 'daily' | 'hourly';
}

/** Thông tin một cung trên lá số */
export interface PalaceData {
  /** Tên cung (tiếng Việt) */
  name: string;
  /** Vị trí trên lưới 0-11 */
  position: number;
  /** Thiên can - Địa chi của cung */
  ganZhi: string;
  /** Chính tinh */
  majorStars: StarData[];
  /** Phụ tinh */
  minorStars: StarData[];
  /** Tạp diệu */
  adjectiveStars: StarData[];
  /** Đại vận (10 năm) */
  decadalAge?: string;
  /** Cờ đánh dấu Cung Thân (hậu vận) */
  isBodyPalace?: boolean;
  /** Vòng Tràng Sinh */
  changsheng12?: string;
  /** Vòng Bác Sĩ (theo Lộc Tồn) */
  boshi12?: string;
  /** Vòng Thái Tuế */
  suiqian12?: string;
  /** Vòng Tướng Tiền */
  jiangqian12?: string;
}

/** Luận lá số theo khía cạnh */
export interface ChartInterpretation {
  personality: string[]; // Tính cách — cung Mệnh
  love: string[];        // Tình cảm — cung Phu Thê
  career: string[];      // Sự nghiệp — Quan Lộc
  finance: string[];     // Kinh tế — Tài Bạch + Điền Trạch
  lifestyle: string[];   // Lối sống — Ngũ hành cục + Phúc Đức
  other: string[];       // Các cung còn lại
}

/** Lá số tiên thiên đầy đủ */
export interface NatalChart {
  profileId: string;
  /** Thông tin ngày sinh */
  solarDate: string;
  lunarDate: string;
  /** Mệnh cục */
  soul: string;
  body: string;
  fiveElement: string; // Ngũ hành cục
  /** Vị trí & tên Cung Thân (0-11) */
  bodyPalaceIndex?: number;
  bodyPalaceName?: string;
  /** Luận lá số theo khía cạnh */
  interpretation?: ChartInterpretation;
  /** 12 cung */
  palaces: PalaceData[];
}

/** Lá số Lưu (Niên/Nguyệt/Nhật/Thời) */
export interface HoroscopeOverlay {
  /** Các sao lưu phủ lên từng cung (index 0-11) */
  palaceOverlays: {
    palaceIndex: number;
    stars: StarData[];
    /** Tứ Hóa lưu */
    mutagens: string[];
  }[];
  /** Cung Mệnh lưu */
  soulPalaceIndex: number;
}

/** Dữ liệu horoscope đầy đủ cho 1 ngày */
export interface DailyHoroscope {
  profileId: string;
  date: string;
  /** Đại vận (10 năm) */
  decadal?: HoroscopeOverlay;
  /** Tiểu vận (tách biệt với Lưu Niên yearly) */
  age?: HoroscopeOverlay;
  yearly: HoroscopeOverlay;
  monthly: HoroscopeOverlay;
  daily: HoroscopeOverlay;
  hourly: HoroscopeOverlay;
}

// ---------------------------------------------------------------------------
// Trạch Cát (Day Scoring)
// ---------------------------------------------------------------------------

/** Màu phân loại ngày */
export type DayCategory = 'excellent' | 'good' | 'neutral' | 'caution';

/** Điểm đánh giá 1 ngày cho cá nhân (hoặc thiên khí chung khi chưa nhập hồ sơ sinh) */
export interface DayScore {
  overall: number; // 0-100
  category: DayCategory;
  /** CSS class tương ứng */
  colorClass: string;
  summary: string;
  details: string[];
}

// ---------------------------------------------------------------------------
// Database: Events & Journals
// ---------------------------------------------------------------------------

/** Sự kiện kỷ niệm cá nhân */
export interface CalendarEvent {
  id?: number;
  /** Định danh đồng bộ幂等 (idempotent) với `public.events` trên Supabase */
  clientId?: string;
  accountId: string;
  title: string;
  description: string;
  solarDate: string; // 'YYYY-MM-DD'
  type: 'anniversary' | 'birthday' | 'event' | 'note';
  isRecurring: boolean; // Lặp hằng năm
  createdAt?: string;
  updatedAt?: string;
}

/** Nhật ký nghiệm lý cá nhân */
export interface JournalEntry {
  id?: number;
  /** Định danh đồng bộ幂等 (idempotent) với `public.journals` trên Supabase */
  clientId?: string;
  accountId: string;
  solarDate: string; // 'YYYY-MM-DD'
  content: string;
  /** Tâm trạng */
  mood: string;
  tags: string;
  createdAt?: string;
  updatedAt?: string;
}

// ---------------------------------------------------------------------------
// App State
// ---------------------------------------------------------------------------

export type TabId = 'calendar' | 'chart';
export type CalendarSubView = 'month' | 'daily';
export type ChartSubView = 'natal';

export interface AppState {
  activeTab: TabId;
  selectedDate: Date;
}

// ---------------------------------------------------------------------------
// Rules Dictionary Types
// ---------------------------------------------------------------------------

export interface StarDescription {
  name: string;
  shortDesc: string;
  nature: 'cát' | 'hung' | 'trung tính';
}

export interface TrachCatConfig {
  zhiScores: Record<string, number>;
  xiuScores: Record<string, number>;
  huangDaoBonus: number;
  hacDaoPenalty: number;
}

export interface WuxingRelation {
  from: string;
  to: string;
  relation: 'tương sinh' | 'tương khắc' | 'bình hòa';
  score: number;
}

// ---------------------------------------------------------------------------
// Supabase Email Authentication & Role-Based Authorization (1–1)
// ---------------------------------------------------------------------------

/** Tài khoản cá nhân gắn với Supabase Auth (`id` là `auth.users.id` uuid) */
export interface AuthAccount {
  id: string;
  email: string;
  /** Bí danh đồng bộ từ `email` để tương thích hiển thị */
  username: string;
  displayName: string;
  gender: '男' | '女';
  solarBirthDate: string;
  birthTimeIndex: number;
  avatar: string;
  role: AccountRole;
  createdAt?: string;
  updatedAt?: string;
}

/** Phiên đăng nhập cá nhân hiện tại trên thiết bị (kèm vai trò `admin` / `user`) */
export interface AuthSession {
  accountId: string;
  email: string;
  /** Bí danh đồng bộ từ `email` để tương thích hiển thị */
  username: string;
  displayName: string;
  avatar: string;
  role: AccountRole;
  rememberMe: boolean;
  loggedInAt: string;
  accessToken?: string;
  refreshToken?: string;
  /** Thời điểm hết hạn `accessToken` (epoch giây UTC) */
  expiresAt?: number;
}

/** Kết quả đăng ký tài khoản Email trên Supabase Auth (hỗ trợ cả bật và tắt Confirm Email) */
export type EmailRegisterResult =
  | { status: 'authenticated'; session: AuthSession }
  | { status: 'email_confirmation_required'; email: string };

/** Mã lỗi chuẩn đánh dấu tài khoản đăng nhập khi chưa xác thực OTP Email */
export const EMAIL_NOT_CONFIRMED_CODE = 'EMAIL_NOT_CONFIRMED' as const;

/** Phiên tạm trong bộ nhớ sau khi xác thực đúng OTP khôi phục mật khẩu (chưa lưu auth_session chính) */
export interface RecoveryOtpSession {
  email: string;
  userId: string;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  roleFromAppMeta?: AccountRole;
}

/** Thông tin tài khoản đã lưu khi tích chọn "Ghi nhớ đăng nhập" (KHÔNG lưu mật khẩu) */
export interface RememberedAccount {
  accountId?: string;
  email: string;
  /** Bí danh đồng bộ từ `email` */
  username?: string;
  displayName: string;
  avatar: string;
  role?: AccountRole;
  lastLoginAt: string;
}

/** Cấu hình kết nối Supabase Cloud đồng bộ tài khoản cá nhân */
export interface SupabaseAuthConfig {
  url: string;
  anonKey: string;
  enabled: boolean;
  lastSyncedAt?: string;
}

// ---------------------------------------------------------------------------
// Chuyên Gia Tử Vi AI, Supabase Vault & Edge Gateway Types
// ---------------------------------------------------------------------------

export type AiThinkingLevel = 'LOW' | 'MEDIUM' | 'HIGH';
export type GatewayErrorCategory = 'api_or_model' | 'system';

/** Các nguồn AI hỗ trợ (trực tiếp hoặc qua Gateway trung gian) */
export type GatewayProviderPreset =
  | 'claude'
  | 'lnc_google'
  | 'groq'
  | '9router'
  | 'openrouter'
  | 'custom';

/** Phân nhóm nguồn AI: gọi trực tiếp API hãng hoặc qua Gateway trung gian chuẩn OpenAI */
export type GatewayProviderGroup = 'direct' | 'proxy';

/** Hồ sơ cấu hình lưu riêng cho từng nhà cung cấp Gateway (không dùng chung 1 API Key) */
export interface GatewayProviderProfile {
  gatewayUrl: string;
  apiKey: string;
  model: string;
}

/** Cấu hình kết nối AI Proxy / Gateway cục bộ hoặc chỉnh sửa trên giao diện Admin */
export interface AiGatewayConfig {
  providerPreset?: GatewayProviderPreset;
  gatewayUrl: string;
  virtualKey: string;
  model: string;
  thinkingLevel: AiThinkingLevel;
  systemPersona: string;
  /** Lưu riêng URL, API Key và Model cho từng Provider (claude, lnc_google, groq, 9router, openrouter, custom) */
  providerProfiles?: Partial<Record<GatewayProviderPreset, GatewayProviderProfile>>;
}

/** Cấu hình công khai của AI Gateway trên Supabase (`vault-key-escrow` trả về cho Admin, KHÔNG chứa raw API Key) */
export interface ServerAiGatewayPublicConfig {
  providerPreset: GatewayProviderPreset;
  gatewayUrl: string;
  model: string;
  thinkingLevel: AiThinkingLevel;
  systemPersona: string;
  hasApiKey: boolean;
  keyHint: string;
  updatedAt?: string;
}

/** Một tin nhắn trong lịch sử luận giải & trò chuyện với Chuyên Gia Tử Vi AI */
export interface AiChatMessage {
  id: number;
  accountId: string;
  sessionId?: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

/** Một phiên hội thoại với Đại Sư Tử Vi AI (tối đa 5 phiên gần nhất trong 7 ngày) */
export interface AiChatSession {
  id: string;
  accountId: string;
  title: string;
  summary: string;
  createdAt: string;
  updatedAt: string;
}

/** Thông tin một model trả về từ nhà cung cấp AI (/v1/models) */
export interface GatewayModelItem {
  id: string;
  displayName: string;
  description?: string;
}

/** Trạng thái sức khỏe & tài khoản của LNC AI Gateway (/health) */
export interface GatewayHealthStatus {
  ok: boolean;
  gateway?: string;
  listen?: string;
  defaultModel?: string;
  mappedUpstreamModel?: string;
  authConfigured?: boolean;
  authMode?: string;
  maskedKey?: string;
  upstreamBaseUrl?: string;
  error?: string;
}

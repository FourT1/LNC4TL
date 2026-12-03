// ============================================================================
// types.ts — Toàn bộ TypeScript Interfaces/Types cho LNC4TL
// ============================================================================

// ---------------------------------------------------------------------------
// Person & Profile
// ---------------------------------------------------------------------------

/** Người dùng cố định: T hoặc L */
export type PersonId = 'T' | 'L';

/** Thông tin ngày giờ sinh cố định */
export interface PersonProfile {
  id: PersonId;
  name: string;
  gender: '男' | '女';
  /** Ngày sinh dương lịch dạng 'dd/mm/yyyy' (engine tự chuyển sang 'YYYY-M-D' cho iztro) */
  solarBirthDate: string;
  /** Chỉ số giờ sinh (0-12): 0=Tý(23-1h), 1=Sửu(1-3h), ... 12=early Tý */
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

export interface ProfilesData {
  T: PersonProfile;
  L: PersonProfile;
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
  personId: PersonId;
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
  personId: PersonId;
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
// Synastry (Đối chiếu cặp đôi)
// ---------------------------------------------------------------------------

export interface SynastryResult {
  /** Tương hợp Ngũ hành mệnh */
  wuxingCompatibility: {
    elementT: string;
    elementL: string;
    relationship: string; // Tương sinh / Tương khắc / Bình hòa
    score: number; // 0-100
    description: string;
  };
  /** Tương tác cung Mệnh - Thê */
  palaceInteraction: {
    description: string;
    highlights: string[];
    score: number;
  };
  /** Phi tinh Tứ Hóa liên cung */
  phiTinhAnalysis: {
    description: string;
    highlights: string[];
    score: number;
  };
  /** Tổng điểm */
  overallScore: number;
  overallGrade: string; // e.g. "Thiên Tác Chi Hợp"
  overallDescription: string;
}

/** Hồ sơ đầu vào của một người dùng cho bộ tính Duyên Phận */
export interface SynastryPersonInput {
  id: string;
  name: string;
  gender: '男' | '女';
  /** Ngày sinh dương lịch dạng 'dd/mm/yyyy' */
  solarBirthDate: string;
  /** Chỉ số giờ sinh Âm lịch (0..12) */
  birthTimeIndex: number;
  avatar: string;
}

/** Đối tượng so sánh duyên phận đã lưu cục bộ theo tài khoản */
export interface SavedSynastryTarget extends SynastryPersonInput {
  savedAt: string;
  lastScore?: number;
  lastGrade?: string;
}

/** Ngữ cảnh Duyên Phận đã phân giải theo tài khoản và gia đình hiện tại */
export interface FamilySynastryContext {
  mode: 'family_couple' | 'custom_target';
  selfMember: FamilyMember;
  partnerMember: FamilyMember | null;
  /** ID bản ghi placeholder 'Bạn Đời' cũ (nếu có) để ghi đè khi thêm bạn đời thật */
  placeholderPartnerId?: string;
  /** Chủ hộ chưa có bạn đời thật & gia đình còn chỗ -> cho phép lưu đối tượng làm bạn đời */
  canPromoteToPartner: boolean;
}

// ---------------------------------------------------------------------------
// Trạch Cát (Day Scoring)
// ---------------------------------------------------------------------------

/** Màu phân loại ngày */
export type DayCategory = 'excellent' | 'good' | 'neutral' | 'caution';

/** Điểm đánh giá 1 ngày cho 1 người hoặc cặp đôi */
export interface DayScore {
  overall: number; // 0-100
  category: DayCategory;
  /** CSS class tương ứng */
  colorClass: string;
  summary: string;
  details: string[];
}

/** Điểm tổng hợp ngày cho cặp đôi */
export interface CoupleDayScore {
  date: string;
  scoreT: DayScore;
  scoreL: DayScore;
  combined: DayScore;
}

// ---------------------------------------------------------------------------
// Database: Events & Journals
// ---------------------------------------------------------------------------

/** Sự kiện kỷ niệm */
export interface CalendarEvent {
  id?: number;
  title: string;
  description: string;
  solarDate: string; // 'YYYY-MM-DD'
  type: 'anniversary' | 'birthday' | 'event' | 'note';
  isRecurring: boolean; // Lặp hằng năm
  personId: PersonId | 'both';
  createdAt?: string;
}

/** Nhật ký nghiệm lý */
export interface JournalEntry {
  id?: number;
  solarDate: string; // 'YYYY-MM-DD'
  content: string;
  /** Tâm trạng */
  mood: string;
  tags: string;
  personId: PersonId | 'both';
  createdAt?: string;
  updatedAt?: string;
}

// ---------------------------------------------------------------------------
// App State
// ---------------------------------------------------------------------------

export type TabId = 'calendar' | 'chart' | 'expense' | 'gold';
export type CalendarSubView = 'month' | 'daily';
export type ChartSubView = 'natal' | 'synastry';

export interface AppState {
  activeTab: TabId;
  selectedDate: Date;
  selectedPeople: PersonId[];
}

// ---------------------------------------------------------------------------
// Quản Lý Chi Tiêu & Tài Chính Đôi Lứa (Tab 5)
// ---------------------------------------------------------------------------

/** Loại giao dịch: Khoản Chi ('expense') hoặc Nguồn Thu ('income') */
export type TransactionType = 'expense' | 'income';

/** Danh mục thu hoặc chi */
export interface ExpenseCategory {
  id: string;
  name: string;
  icon: string;
  type: TransactionType;
  /** Màu thanh tiến độ Tailwind */
  barColorClass: string;
  /** Màu chữ/badge Tailwind */
  badgeClass: string;
}

/** Bản ghi giao dịch thu nhập / chi tiêu / tích sản (dùng UUID/string ID để đồng bộ Cloud không trùng lặp) */
export interface TransactionRecord {
  id: string;
  /** Ngày phát sinh YYYY-MM-DD */
  solarDate: string;
  /** Người phát sinh: 'T' hoặc 'L' */
  personId: PersonId;
  /** Loại giao dịch: 'expense' (chi) hoặc 'income' (thu), mặc định 'expense' */
  type?: TransactionType;
  /** Mã danh mục */
  categoryId: string;
  /** Số tiền (VNĐ) */
  amount: number;
  /** Số chỉ vàng 9999 mua tích lũy (nếu categoryId === 'gold', ngược lại = 0) */
  goldChi: number;
  /** Ghi chú chi tiết */
  note: string;
  createdAt?: string;
  updatedAt?: string;
}

/** Thống kê theo từng danh mục (cho T, L và cả 2) */
export interface CategoryStatItem {
  categoryId: string;
  name: string;
  icon: string;
  type: TransactionType;
  barColorClass: string;
  badgeClass: string;
  /** Tổng tiền danh mục theo bộ lọc người đang chọn */
  amount: number;
  /** Tỷ lệ % trên tổng thu hoặc tổng chi đang hiển thị (0-100) */
  percentage: number;
  /** Số tiền riêng của T trong danh mục này */
  amountT: number;
  /** Số tiền riêng của L trong danh mục này */
  amountL: number;
  /** Số lượng giao dịch thuộc danh mục */
  count: number;
}

/** Kết quả tổng hợp tài chính: Nguồn Thu - Khoản Chi - Tích Lũy Ròng */
export interface ExpenseSummaryResult {
  /** Tổng nguồn thu tháng theo bộ lọc đang chọn (T, L hoặc Cả hai) */
  totalIncome: number;
  /** Tổng nguồn thu tháng của riêng T */
  totalIncomeT: number;
  /** Tổng nguồn thu tháng của riêng L */
  totalIncomeL: number;
  /** Tổng chi tiêu tháng theo bộ lọc đang chọn (T, L hoặc Cả hai) */
  totalExpense: number;
  /** Tổng chi tiêu tháng của riêng T */
  totalExpenseT: number;
  /** Tổng chi tiêu tháng của riêng L */
  totalExpenseL: number;
  /** Tích lũy ròng trong tháng = Tổng Thu - Tổng Chi */
  netSavings: number;
  /** Tỷ lệ tiết kiệm % = (Thu - Chi) / Thu * 100 */
  savingsRate: number;
  /** Tỷ lệ chi tiêu trên thu nhập % (0-100) để vẽ thanh tương quan */
  expenseRatio: number;
  /** Tổng số chỉ vàng 9999 tích lũy theo bộ lọc đang chọn */
  totalGoldChi: number;
  /** Số chỉ vàng tích lũy của T */
  goldChiT: number;
  /** Số chỉ vàng tích lũy của L */
  goldChiL: number;
  /** Giá trị quy đổi kho vàng theo giá bán ra lúc 07:00 sáng (VNĐ) */
  goldValueVnd: number;
  /** Đơn giá 1 chỉ vàng 9999 hiện tại (VNĐ/chỉ) */
  goldPricePerChi: number;
  /** Số lượng giao dịch trong tháng */
  transactionCount: number;
  /** Cơ cấu Nguồn Thu đã sắp xếp giảm dần theo số tiền */
  incomeCategories: CategoryStatItem[];
  /** Cơ cấu Khoản Chi đã sắp xếp giảm dần theo số tiền */
  categories: CategoryStatItem[];
}

/** Cấu hình đồng bộ Cloud Drive (Phương án B: Google Drive / OneDrive / Dropbox) */
export interface CloudSyncConfig {
  /** Đường dẫn thư mục Cloud trên máy tính hoặc link URL Google Drive */
  folderPath: string;
  /** true nếu là link web (http/https), false nếu là đường dẫn thư mục máy tính */
  isWebUrl?: boolean;
  /** Máy này đại diện chính cho ai khi xuất file (hoặc xuất cả 2 file) */
  lastSyncCycle: string;
  /** Thời gian đồng bộ gần nhất (dd/mm/yyyy HH:mm) */
  lastSyncTime: string;
}

/** Bản ghi nhật ký biến động Kho Vàng Dự Trữ Chung (Chung của T và L) */
export interface GoldLogEntry {
  id: string;
  /** Ngày giao dịch YYYY-MM-DD */
  solarDate: string;
  /** Hành động: 'buy' (Mua vào nhập kho) hoặc 'sell' (Bán ra xuất kho) */
  action: 'buy' | 'sell';
  /** Số lượng chỉ vàng 9999 */
  goldChi: number;
  /** Thương hiệu vàng (DOJI, PNJ, Bảo Tín Minh Châu, Phú Quý, SJC...) */
  brand: string;
  /** Ghi chú */
  note: string;
  createdAt?: string;
}

/** Tổng hợp lượng vàng dự trữ chung của T và L */
export interface GoldReserveSummary {
  /** Tổng số chỉ vàng dự trữ hiện có (= totalBoughtChi - totalSoldChi) */
  currentReserveChi: number;
  /** Tổng số chỉ vàng đã mua vào từ trước đến nay */
  totalBoughtChi: number;
  /** Tổng số chỉ vàng đã xuất bán từ trước đến nay */
  totalSoldChi: number;
  /** Số lần mua vào */
  buyCount: number;
  /** Số lần xuất bán */
  sellCount: number;
}

/** Kết quả góc nhìn tình duyên một phía khi chỉ chọn T hoặc L */
export interface SinglePersonSynastryView {
  personId: PersonId;
  fiveElement: string;
  element: string;
  soul: string;
  body: string;
  phuThePalaceName: string;
  phuTheGanZhi: string;
  phuTheHighlights: string[];
  mutagenHighlights: string[];
  loveSummary: string[];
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
// Authentication, Family Space & Multi-Member Types (Tối đa 5 thành viên)
// ---------------------------------------------------------------------------

/** Chế độ không gian tài khoản: 'solo' (chưa có gia đình/người yêu) hoặc 'family' (có gia đình/người yêu) */
export type AccountSpaceMode = 'solo' | 'family';

/** Vai trò thành viên trong cặp đôi / gia đình */
export type FamilyMemberRole = 'owner' | 'partner' | 'member';

/** Không gian Cặp đôi / Gia đình (tối đa 5 thành viên) */
export interface FamilySpace {
  id: string;
  name: string;
  inviteCode: string;
  syncUrl?: string;
  createdAt: string;
  updatedAt?: string;
}

/** Hồ sơ một thành viên trong gia đình (kế thừa cấu trúc PersonProfile) */
export interface FamilyMember {
  /** Mã thành viên: 'T', 'L', hoặc 'M3', 'M4', 'M5'... */
  id: string;
  familyId: string;
  /** Slot ánh xạ cho bộ tính cặp đôi ('T' | 'L') hoặc mã riêng */
  slotKey: string;
  name: string;
  gender: '男' | '女';
  /** Ngày sinh dương lịch 'dd/mm/yyyy' */
  solarBirthDate: string;
  /** Chỉ số giờ sinh (0-12) */
  birthTimeIndex: number;
  /** Emoji đại diện */
  avatar: string;
  role: FamilyMemberRole;
  createdAt?: string;
}

/** Tài khoản đăng nhập gắn với một thành viên trong gia đình */
export interface AuthAccount {
  id: string;
  username: string;
  displayName: string;
  familyId: string;
  memberId: string;
  createdAt: string;
}

/** Phiên đăng nhập hiện tại trên thiết bị (thay thế cơ chế MAC address) */
export interface AuthSession {
  accountId: string;
  username: string;
  displayName: string;
  familyId: string;
  familyName: string;
  inviteCode: string;
  /** Mã thành viên đang đăng nhập ('T' | 'L' | 'M3'...) */
  memberId: string;
  /** Slot đại diện chính trên engine ('T' | 'L') */
  mappedPersonId: PersonId;
  rememberMe: boolean;
  loggedInAt: string;
}

/** Thông tin tài khoản đã lưu khi tích chọn "Nhớ tui" (tuyệt đối KHÔNG lưu mật khẩu dạng rõ) */
export interface RememberedAccount {
  username: string;
  displayName: string;
  avatar: string;
  familyName: string;
  memberId: string;
  lastUsedAt: string;
}

/** Cấu hình kết nối Supabase Auth & Postgres (Phương án A) */
export interface SupabaseAuthConfig {
  url: string;
  anonKey: string;
  enabled: boolean;
  lastSyncedAt?: string;
}

// ---------------------------------------------------------------------------
// Chuyên Gia Tử Vi AI & Proxy / Gateway Types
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

/** Cấu hình kết nối AI Proxy / Gateway cho Chuyên Gia Tử Vi AI */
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

/** Một tin nhắn trong lịch sử luận giải & trò chuyện với Chuyên Gia Tử Vi AI */
export interface AiChatMessage {
  id: number;
  familyId: string;
  memberId: string;
  sessionId?: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

/** Một phiên hội thoại với Đại Sư Tử Vi AI (tối đa 5 phiên gần nhất trong 7 ngày) */
export interface AiChatSession {
  id: string;
  familyId: string;
  memberId: string;
  title: string;
  summary: string;
  createdAt: string;
  updatedAt: string;
}

/** Thông tin một model trả về từ tài khoản Google qua Gateway (/v1/models) */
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

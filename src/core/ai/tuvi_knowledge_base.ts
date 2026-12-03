// ============================================================================
// ai/tuvi_knowledge_base.ts — Kho tri thức Tử Vi & Phong Thủy bơm chọn lọc theo câu hỏi
// (Tách biệt hoàn toàn với MASTER_TUVI_SYSTEM_PROMPT để tránh trùng lặp & tốn token)
// ============================================================================

import { normalizeViText } from './tuvi_context_engine';

interface KnowledgeEntry {
  id: 'career' | 'finance' | 'family' | 'timing' | 'fengshui';
  keywords: RegExp;
  content: string;
}

const KNOWLEDGE_ENTRIES: KnowledgeEntry[] = [
  {
    id: 'career',
    keywords:
      /(\bcv\b|cong viec|viec|nghe|cong danh|su nghiep|quan loc|thang tien|chuyen viec|nghi viec|kinh doanh|khoi nghiep|sep|co quan|hop dong|\bai\b|marketing)/,
    content: [
      `- Sự nghiệp & Công danh (Nam phái + Tứ Hóa): Xét tam hợp Mệnh – Tài – Quan và cung Thiên Di.`,
      `  • Tử Vi, Thiên Phủ, Thiên Tướng chủ quản lý/ấn tín (Thiên Tướng Hãm dễ phải làm việc hỗ trợ, thiếu thực quyền dù có năng lực).`,
      `  • Sát – Phá – Lang (Thất Sát, Phá Quân, Tham Lang) hợp đổi mới, kinh doanh, truyền thông/công nghệ; Cơ – Nguyệt – Đồng – Lương hợp chuyên môn, tham mưu.`,
      `  • Cự Môn, Văn Xương, Văn Khúc gặp Hóa Kỵ: dễ vướng giấy tờ, hợp đồng, chính sách nền tảng hoặc hiểu lầm giao tiếp.`,
    ].join('\n'),
  },
  {
    id: 'finance',
    keywords:
      /(\bbds\b|bat dong san|\bnh\b|ngan hang|\btc\b|tai chinh|tien|tai|vang|dat|dien|nha|dau tu|lai|no|vay|mua|ban|tich san|giau)/,
    content: [
      `- Tài chính & Điền sản: Xét cung Tài Bạch, Điền Trạch và Phúc Đức.`,
      `  • Thiên Phủ, Vũ Khúc, Thái Âm, Lộc Tồn, Hóa Lộc chủ tụ tài, hợp tích sản thực (vàng, bất động sản).`,
      `  • Tài Bạch Vô Chính Diệu hoặc có Kình Dương, Đà La, Hỏa/Linh, Không/Kiếp: tiền vào ra mạnh, hợp kiếm bằng kỹ năng sắc bén nhưng kỵ vay nợ dài hạn khi vốn tự có mỏng.`,
    ].join('\n'),
  },
  {
    id: 'family',
    keywords:
      /(\bny\b|nguoi yeu|\bvc\b|vo chong|\bvk\b|\bck\b|\bgd\b|gia dinh|gia dao|tinh cam|tinh duyen|tinh|yeu|phu the|me|cha|bo|con|cuoi|hon nhan|ban gai|ban trai|chia tay|hoa thuan)/,
    content: [
      `- Gia đạo & Đối chiếu gia đình: Xét Phu Thê, Phúc Đức, Tử Tức và giao cung giữa các thành viên.`,
      `  • Cô Thần, Quả Tú, Vũ Khúc hoặc Linh/Hỏa ở Mệnh–Phu Thê dễ ôm áp lực ngầm hoặc khác quan điểm sống.`,
      `  • Đối chiếu người thân: xem Ngũ Hành cục tương sinh/tương khắc và Tứ Hóa giữa các lá số; khác quan điểm chỉ cần "bộ lọc mềm" và không gian tôn trọng nhau.`,
    ].join('\n'),
  },
  {
    id: 'timing',
    keywords:
      /(nam|thang|\bthg\b|\bt(?:1[0-2]|[1-9])\b|han|van|20\d{2}|19\d{2}|khi nao|luc nao|thoi diem|tot|xau|sap toi|tuong lai|qua khu|hau van|dai van)/,
    content: [
      `- Luận Hạn 4 tầng & Chọn tháng tốt: Kết hợp Tiên Thiên (gốc) → Đại Vận (10 năm) → Lưu Niên (năm) → Lưu Nguyệt (tháng).`,
      `  • Tháng cát: Lưu Nguyệt rơi vào cung sáng hoặc có Lưu Hóa Lộc / Lưu Hóa Khoa / Lưu Hóa Quyền tại trục Mệnh – Quan – Tài – Điền (hoặc Phu Thê nếu hỏi việc hỷ).`,
      `  • Tháng cần thận trọng: Lưu Nguyệt gặp Lưu Hóa Kỵ hoặc hội sát tinh nặng (Kình, Đà, Không, Kiếp, Tang, Hổ) chiếu thẳng vào cung việc cần làm.`,
    ].join('\n'),
  },
  {
    id: 'fengshui',
    keywords:
      /(\bpt\b|phong thuy|mau|huong|cai van|gio|hoa giai|tuoi|hop menh|xe|ban lam viec)/,
    content: [
      `- Phong thủy cải vận theo Ngũ Hành cục:`,
      `  • Kim: Tây/Tây Bắc; trắng, vàng kim, nâu đất. Mộc: Đông/Đông Nam/Bắc; xanh lá, xanh dương. Thủy: Bắc/Tây; xanh dương, đen, ánh kim.`,
      `  • Hỏa: Nam/Đông; đỏ trầm, cam ấm, xanh lá (giữ điềm tĩnh). Thổ: Tây Nam/Đông Bắc; vàng đất, nâu, đỏ trầm.`,
      `  • Hóa giải Hóa Kỵ & sát tinh: minh bạch giấy tờ bằng văn bản, giữ quỹ dự phòng 3–6 tháng, ưu tiên ký kết/khởi sự vào giờ Hoàng Đạo buổi sáng.`,
    ].join('\n'),
  },
];

/**
 * Chọn tối đa 2 mảnh tri thức chuyên môn khớp đúng chủ đề câu hỏi (và ngữ cảnh gần nhất),
 * hỗ trợ tiếng Việt không dấu/viết tắt, đảm bảo gọn token và không trùng lặp với System Prompt.
 */
export function selectKnowledgeSnippets(
  question: string,
  contextTexts: string[] = []
): string {
  const combined = normalizeViText([question, ...contextTexts].filter(Boolean).join('\n'));
  if (!combined.trim()) return '';

  const matched = KNOWLEDGE_ENTRIES.filter((entry) => entry.keywords.test(combined));
  const selected = matched.slice(0, 2);
  if (selected.length === 0) return '';

  return [
    `=== TRI THỨC TỬ VI & PHONG THỦY THAM CHIẾU THEO CHỦ ĐỀ ===`,
    ...selected.map((s) => s.content),
  ].join('\n');
}

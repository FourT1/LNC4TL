// ============================================================================
// data/tuvi/knowledge_blocks.ts — Kho tri thức Tử Vi Đẩu Số 4 Khối Cốt Lõi
// (Nguồn: PDF Hệ Thống Kiến Thức Tử Vi Đẩu Số — tách biệt hoàn toàn với System Prompt)
// ============================================================================

export interface TuViKnowledgeBlock {
  id: string;
  block: 1 | 2 | 3 | 4;
  title: string;
  /** Khớp từ khóa trên văn bản đã chuẩn hóa không dấu (normalizeViText) */
  keywords: RegExp;
  /** Thuật ngữ kỹ thuật ưu tiên cao khi xuất hiện trong câu hỏi hiện tại */
  priorityKeywords?: RegExp;
  /** true = chỉ nạp khi người dùng chủ động hỏi về dị bản / trường phái khác */
  variantOnly?: boolean;
  content: string;
}

export const TUVI_KNOWLEDGE_BLOCKS: TuViKnowledgeBlock[] = [
  // -------------------------------------------------------------------------
  // KHỐI 1: Nền tảng Dịch học & Cấu trúc lá số
  // -------------------------------------------------------------------------
  {
    id: 'yinyang_wuxing',
    block: 1,
    title: 'Âm Dương – Ngũ Hành – Bản mệnh & Cục',
    keywords:
      /(am duong|ngu hanh|nap am|menh cuc|tuong sinh|tuong khac|phan sinh|phan khac|vuong tuong|ban menh|thanh dau tho|son dau hoa)/,
    priorityKeywords: /(nap am|phan sinh|phan khac|vuong tuong huu tu|menh cuc)/,
    content: [
      `- [Khối 1] Âm Dương – Ngũ Hành & Mệnh–Cục:`,
      `  • Ngũ hành gồm tương sinh (Mộc→Hỏa→Thổ→Kim→Thủy), tương khắc (Mộc→Thổ→Thủy→Hỏa→Kim), phản sinh (sinh quá độ gây hao) và phản khắc (yếu khắc mạnh bị phản tác dụng).`,
      `  • 5 trạng thái vượng suy theo mùa/tiết khí: Vượng → Tướng → Hưu → Tù → Tử.`,
      `  • Phân biệt tuyệt đối: Bản mệnh (Nạp âm 60 Hoa Giáp) tính theo Can Chi NĂM SINH; Ngũ hành Cục tính theo vị trí cung Mệnh + Can năm sinh; Can Chi trên mỗi cung chỉ là tọa độ cung, KHÔNG phải Nạp âm bản mệnh.`,
    ].join('\n'),
  },
  {
    id: 'can_chi_relations',
    block: 1,
    title: 'Thiên Can – Địa Chi & 6 Quan hệ',
    keywords: /(thien can|dia chi|tam hop|nhi hop|tam hoi|luc xung|luc hai|tuong hinh|can chi)/,
    priorityKeywords: /(nhi hop|tam hoi|luc xung|luc hai|tuong hinh)/,
    content: [
      `- [Khối 1] Thiên Can – Địa Chi & Quan hệ:`,
      `  • 10 Thiên Can (Giáp..Quý) và 12 Địa Chi (Tý..Hợi) tạo thành 6 quan hệ cốt lõi: Tam hợp (hợp lực 3 cung), Nhị hợp (tác động ngầm song hành), Tam hội (tụ khí theo phương/mùa), Lục xung (đối đầu/kích động), Lục hại (bất lợi ngầm), Tương hình (áp lực, va chạm kỷ luật).`,
    ].join('\n'),
  },
  {
    id: 'calendar_rings',
    block: 1,
    title: 'Lịch pháp, Cung Thân & 4 Vòng sao lớn',
    keywords:
      /(cung than|hau van|tiet khi|thang nhuan|ty som|ty muon|vong trang sinh|vong thai tue|vong loc ton|vong bac si|an sao)/,
    priorityKeywords: /(cung than|vong trang sinh|vong thai tue|vong bac si|nguyen ly an sao)/,
    content: [
      `- [Khối 1] Cấu trúc Lá số, Cung Thân & Vòng sao:`,
      `  • Cung Mệnh chủ bản chất tiên thiên (nửa đời trước); Cung Thân (cư Mệnh/Phúc/Quan/Di/Tài/Phối) chủ xu hướng hành động & hậu vận (từ trung niên trở đi).`,
      `  • 4 vòng sao lớn an theo quy luật cố định: 14 Chính tinh (theo Cục và ngày sinh), Vòng Thái Tuế (theo Địa Chi năm), Vòng Lộc Tồn/Bác Sĩ (Lộc Tồn luôn kẹp giữa Kình Dương và Đà La), Vòng Tràng Sinh (12 bước sinh–lão–bệnh–tử theo Cục & Âm Dương Nam Nữ).`,
    ].join('\n'),
  },

  // -------------------------------------------------------------------------
  // KHỐI 2: Hệ thống Sao & Tinh hệ (Trọng tâm Nam phái)
  // -------------------------------------------------------------------------
  {
    id: 'major_stars_14',
    block: 2,
    title: '14 Chính tinh & Độ sáng',
    keywords:
      /(chinh tinh|tu vi|thien co|thai duong|vu khuc|thien dong|liem trinh|thien phu|thai am|tham lang|cu mon|thien tuong|thien luong|that sat|pha quan|mieu dia|vuong dia|ham dia|hoa khi)/,
    priorityKeywords: /(14 chinh tinh|hoa khi|do sang|mieu vuong dac loi binh ham)/,
    content: [
      `- [Khối 2] 14 Chính tinh & Độ sáng (Miếu – Vượng – Đắc – Lợi – Bình – Hãm):`,
      `  • Tử Vi (Quyền/Tôn quý), Thiên Phủ (Tài khố/Ổn định), Thái Dương (Quý/Quang minh), Thái Âm (Phú/Điền sản), Vũ Khúc (Tài/Quyết đoán), Thiên Cơ (Mưu lược/Biến động), Thiên Đồng (Phúc/Hưởng thụ), Thiên Tướng (Ấn tín/Quản trị), Thiên Lương (Ấm/Che chở), Liêm Trinh (Tù/Chính trực–Đào hoa), Tham Lang (Dục vọng/Đa tài), Cự Môn (Ám/Khẩu thiệt–Nghiên cứu), Thất Sát (Tướng/Uy quyền), Phá Quân (Hao/Đột phá).`,
      `  • Đứng Miếu/Vượng/Đắc phát huy mặt cát; Hãm địa dễ bộc lộ mặt trái hoặc thiếu thực quyền.`,
    ].join('\n'),
  },
  {
    id: 'minor_star_groups',
    block: 2,
    title: 'Lục Cát, Lục Sát & Các bộ phụ tinh đặc thù',
    keywords:
      /(luc cat|luc sat|ta phu|huu bat|thien khoi|thien viet|van xuong|van khuc|kinh duong|da la|hoa tinh|linh tinh|dia khong|dia kiep|hong loan|dao hoa|thien hi|ham tri|quoc an|duong phu|phong cao|thai phu|loc ton|thien ma|an quang|thien quy|thien hinh|thien rieu|co than|qua tu|tuan khong|triet lo)/,
    priorityKeywords: /(luc cat|luc sat|tuan triet|tuan khong|triet lo|bo dao hoa)/,
    content: [
      `- [Khối 2] Hệ thống Phụ tinh trọng yếu:`,
      `  • Lục Cát (nâng đỡ): Tả Phù–Hữu Bật (phò tá), Thiên Khôi–Thiên Việt (quý nhân), Văn Xương–Văn Khúc (học vấn, dữ liệu, giấy tờ).`,
      `  • Lục Sát (áp lực/đột biến): Kình Dương–Đà La (cương quyết/trì hoãn), Hỏa Tinh–Linh Tinh (tốc độ/kích động), Địa Không–Địa Kiếp (hao tổn/tư duy khác biệt).`,
      `  • Bộ đặc thù: Đào hoa (Hồng Loan, Thiên Hỉ, Đào Hoa, Thiên Riêu, Hàm Trì); Quyền/Danh (Quốc Ấn, Đường Phù, Phong Cáo, Thai Phụ); Tài/Phúc (Lộc Tồn, Thiên Mã, Ân Quang, Thiên Quý); Hình/Ám/Cô (Thiên Hình, Thiên Riêu, Cô Thần, Quả Tú); Tuần Không–Triệt Lộ (đảo chiều sáng/tối hoặc cản trở).`,
    ].join('\n'),
  },
  {
    id: 'star_formations',
    block: 2,
    title: 'Cách cục lớn & Cách đặc biệt',
    keywords:
      /(cach cuc|tinh he|tu phu vu tuong|sat pha tham|sat pha lang|co nguyet dong luong|cu nhat|vo chinh dieu|tam khong|sat tinh dac dia)/,
    priorityKeywords: /(vo chinh dieu|tu phu vu tuong|sat pha tham|co nguyet dong luong|cu nhat|tam khong)/,
    content: [
      `- [Khối 2] Cách cục & Tinh hệ (Nam phái):`,
      `  • Tử Phủ Vũ Tướng Liêm: chủ quản trị, tổ chức, tài chính vững. Sát Phá Tham: chủ đột phá, kinh doanh, đổi mới. Cơ Nguyệt Đồng Lương: hợp chuyên môn, tham mưu, dịch vụ. Cự Nhật: hợp truyền thông, giảng dạy, đối ngoại.`,
      `  • Cung Vô Chính Diệu: mượn chính tinh của Đối cung (Xung chiếu) làm nền; nếu đắc Tam Không (Tuần–Triệt–Thiên/Địa Không) đúng cách lại dễ linh hoạt, bứt phá.`,
    ].join('\n'),
  },

  // -------------------------------------------------------------------------
  // KHỐI 3: Luật tương tác cung & Tứ Hóa Phi Tinh
  // -------------------------------------------------------------------------
  {
    id: 'palace_interaction',
    block: 3,
    title: 'Tam Phương Tứ Chính, Giáp cung, Nhị hợp & Lập Thái Cực',
    keywords:
      /(tam phuong tu chinh|tam phuong|xung chieu|giap cung|nhi hop|lap thai cuc|chuyen cung|phu the lam menh|menh tam thoi)/,
    priorityKeywords: /(lap thai cuc|chuyen cung|tam phuong tu chinh|giap cung)/,
    content: [
      `- [Khối 3] Tương tác cung & Kỹ thuật Lập Thái Cực:`,
      `  • Kết nối cung (Nam phái): luôn xét đồng thời Tam Phương Tứ Chính (Bản cung + 2 Tam hợp + 1 Xung chiếu), kèm 2 Giáp cung (kẹp hai bên) và cung Nhị hợp (tác động ngầm).`,
      `  • Lập Thái Cực (Chuyển cung): chọn một cung bất kỳ làm "Mệnh tạm thời" để luận sâu về đối tượng đó. Ví dụ: lấy cung Phu Thê làm Mệnh của vợ/chồng → cung Quan Lộc của họ là cung Phúc Đức gốc của đương số, cung Tài Bạch của họ là cung Thiên Di gốc của đương số.`,
    ].join('\n'),
  },
  {
    id: 'four_transforms_phi_hoa',
    block: 3,
    title: 'Tứ Hóa Sinh Niên, Phi cung Tứ Hóa & Tự Hóa',
    keywords:
      /(tu hoa|sinh nien|phi hoa|phi cung|tu hoa ly tam|tu hoa huong tam|ly tam|huong tam|bac phai|hoa loc|hoa quyen|hoa khoa|hoa ky)/,
    priorityKeywords: /(phi hoa|phi cung|tu hoa ly tam|tu hoa huong tam|sinh nien)/,
    content: [
      `- [Khối 3] Hệ thống Tứ Hóa (Bắc phái):`,
      `  • Tứ Hóa Sinh Niên: Lộc – Quyền – Khoa – Kỵ cố định theo Thiên Can năm sinh.`,
      `  • Phi Hóa (Phi cung Tứ Hóa): dùng Thiên Can của cung A phi Lộc/Quyền/Khoa/Kỵ vào cung B để truy nhân quả (VD: Quan Lộc phi Kỵ nhập Tài Bạch → công việc gây áp lực dòng tiền).`,
      `  • Tự Hóa: phân biệt Tự Hóa Ly tâm (tán ra, dễ mất, thiếu bền) và Tự Hóa Hướng tâm (thu vào, có sự bù đắp từ đối cung). (Hệ thống tự động xuất các đường Phi Hóa & Tự Hóa cho cung được hỏi trong ngữ cảnh lá số; luôn dựa đúng dữ liệu đó khi luận).`,
    ].join('\n'),
  },

  // -------------------------------------------------------------------------
  // KHỐI 4: Vận hạn, Ứng kỳ & Tư duy Dịch tượng hiện đại
  // -------------------------------------------------------------------------
  {
    id: 'timing_4_layers',
    block: 4,
    title: 'Vận hạn 4 tầng, Sao Lưu & Nguyên tắc Trùng điệp',
    keywords:
      /(nam|thang|\bthg\b|\bt(?:1[0-2]|[1-9])\b|han|van|20\d{2}|19\d{2}|khi nao|luc nao|thoi diem|tot|xau|sap toi|tuong lai|qua khu|hau van|dai van|tieu van|luu nien|luu nguyet|luu nhat|ung ky|trung diep|sao luu)/,
    priorityKeywords: /(ung ky|trung diep|4 tang|tieu van|luu nien|luu nguyet)/,
    content: [
      `- [Khối 4] Vận hạn 4 tầng & Nguyên tắc Trùng điệp (Ứng kỳ):`,
      `  • Phân biệt rõ 4 tầng: Tiên Thiên (gốc) → Đại Vận (10 năm) → Lưu Niên (Thái Tuế từng năm) kết hợp Tiểu vận (tách biệt với Lưu Niên) → Lưu Nguyệt (tháng) & Lưu Nhật (ngày).`,
      `  • Ứng kỳ (Trùng điệp): khi nhiều tầng thời gian cùng hội tụ Tứ Hóa Lộc/Quyền/Khoa (cát) hoặc Kỵ + Sát tinh (hung) vào cùng một cung chức năng thì sự kiện mới kích hoạt mạnh.`,
      `  • Chấm tháng tốt: ưu tiên tháng Lưu Nguyệt sáng cung, có Lưu Lộc/Khoa/Quyền chiếu cung việc cần làm; tránh tháng gặp Lưu Hóa Kỵ hoặc sát tinh chiếu thẳng.`,
      `  • Tín hiệu trái chiều: khi cùng một cung/tháng có cả Cát (Lộc/Quyền/Khoa/sao Lưu cát) và Hung (Hóa Kỵ/sát tinh lưu) từ các tầng khác nhau, phải nêu rõ cả hai mặt (được gì – vướng gì) kèm căn cứ từng tầng thay vì kết luận một chiều.`,
    ].join('\n'),
  },
  {
    id: 'modern_symbolism',
    block: 4,
    title: 'Dịch tượng hiện đại & Ngành nghề thực tế',
    keywords:
      /(\bcv\b|cong viec|nghe|cong danh|su nghiep|quan loc|chuyen viec|nghi viec|kinh doanh|khoi nghiep|\bai\b|marketing|dich tuong|cong nghe|du lieu|truyen thong|\bbds\b|bat dong san|tai chinh|dau tu|tien|vang|dat)/,
    priorityKeywords: /(dich tuong|hien dai|nganh nghe)/,
    content: [
      `- [Khối 4] Dịch tượng hiện đại (chuyển hóa tượng sao cổ sang đời sống nay):`,
      `  • Hỏa Tinh – Linh Tinh: công nghệ, điện tử, AI, tự động hóa, tốc độ xử lý nhanh.`,
      `  • Văn Xương – Văn Khúc: dữ liệu, truyền thông số, nội dung, hợp đồng/giấy tờ (gặp Hóa Kỵ cẩn trọng chính sách nền tảng & điều khoản pháp lý).`,
      `  • Thiên Phủ – Vũ Khúc – Thái Âm: tài sản thực (vàng, bất động sản), quản trị dòng tiền, ngân hàng. Thiên Tướng: ấn tín quản trị, pháp chế, điều phối (Hãm dễ phải hỗ trợ hậu trường). Sát–Phá–Tham: khởi nghiệp, bán hàng, đổi mới.`,
    ].join('\n'),
  },
  {
    id: 'birth_time_rectification',
    block: 4,
    title: 'Nguyên tắc Định giờ sinh',
    keywords:
      /(dinh gio sinh|khong nho gio|quen gio sinh|sai gio sinh|kiem chung gio sinh|gio ty|le gio)/,
    priorityKeywords: /(dinh gio sinh|khong nho gio|kiem chung gio sinh)/,
    content: [
      `- [Khối 4] Kỹ thuật Định giờ sinh:`,
      `  • Khi chưa chắc giờ sinh, đối chiếu hình dáng, tính cách và các mốc sự kiện lớn đã qua (tai nạn, thi cử, đổi việc, hôn nhân/tình cảm) qua các khung giờ khả dĩ. (Hệ thống tự động đối chiếu các khung giờ ứng viên theo mốc sự kiện đã nêu; nếu thiếu mốc hoặc đồng hạng thì hỏi thêm 1–2 mốc lớn đã qua, và không tự ý đổi giờ sinh khi đương số chưa xác nhận).`,
    ].join('\n'),
  },

  // -------------------------------------------------------------------------
  // THỰC CHIẾN & DỊ BẢN
  // -------------------------------------------------------------------------
  {
    id: 'marriage_and_family_palaces',
    block: 3,
    title: 'Luận cung Phu Thê, Tử Tức & Gia Đạo trên lá số cá nhân',
    keywords:
      /(\bny\b|nguoi yeu|\bvc\b|vo chong|\bvk\b|\bck\b|\bgd\b|gia dinh|gia dao|tinh cam|tinh duyen|phu the|tu tuc|tu nu|phu mau|huynh de|me|cha|bo|con|cuoi|hon nhan|ban gai|ban trai|hop tac)/,
    content: [
      `- [Thực chiến] Luận cung Phu Thê & Gia đạo trên lá số cá nhân:`,
      `  • Xét trục Phu Thê – Phúc Đức – Thiên Di – Mệnh/Thân để luận khí chất người phối ngẫu, nhân duyên và đạo giữ gìn hòa khí; phối hợp các cung Tử Tức (Tử Nữ), Phụ Mẫu, Huynh Đệ cùng kỹ thuật Lập Thái Cực và Tứ Hóa Phi Tinh để luận sâu quan hệ lục thân và gia đạo (khác biệt tính khí thường do khác chính tinh/cục số chứ không hẳn xung khắc phá vỡ).`,
    ].join('\n'),
  },
  {
    id: 'fengshui_practical',
    block: 1,
    title: 'Phong thủy cải vận thực tế',
    keywords: /(|pt\b|phong thuy|mau|huong|cai van|gio|hoa giai|tuoi|hop menh|xe|ban lam viec)/,
    content: [
      `- [Thực chiến] Phong thủy cải vận theo Bản mệnh Nạp âm (không lấy Can Chi cung làm Bản mệnh):`,
      `  • Kim: Tây/Tây Bắc; trắng, vàng kim, nâu đất. Mộc: Đông/Đông Nam/Bắc; xanh lá, xanh dương. Thủy: Bắc/Tây; xanh dương, đen, ánh kim. Hỏa: Nam/Đông; đỏ trầm, cam ấm, xanh lá. Thổ: Tây Nam/Đông Bắc; vàng đất, nâu, đỏ trầm.`,
      `  • Hóa giải Hóa Kỵ/Sát tinh: chuẩn hóa giấy tờ bằng văn bản, giữ quỹ dự phòng 3–6 tháng, ưu tiên ký kết việc lớn vào giờ Hoàng Đạo buổi sáng.`,
    ].join('\n'),
  },
  {
    id: 'variants_note',
    block: 1,
    title: 'Ghi chú Dị bản giữa các phái',
    keywords:
      /(di ban|phai khac|can canh|can nham|can quy|thang nhuan|ty muon|khac phai|tranh cai)/,
    priorityKeywords: /(di ban|can canh|can nham|can quy)/,
    variantOnly: true,
    content: [
      `- [Ghi chú Dị bản — chỉ tham chiếu khi được hỏi]:`,
      `  • Một số phái có dị bản về Tứ Hóa của Can Canh/Nhâm/Quý, cách cắt tháng nhuận hoặc xử lý giờ Tý muộn (23h–24h). Hệ thống hiện lấy chuẩn an sao mặc định của thư viện iztro làm gốc thống nhất với Tinh Bàn đang hiển thị.`,
    ].join('\n'),
  },
];

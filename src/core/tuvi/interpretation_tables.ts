// ============================================================================
// tuvi/interpretation_tables.ts — Bảng tra lời luận lá số Tử Vi (Ngũ hành cục,
// độ sáng, Tứ Hóa, phụ tinh, sao tình duyên, 14 chính tinh, 12 cung, sao lưu niên).
// Dữ liệu tĩnh, thuần TypeScript.
// ============================================================================

import type { ChartInterpretation } from '../types';

/** Lời luận theo hành của Ngũ hành cục */
export const FIVE_ELEMENT_TEXT: Record<string, string> = {
  'Thủy': 'Thủy cục: tính linh hoạt, thông minh, giỏi thích nghi; cần giữ sự kiên định.',
  'Mộc': 'Mộc cục: nhân hậu, có chí tiến thủ, phát triển bền bỉ theo thời gian.',
  'Kim': 'Kim cục: cương trực, quyết đoán, trọng nguyên tắc; nên mềm mỏng hơn trong giao tiếp.',
  'Thổ': 'Thổ cục: điềm đạm, đáng tin cậy, chắc chắn; thành công đến từ sự tích lũy.',
  'Hỏa': 'Hỏa cục: nhiệt huyết, nhanh nhạy, giàu năng lượng; cần tiết chế nóng vội.',
};

/** Ý nghĩa độ sáng chính tinh */
export const BRIGHTNESS_TEXT: Record<string, string> = {
  'Miếu': 'miếu địa, phát huy mạnh mặt tốt',
  'Vượng': 'vượng địa, phát huy mạnh mặt tốt',
  'Đắc': 'đắc địa, khá tốt',
  'Lợi': 'lợi địa, khá tốt',
  'Bình': 'bình hòa, tốt xấu ở mức trung bình',
  'Bất': 'bất đắc, kém, dễ lộ mặt xấu',
  'Hãm': 'hãm địa, kém, dễ lộ mặt xấu',
};

/** Ý nghĩa Tứ Hóa gốc */
export const NATAL_MUTAGEN_TEXT: Record<string, string> = {
  'Lộc': 'Hóa Lộc thêm may mắn, tài lộc và sự hanh thông',
  'Quyền': 'Hóa Quyền tăng ý chí, quyền lực và khả năng nắm việc',
  'Khoa': 'Hóa Khoa mang danh tiếng, học vấn và quý nhân nâng đỡ',
  'Kỵ': 'Hóa Kỵ gây vướng mắc, lo nghĩ, thị phi; cần thận trọng',
};

/** Ý nghĩa phụ tinh cát / sát */
export const MINOR_TEXT: Record<string, { good: boolean; text: string }> = {
  'Tả Phù': { good: true, text: 'được người khác giúp sức' },
  'Hữu Bật': { good: true, text: 'được người khác giúp sức' },
  'Văn Xương': { good: true, text: 'thông minh, có học vấn' },
  'Văn Khúc': { good: true, text: 'khéo léo, có tài văn nghệ' },
  'Lộc Tồn': { good: true, text: 'có lộc, giữ của, tính cẩn trọng' },
  'Thiên Mã': { good: true, text: 'năng động, hay đi lại, thay đổi' },
  'Thiên Khôi': { good: true, text: 'có quý nhân phù trợ' },
  'Thiên Việt': { good: true, text: 'có quý nhân phù trợ' },
  'Kình Dương': { good: false, text: 'cương mãnh, dễ va chạm' },
  'Đà La': { good: false, text: 'chậm trễ, dây dưa, ngấm ngầm' },
  'Hỏa Tinh': { good: false, text: 'nóng vội, biến cố bất ngờ' },
  'Linh Tinh': { good: false, text: 'nóng nảy, lo âu ngầm' },
  'Địa Không': { good: false, text: 'lý tưởng, phá cách nhưng dễ hao tán' },
  'Địa Kiếp': { good: false, text: 'phá cách, dễ hao tán bất ngờ' },
};

/** Sao tình duyên */
export const LOVE_STAR_TEXT: Record<string, string> = {
  'Hồng Loan': 'duyên dáng, dễ có tin vui tình cảm',
  'Thiên Hỷ': 'vui vẻ, có hỷ sự',
  'Hàm Trì': 'đào hoa, sức hút mạnh nhưng dễ vướng chuyện tình',
  'Thiên Diêu': 'đa tình, lãng mạn, dễ sa đà',
  'Cô Thần': 'tính cô độc, dễ muộn duyên',
  'Quả Tú': 'dễ cảm thấy lẻ loi, muộn duyên',
  'Thiên Hình': 'nghiêm khắc, dễ xung khắc',
  'Thiên Khốc': 'dễ buồn phiền trong tình cảm',
  'Thiên Hư': 'dễ hư hao, trống trải trong tình cảm',
  'Long Trì': 'thanh lịch, hôn nhân trang trọng',
  'Phụng Các': 'thanh lịch, hôn nhân trang trọng',
};
/** Luận chi tiết 14 chính tinh: [tính cách, tình cảm, sự nghiệp, tài chính] */
export const MAJOR_DETAIL: Record<string, [string, string, string, string]> = {
  'Tử Vi': ['Tử Vi là đế tinh: phong thái đường hoàng, tự trọng cao, có khả năng lãnh đạo, thích được tôn trọng nhưng đôi khi bảo thủ, khó nghe lời người khác.',
    'Trong tình cảm coi trọng thể diện, muốn người phối ngẫu có địa vị; dễ gặp người đứng đắn nhưng cần bớt áp đặt.',
    'Hợp vai trò quản lý, điều hành, cơ quan nhà nước hoặc doanh nghiệp lớn; càng có cát tinh hỗ trợ càng dễ thăng tiến.',
    'Tài chính ổn định, tiền đến từ địa vị và uy tín; nên tránh chi tiêu phô trương.'],
  'Thiên Cơ': ['Thiên Cơ là trí tinh: thông minh, nhanh nhạy, giỏi tính toán và lập kế hoạch, hay suy nghĩ nhiều nên dễ lo âu, thay đổi ý định.',
    'Tình cảm tinh tế, chu đáo nhưng hay lo xa; hợp người hiểu biết, biết lắng nghe.',
    'Hợp nghề tham mưu, kỹ thuật, nghiên cứu, kế hoạch, công nghệ; công việc dễ thay đổi, cần chọn hướng dài hạn.',
    'Kiếm tiền bằng trí óc, thu nhập lên xuống theo kế hoạch; tránh đầu cơ khi chưa tính kỹ.'],
  'Thái Dương': ['Thái Dương chủ quang minh: cởi mở, nhiệt tình, rộng lượng, thích giúp người, trọng danh dự; đôi khi nóng tính và hao sức vì việc chung.',
    'Tình cảm thẳng thắn, ấm áp, hay quan tâm người khác; cần dành thời gian cho gia đình hơn công việc.',
    'Hợp công việc giao tiếp, giáo dục, truyền thông, chính trị, công vụ; danh tiếng giúp sự nghiệp đi lên.',
    'Tiền bạc đến nhờ danh tiếng và quan hệ; dễ hào phóng quá mức nên cần giữ lại phần tích lũy.'],
  'Vũ Khúc': ['Vũ Khúc là tài tinh: cương nghị, quyết đoán, thực tế, làm việc có kỷ luật; tính hơi cứng rắn, ít bộc lộ cảm xúc.',
    'Tình cảm khô khan, ít lời ngọt; dễ muộn duyên hoặc cần thời gian để hòa hợp.',
    'Hợp tài chính, ngân hàng, kinh doanh, kỹ thuật, quân sự; giỏi quản lý tiền và nguồn lực.',
    'Có năng khiếu kiếm tiền và quản lý tài sản; tài lộc tăng dần nhờ sự chăm chỉ.'],
  'Thiên Đồng': ['Thiên Đồng là phúc tinh: hiền hòa, dễ gần, lạc quan, thích hưởng thụ và yên ổn; đôi khi thiếu quyết tâm, dễ lười biếng.',
    'Tình cảm dịu dàng, nặng tình nghĩa; hôn nhân thường êm ấm nếu cả hai cùng vun đắp.',
    'Hợp nghề dịch vụ, phúc lợi, giáo dục, nghệ thuật; thành công đến muộn, cần chủ động hơn.',
    'Tiền bạc đủ dùng, thường có phúc được hưởng; nên lập kế hoạch tiết kiệm rõ ràng.'],
  'Liêm Trinh': ['Liêm Trinh chủ tính cách phức tạp: mạnh mẽ, có nguyên tắc, nhiều tham vọng, giàu cảm xúc; khi hãm dễ nóng nảy, cố chấp.',
    'Tình cảm mãnh liệt, sâu sắc nhưng dễ ghen; cần sự tin tưởng và thẳng thắn.',
    'Hợp chính trị, pháp luật, quản lý, kỹ thuật, kinh doanh; có khả năng chịu áp lực cao.',
    'Tiền đến từ năng lực và quan hệ; cẩn trọng giấy tờ, hợp đồng để tránh rắc rối.'],
  'Thiên Phủ': ['Thiên Phủ là kho tàng: điềm đạm, chín chắn, thận trọng, biết giữ gìn; đôi khi quá an toàn, ngại thay đổi.',
    'Tình cảm ổn định, chung thủy, chăm lo gia đình; hợp người biết vun vén.',
    'Hợp quản lý hành chính, tài chính, kho vận, công việc ổn định lâu dài.',
    'Giỏi tích lũy, giữ của; tài sản tăng đều theo thời gian.'],
  'Thái Âm': ['Thái Âm chủ sự dịu dàng: tinh tế, kín đáo, giàu cảm xúc, có óc thẩm mỹ; dễ đa sầu, nhạy cảm với lời nói người khác.',
    'Tình cảm lãng mạn, chu đáo, coi trọng gia đình; hợp người ôn hòa, biết chia sẻ.',
    'Hợp nghề tài chính, bất động sản, nghệ thuật, thiết kế, chăm sóc; làm việc bền bỉ, tiến chậm mà chắc.',
    'Giỏi tích lũy, có duyên với nhà đất; tài lộc tăng dần, nhất là khi sao sáng.'],
  'Tham Lang': ['Tham Lang chủ dục vọng: đa tài, khéo giao tiếp, ham học hỏi, thích cái mới và hưởng thụ; cần tiết chế ham muốn.',
    'Tình cảm sôi nổi, đào hoa, dễ có nhiều mối quan hệ; cần chung thủy để giữ hạnh phúc.',
    'Hợp kinh doanh, ngoại giao, giải trí, ẩm thực, nghệ thuật; thành công thường đến sau tuổi trung niên.',
    'Kiếm tiền nhanh nhờ quan hệ và nhạy bén; cũng dễ tiêu nhanh, nên giữ kỷ luật chi tiêu.'],
  'Cự Môn': ['Cự Môn chủ ngôn ngữ: sắc sảo, giỏi phân tích, lý lẽ chặt chẽ, hay hoài nghi; lời nói thẳng dễ gây thị phi.',
    'Tình cảm dễ có hiểu lầm do lời nói; cần mềm mỏng, tránh tranh cãi.',
    'Hợp nghề dùng lời nói: luật sư, giáo viên, tư vấn, truyền thông, bán hàng.',
    'Tiền đến từ tài ăn nói và chuyên môn; cẩn trọng tranh chấp tiền bạc.'],
  'Thiên Tướng': ['Thiên Tướng chủ ấn tín: chính trực, trọng nghĩa, hay giúp đỡ, có trách nhiệm; đôi khi dễ bị người khác lợi dụng.',
    'Tình cảm chân thành, biết chăm sóc; hôn nhân thường hòa thuận, được bạn đời nâng đỡ.',
    'Hợp hành chính, quản lý, dịch vụ, công việc cần uy tín và sự tin cậy.',
    'Tài chính ổn định, thường có quý nhân giúp; nên tránh bảo lãnh tiền bạc cho người khác.'],
  'Thiên Lương': ['Thiên Lương là ấm tinh: nhân hậu, chín chắn, thích che chở người khác, có tư chất người thầy; đôi khi hơi gia trưởng.',
    'Tình cảm bền vững, hay chăm lo cho người thân; dễ hợp người chín chắn hoặc lớn tuổi hơn.',
    'Hợp y tế, giáo dục, pháp luật, bảo hiểm, công tác xã hội; được cấp trên tin tưởng.',
    'Tiền bạc không quá dư dả nhưng hay gặp may khi khó khăn; nên đầu tư an toàn.'],
  'Thất Sát': ['Thất Sát là tướng tinh: can đảm, quyết liệt, độc lập, dám nghĩ dám làm; tính nóng vội, đời nhiều biến động.',
    'Tình cảm mạnh mẽ nhưng dễ xung khắc; nên kết hôn muộn và học cách nhường nhịn.',
    'Hợp quân đội, công an, kỹ thuật, kinh doanh mạo hiểm; thành bại đều nhanh.',
    'Tài chính thăng trầm, có lúc phát mạnh; cần dự phòng cho giai đoạn khó.'],
  'Phá Quân': ['Phá Quân chủ phá cũ lập mới: dũng cảm, thích đổi mới, không chịu gò bó; dễ bốc đồng, thiếu kiên nhẫn.',
    'Tình cảm nhiều sóng gió, dễ thay đổi; cần sự bao dung từ cả hai phía.',
    'Hợp công việc khai phá, cải tổ, kỹ thuật, kinh doanh tự do; cần kiên trì để giữ thành quả.',
    'Tiền vào ra lớn, dễ hao tán; nên tích lũy tài sản cố định.'],
};

/** Phạm vi chủ quản của từng cung */
export const PALACE_AREA: Record<string, string> = {
  'Mệnh': 'bản thân và hướng đi chung',
  'Huynh Đệ': 'anh chị em, bạn bè thân',
  'Phu Thê': 'tình cảm, hôn nhân',
  'Tử Nữ': 'con cái, cấp dưới',
  'Tài Bạch': 'tiền bạc, thu nhập',
  'Tật Ách': 'sức khỏe, bệnh tật',
  'Thiên Di': 'đi xa, giao tiếp bên ngoài',
  'Nô Bộc': 'bạn bè, đối tác',
  'Quan Lộc': 'công việc, sự nghiệp',
  'Điền Trạch': 'nhà cửa, tài sản',
  'Phúc Đức': 'phúc phần, tinh thần',
  'Phụ Mẫu': 'cha mẹ, cấp trên, giấy tờ',
};

/** Ý nghĩa các sao lưu niên */
export const LUU_STAR_TEXT: Record<string, string> = {
  'Lưu Lộc': 'thêm nguồn thu, cơ hội kiếm tiền',
  'Lưu Dương': 'dễ va chạm, tranh chấp',
  'Lưu Đà': 'công việc chậm trễ, vướng mắc',
  'Lưu Mã': 'di chuyển, thay đổi',
  'Lưu Khôi': 'có quý nhân giúp đỡ',
  'Lưu Việt': 'có quý nhân giúp đỡ',
  'Lưu Xương': 'thuận lợi học hành, giấy tờ',
  'Lưu Khúc': 'thuận lợi giao tiếp, văn nghệ',
  'Lưu Loan': 'có duyên, tin vui tình cảm',
  'Lưu Hỷ': 'có chuyện vui, hỷ sự',
  'Niên Giải': 'hóa giải bớt rắc rối',
};

/** Các cung được luận (12 cung) và khía cạnh tương ứng, theo thứ tự hiển thị */
export const INTERPRET_PALACES: { name: string; aspect: keyof ChartInterpretation }[] = [
  { name: 'Mệnh', aspect: 'personality' },
  { name: 'Phu Thê', aspect: 'love' },
  { name: 'Quan Lộc', aspect: 'career' },
  { name: 'Tài Bạch', aspect: 'finance' },
  { name: 'Điền Trạch', aspect: 'finance' },
  { name: 'Phúc Đức', aspect: 'lifestyle' },
  { name: 'Tử Nữ', aspect: 'other' },
  { name: 'Thiên Di', aspect: 'other' },
  { name: 'Huynh Đệ', aspect: 'other' },
  { name: 'Tật Ách', aspect: 'other' },
  { name: 'Nô Bộc', aspect: 'other' },
  { name: 'Phụ Mẫu', aspect: 'other' },
];

/** Ý nghĩa Tứ Hóa lưu niên */
export const YEARLY_MUTAGEN_HINT: Record<string, string> = {
  'Lộc': 'thuận lợi, có lộc và cơ hội',
  'Quyền': 'tăng quyền lực, chủ động nhưng dễ va chạm',
  'Khoa': 'có danh tiếng, được quý nhân giúp đỡ',
  'Kỵ': 'trở ngại, thị phi; cần thận trọng',
};

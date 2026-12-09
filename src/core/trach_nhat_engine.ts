// ============================================================================
// trach_nhat_engine.ts — TRẠCH NHẬT (擇日): Tìm ngày đẹp theo việc cần làm
//
// Chấm điểm một ngày dựa trên:
//   1. Việc mục tiêu nằm trong Nghi (宜) / Kỵ (忌) — có trọng số theo tầm
//      quan trọng của từng việc.
//   2. Hoàng Đạo / Hắc Đạo.
//   3. 12 Trực.
//   4. 28 Sao (Nhị Thập Bát Tú).
//   5. Các bộ lọc người dùng: Rằm, cuối tuần, bắt buộc Hoàng Đạo.
//   6. Tuổi chủ tài khoản ('self' | 'none') và đối phương tạm thời cho mục Hôn nhân:
//      loại ngày Lục Xung với tuổi, ưu tiên ngày Lục Hợp / Tam Hợp; nếu đối phương
//      có giờ sinh Âm lịch (0..12) thì xét thêm sao Lưu Nhật tại cung Mệnh & Phu Thê.
//
// Đây là hệ chấm điểm tham khảo theo các tiêu chí phổ thông, KHÔNG thay thế
// việc xem ngày của thầy hoặc phong tục địa phương.
//
// Mã nguồn đã tách vào ./trach_nhat/ (types, constants, date_helpers, tuoi,
// partner, day_context, scoring, search). File này chỉ re-export để giữ
// nguyên đường import cũ.
// ============================================================================
export * from './trach_nhat/index';

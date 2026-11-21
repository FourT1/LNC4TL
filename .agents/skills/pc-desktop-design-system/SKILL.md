---
name: pc-desktop-design-system
description: >-
  Hệ thống thiết kế giao diện phần mềm PC nền tối cho Lưu Nhật Các (tổng hợp
  ui-ux-pro-max, Windows 11 Fluent Design và Linear/Obsidian Dark Mode): phân
  tầng 4 lớp bề mặt Obsidian, lưới 4px/8px, typography tiếng Việt với
  tabular-nums, kỷ luật màu nhấn Đông Phương Tĩnh Lặng (Obsidian & Warm Gold)
  và chống "AI slop".
---

# Hệ Thống Thiết Kế Giao Diện PC — Lưu Nhật Các (Obsidian & Warm Gold)

Kích hoạt skill này trước khi thiết kế hoặc chỉnh sửa bất kỳ thành phần giao diện PC nào trong `src/` (layout, thẻ, bảng dữ liệu, biểu mẫu, hộp thoại).

## 1. Kiến Trúc Bề Mặt 4 Tầng (Tonal Elevation — Chuẩn Linear / Obsidian)

Trong nền tối PC, tuyệt đối **không dùng nền đen thuần `#000000`** và **không phụ thuộc vào bóng đổ đậm**. Chiều sâu không gian được tạo bằng 4 cấp độ sắc độ từ tối đến sáng kèm viền hairline tinh tế.

Xem chi tiết thông số CSS biến, độ tương phản và bảng màu tại [tokens-and-surfaces.md](./references/tokens-and-surfaces.md).

1. **Tầng 0 — Canvas nền ứng dụng (`--surface-canvas`)**: `#090b10` (nền vùng làm việc chính, độ chói thấp để mắt nghỉ ngơi).
2. **Tầng 1 — Rail / Shell (`--surface-rail`)**: `#0e1118` (Sidebar điều hướng và `TopWorkspaceBar` cố định 52px, tách biệt khỏi canvas bằng đường viền hairline `1px`).
3. **Tầng 2 — Thẻ & Khung dữ liệu (`--surface-card`)**: `#131722` (thẻ `.card`, ô cung Tinh Bàn, khung biểu đồ; kèm `box-shadow: inset 0 1px 0 0 rgba(255,255,255,0.04)` tạo độ nổi viền trên).
4. **Tầng 3 — Thành phần nổi (`--surface-elevated`)**: `#191f2e` (Modal, Popover, Command Palette `Ctrl+K`, trạng thái hover/active rõ ràng).

## 2. Kỷ Luật Màu Nhấn (Đông Phương Tĩnh Lặng)

- **Vàng Hổ Phách (`#fbbf24` / `amber-400`)**: Màu nhấn thương hiệu chính cho Lưu Nhật Các — chỉ dành cho mục đang chọn (active tab), CTA chính và chỉ số mệnh lý trọng tâm.
- **Hồng Ngọc (`#fb7185` / `rose-400`)**: Dành cho yếu tố Duyên Phận / hồ sơ cặp đôi nhánh L.
- **Màu ngữ nghĩa (Semantic)**:
  - Xanh ngọc (`emerald-400`): Đại Cát, Thu nhập (`+`), giá tăng, kết nối trực tuyến.
  - Xanh dương (`sky-400`): Ngày Tốt, sao Lưu Nhật, thông tin bổ trợ.
  - Đỏ cảnh báo (`red-400` / `rose-400`): Hắc Đạo, Cần Tránh, Khoản Chi (`-`), cảnh báo.
- **Giới hạn mật độ màu**: Trên một màn hình không để quá 2 vùng phát sáng (`.glow-gold` / `.glow-rose`); phần còn lại giữ nền trung tính để thông tin chính tự nổi bật.

## 3. Lưới Khoảng Cách & Typography Tiếng Việt

- **Lưới chuẩn 4px / 8px**: Padding khung nội dung chính `p-5` (`20px`), khoảng cách giữa các thẻ `gap-4` (`16px`) hoặc `gap-5` (`20px`), tiêu đề rõ thứ bậc (`18px` font-bold tiêu đề trang → `14px` font-semibold tiêu đề thẻ → `13px/14px` nội dung → `11px` nhãn phụ).
- **Bảo vệ dấu tiếng Việt**: Mọi chuỗi có `.truncate` phải có khoảng đệm dọc (`padding-block: 0.08em;`) và `leading-normal` / `leading-relaxed` để không bao giờ bị cắt mất dấu huyền, sắc, hỏi, ngã, nặng ở mép trên hoặc mép dưới.
- **Số liệu thẳng hàng (`.num-tabular`)**: Bắt buộc áp dụng `font-variant-numeric: tabular-nums;` cho mọi con số biến đổi hoặc xếp cột: số tiền VND, phần trăm, số chỉ/lượng vàng, giá vàng trực tiếp, điểm Trạch Nhật/Duyên Phận, đếm ngược và ngày trên lịch.

## 4. Quy Tắc Chống "AI Slop"

- Cấm dải gradient tím-hồng vô nghĩa hoặc kính mờ (glassmorphism) chồng lên chữ khó đọc.
- Cấm nhồi nhiều huy hiệu (badge) và thẻ phụ lặp lại thông tin đã có trên `TopWorkspaceBar` (tên người đang lọc, thông báo, sao lưu).
- Cấm nút bấm chính dạng pill quá khổ chen giữa bố cục thẻ; ưu tiên thanh công cụ gọn (Header bar / Toolbar) thẳng hàng theo chiều ngang.

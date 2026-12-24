---
version: "0.4.0"
name: "Lưu Nhật Các"
description: "Hệ thống thiết kế của Lưu Nhật Các: giao diện Sáng, ưu tiên điện thoại Android."
colors:
  paper: "#f3ede0"
  paper-rail: "#ebe3d2"
  paper-sunk: "#e2d8c3"
  paper-card: "#fffdf8"
  ink: "#1e293b"
  ink-soft: "#475569"
  ink-mute-mobile: "#4d5a6d"
  ink-mute-desktop: "#64748b"
  line: "#d9cfbb"
  line-strong: "#b9ab8e"
  accent: "#8a5a1c"
  accent-hover: "#734a15"
  accent-fg-mobile: "#663e0c"
  accent-fg-desktop: "#7a4d14"
  accent-on: "#ffffff"
typography:
  sans: "Inter, Be Vietnam Pro, Segoe UI, Roboto, sans-serif"
  display: "Viaoda Libre, Be Vietnam Pro, Georgia, serif"
---

# Thiết kế giao diện Lưu Nhật Các

Tài liệu này mô tả giao diện **đang chạy**. Giá trị màu và chữ khai báo ở `tailwind.config.js` và `src/index.css`; hai tệp đó là nguồn đúng, tài liệu lệch thì sửa tài liệu.

- **Ưu tiên điện thoại** (dưới 768px, nhánh `max-md:`). Bản Windows (`md:` trở lên) tạm dừng phát triển: chỉ nhận sửa lỗi, giữ nguyên bố cục.
- **Một giao diện Sáng**: giấy dó, mực xanh đen, nâu đồng. Không có giao diện Tối.
- **Một chủ sở hữu**: không có màn nhiều thành viên, thu chi, giá vàng, so sánh cặp đôi (xem `docs/adr/`).

## 1. Nguyên tắc

1. **Kết luận trước, phân tích sau.** Màn nào cũng trả lời câu hỏi chính ngay phần đầu; phần giải thích thu gọn ở dưới.
2. **Một tín hiệu một nghĩa.** Màu nền ô lịch chỉ nói về điểm. Sự kiện và ngày lễ có dấu riêng.
3. **Một tên cho một thứ.** Mức của ngày luôn là một trong 4 nhãn ở mục 4. Màn tìm ngày tên là "Tìm Ngày Đẹp".
4. **Đọc được trước, đẹp sau.** Trống đồng, chim Lạc và linh vật là nền; không lót sau chữ.

## 2. Chuẩn trên điện thoại

| Hạng mục | Chuẩn |
| --- | --- |
| Nội dung | từ 14px |
| Chú thích, nhãn phụ | từ 12px |
| Ô ngày trên lịch, ô cung trên Tinh Bàn | từ 11px |
| Vùng bấm | từ 44×44px; biểu tượng nhỏ thì nới vùng chạm bằng `.tap-44` |
| Tương phản chữ | từ 4,5:1 |
| Độ đặc của thẻ | 80% (`--card-alpha`); Windows 47% |
| Nút nâu đặc (`.btn-primary`) | một nút mỗi màn; nút khác dùng `.btn-secondary` hoặc `.btn-primary.btn-quiet` (chỉ viền) |
| Ngày tháng | luôn `dd/mm/yyyy`; ô nhập dùng `shared/DateField.tsx` |
| Bề ngang | không tràn ở 320px |

Khi tăng cỡ chữ cho điện thoại, giữ nguyên lớp chữ của Windows và thêm `max-md:text-[14px]`. Không viết `text-sm md:text-xs`: lớp `md:text-*` đặt lại cả giãn dòng và làm lệch bản Windows.

Số dùng `.num-tabular`. Chữ cắt ngắn bằng `truncate` cần `py-[0.08em]` để không mất dấu tiếng Việt.

## 3. Màu

| Vai trò | Lớp Tailwind | Giá trị |
| --- | --- | --- |
| Nền trang | `paper` | `#f3ede0` |
| Thanh trên, thanh tab, bảng trượt | `paper-rail` | `#ebe3d2` |
| Ô nhập, rãnh | `paper-sunk` | `#e2d8c3` |
| Thẻ | `paper-card` | `#fffdf8` |
| Chữ chính, chữ phụ | `ink`, `ink-soft` | `#1e293b`, `#475569` |
| Chữ mờ | `ink-mute` | `#4d5a6d` (điện thoại), `#64748b` (Windows) |
| Nút chính, viền nhấn | `accent` | `#8a5a1c` |
| Chữ nhấn | `accent-fg` | `#663e0c` (điện thoại), `#7a4d14` (Windows) |
| Đường kẻ | `line`, `line-strong` | `#d9cfbb`, `#b9ab8e` |

Trên điện thoại, `text-sky-700`, `text-emerald-700`, `text-red-700`, `text-rose-700`, `text-purple-700` tự đậm thêm một bậc để đạt tương phản (khai báo ở `src/index.css`). Màn Lịch là ngoại lệ, xem mục 5.

## 4. Mức của ngày

Nhãn nằm ở `src/core/day_labels.ts`, dùng cho mọi màn. Không đặt thêm bộ nhãn khác.

| Nhãn | Ô lịch | Điểm ngày (Hôm Nay, Lịch) | Độ hợp với việc (Tìm Ngày Đẹp) |
| --- | --- | --- | --- |
| **Đại Cát** | nền xanh lá nhạt | từ 80 | từ 80 |
| **Tốt** | nền xanh dương nhạt | 60–79 | 65–79 |
| **Bình Thường** | nền be nhạt | 40–59 | 32–64 |
| **Cần Tránh** | nền đỏ nhạt | dưới 40 | dưới 32 (không bao giờ nằm trong kết quả) |

Hai thang điểm khác nhau vì trả lời hai câu hỏi khác nhau. Vì vậy thẻ của Tìm Ngày Đẹp ghi rõ "Độ hợp với việc" và kèm dòng "Điểm chung của ngày".

Ngày có sự kiện có **nền hồng và chấm đỏ**, ngày lễ có **nền tím**; hai nền này thay cho màu theo điểm. **Viền nâu** là ngày đang chọn, ngày âm màu nâu là Mùng 1 và Rằm.

## 5. Các màn trên điện thoại

Thanh dưới có 4 tab: **Hôm Nay, Lịch, Tinh Bàn, Hồ Sơ**. Thanh trên chỉ có biểu tượng app và tên màn.

### Hôm Nay (`views/HomNayView.tsx`), màn mở đầu
Thứ tự: thanh ngày, thẻ kết luận (điểm, nhãn, câu khuyên, yếu tố ảnh hưởng nhiều nhất, Nên / Tránh tối đa 4 việc mỗi dòng), một dòng thời tiết, sự kiện và ngày lễ 7 ngày tới, ghi chú, phần phân tích thu gọn.
- Vuốt ngang để đổi ngày. Xem ngày khác thì thanh trên hiện ngày đó và nút "Về hôm nay"; bấm tab Hôm Nay luôn về hôm nay.
- Thiếu giờ sinh vẫn xem được, kèm lời mời hoàn thiện hồ sơ.

### Lịch (`views/Tab3_FengShuiCalendar.tsx`)
Giữ giao diện của bản 0.3.1 theo lựa chọn của người dùng (bản 0.4.1). Lưới tháng, chú thích 6 mục, rồi các thẻ Chi tiết ngày, Sự kiện cá nhân và Ngày lễ (`calendar/CalendarDayDetailSidebar.tsx`, dùng chung với Windows).
- Lớp `.cal-classic` bao lưới và các thẻ: giữ thẻ trong 47%, nút màu nhạt và màu chữ gốc, nên các quy tắc cỡ chữ, tương phản và "một nút nâu đặc" không áp dụng ở đây. Vùng chạm vẫn từ 44px (`.tap-44`).
- Linh vật của ngày lót nền thẻ Chi tiết ngày (`theme/DayMascotCardLayer.tsx`).
- Nút "Xem Chi tiết Nhật Vận" mở màn Hôm Nay của ngày đang chọn.

### Tìm Ngày Đẹp (`trach-nhat/SearchMobileView.tsx`)
Hàng việc vuốt ngang ở trên, vào thẳng kết quả. Chạm một việc là chuyển hẳn sang việc đó. Các điều kiện khác, kể cả chọn nhiều việc cùng lúc, nằm trong bảng trượt "Bộ lọc" và có hiệu lực ngay.

### Tinh Bàn (`views/Tab4_FullChart.tsx`)
Lưới 4×4 truyền thống, Thiên Bàn ở giữa 2×2, chi tiết cung đang chọn ở dưới. Không vẽ vòng tròn hoàng đạo phương Tây, không tách 12 cung thành danh sách.

### Hồ Sơ (`account/AccountSettingsContent.tsx`)
Hồ sơ, mật khẩu, giao diện; quản trị có thêm AI, Supabase và sao lưu dữ liệu.

## 6. Mẫu dùng chung

- **Thẻ:** `.card max-md:rounded-[16px] max-md:p-4`.
- **Bảng trượt từ dưới lên:** `shared/ModalShell.tsx` với `mobileVariant="sheet"`, có nút đóng 44px ở đầu bảng.
- **Mục thu gọn:** `daily/FoldRow.tsx`.
- **Linh vật của ngày (Hôm Nay):** `theme/DayMascotCorner.tsx` ở góc phải trên của thẻ; khối chữ bên cạnh chừa lề `DAY_MASCOT_CORNER_PAD`.
- **Biểu tượng:** Lucide, nét 1.5. Nút chỉ có biểu tượng phải có `aria-label`.
- **Chuyển động:** tôn trọng `prefers-reduced-motion`.

## 7. Thương hiệu

Giữ biểu tượng hiện có (`shared/BrandEmblem.tsx`): nền tối bo góc, trăng khuyết và 3 ngôi sao màu vàng chuyển san hô, đi cùng chữ "Lưu Nhật Các". Không thay bằng ấn triện đỏ hay hoa sen.

## 8. Windows

Thanh bên trái 2 mục (Lịch Tử Vi AI, Tinh Bàn), mở vào Lịch, có pop-up Chào Ngày Mới, chuông và nút Sao lưu ở thanh trên. Mở một ngày vào "Chi tiết Nhật Vận" (`views/Tab1_DailyDashboard.tsx`). Dùng chung với điện thoại: nhãn ở mục 4, màu ô lịch và tên "Tìm Ngày Đẹp".

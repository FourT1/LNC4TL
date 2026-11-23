---
name: pc-desktop-ergonomics
description: >-
  Quy chuẩn công thái học phần mềm PC (Linear, Raycast, Obsidian, Tauri Desktop):
  Sidebar thu gọn (Ctrl+B), thanh công cụ ngữ cảnh cố định phía trên
  (TopWorkspaceBar), Command Palette (Ctrl+K), phím tắt toàn cục (Alt+1..4),
  điều hướng Tổng thể -> Chi tiết (Hub -> Detail Drilldown) và Progressive Disclosure.
---

# Quy Chuẩn Công Thái Học Giao Diện Phần Mềm PC (Desktop Ergonomics)

Áp dụng skill này khi sắp xếp vị trí chức năng, thanh điều hướng, phím tắt và luồng thao tác trên màn hình desktop (`1024×700` trở lên).

## 1. Kiến Trúc Khung Ứng Dụng 2 Vùng + Thanh Ngữ Cảnh

```text
+---------------+---------------------------------------------------------------+
| Sidebar       | TopWorkspaceBar (52px cố định)                                |
| Thu gọn được  | [Tên Tab + Điều hướng ngày] [🔍 Ctrl+K] [Thành viên] [🔔] [💾]|
| 232px <-> 68px+---------------------------------------------------------------+
| • Cụm 1       | Vùng làm việc chính (p-5, max-w-7xl hoặc toàn chiều rộng)     |
|   Mệnh Lý     | • Bố cục 2-3 cột tận dụng màn hình ngang PC                   |
| • Cụm 2       | • Thông tin chính hiện trước, thiết lập phụ ẩn trong Popover  |
|   Tài Chính   |                                                               |
| [Tài khoản]   |                                                               |
+---------------+---------------------------------------------------------------+
```

## 2. Quy Tắc Vị Trí Chức Năng (Information Architecture)

1. **Sidebar trái chỉ làm 2 việc**:
   - Điều hướng giữa 4 phân hệ chính theo luồng Tổng thể → Chi tiết:
     - **Mệnh Lý & Lịch Pháp**: `1. Lịch & Trạch Nhật` (`Alt+1`: Tổng quan tháng `Lịch Trạch Cát` → bấm đúp ô ngày / CTA vào chi tiết `Trạch Nhật`) → `2. Tinh Bàn & Duyên Phận` (`Alt+2`: Tổng thể `Tinh Bàn 12 Cung` → nút ngữ cảnh `Nhân duyên` tại Cung Phu Thê sang `Duyên Phận`).
     - **Tài Chính & Tích Sản**: `3. Chi Tiêu` (`Alt+3`, kèm Kho Vàng chung) → `4. Giá Vàng` (`Alt+4`, tách riêng để mở rộng chuyên sâu).
   - Thẻ **Tài khoản & Gia đình** + số phiên bản ở chân Sidebar.
   - Hỗ trợ thu gọn về `68px` (`Ctrl+B` hoặc nút ở đầu Sidebar) để nhường diện tích cho bảng Tinh Bàn 4×4 hoặc Biểu đồ Vàng.
2. **TopWorkspaceBar (52px) giữ các điều khiển dùng chung & Breadcrumb**:
   - **Breadcrumb ngữ cảnh**: Khi đang ở màn hình chi tiết (`Lịch Trạch Cát › Trạch Nhật` hoặc `Tinh Bàn Tử Vi › Duyên Phận`), cho phép bấm trực tiếp vào tên phân hệ cha để quay lại tổng quan.
   - **Ngữ cảnh ngày**: Ngày Dương/Âm hiện tại và nút lùi/tiến/Về hôm nay đồng bộ toàn cục.
   - **Lệnh nhanh (`Ctrl+K`)**: Lối vào Command Palette kiểu Raycast/Linear, nhảy thẳng cả phân hệ tổng thể lẫn chức năng chi tiết.
   - **Bộ lọc Thành viên (`Hiển thị cho`)**: Dạng Segmented Pill ngay trên vùng dữ liệu để chuyển nhanh 1 người hoặc cả gia đình (không giấu dưới đáy Sidebar).
   - **Thông báo & Sao lưu SQLite**: Nút chuông (có chấm đếm sự kiện sắp tới) và Popover Sao lưu Xuất/Nhập `.db` (Progressive Disclosure).

## 3. Tương Tác Bàn Phím, Drilldown & Tốc Độ Phản Hồi

- `Ctrl+K` / `Cmd+K`: Mở Command Palette bất kỳ lúc nào (kể cả khi đang đứng ở bất kỳ tab nào).
- `Ctrl+B` / `Cmd+B`: Thu gọn / mở rộng Sidebar; lưu trạng thái vào `localStorage`.
- `Alt+1` đến `Alt+4`: Nhảy trực tiếp tới 4 phân hệ theo thứ tự trên Sidebar; bấm lại phân hệ đang mở khi ở màn hình chi tiết sẽ quay về tổng quan (bỏ qua khi con trỏ đang nhập liệu trong `input` / `textarea` / `select`).
- **Drilldown tự nhiên**: Double-click trên ô ngày Lịch Trạch Cát để vào Trạch Nhật; nút ngữ cảnh `Nhân duyên` (`e.stopPropagation()`) ngay trên Cung Phu Thê để đối chiếu cặp đôi.
- `Esc`: Đóng Command Palette, Popover hoặc Modal đang mở.
- Chuyển động UI desktop phải gọn và dứt khoát (`150ms–200ms`), không gây cảm giác chậm chạp.

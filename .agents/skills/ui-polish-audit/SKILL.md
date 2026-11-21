---
name: ui-polish-audit
description: >-
  Quy trình kiểm duyệt giao diện PC 3 bước (Critique -> Anti-Slop -> Polish &
  Accessibility, tổng hợp từ Impeccable và frontend-design) thực hiện trước
  khi đóng gói ứng dụng Lưu Nhật Các trên Windows.
---

# Quy Trình Kiểm Duyệt & Tinh Chỉnh Giao Diện PC (`ui-polish-audit`)

Thực hiện đủ 3 vòng rà soát sau khi chỉnh sửa component/view và trước khi chạy `scripts\build-app.ps1`.

## Vòng 1 — Critique (Phân Tích Bố Cục & Vị Trí Chức Năng)

- [ ] **Không trùng lặp thông tin**: Không lặp lại bộ lọc thành viên, badge máy/tài khoản hay nút cài đặt vốn đã có trên `TopWorkspaceBar` và `Sidebar`.
- [ ] **Phân cấp thị giác 3 giây**: Khi mở bất kỳ tab nào trong 6 tab, mắt phải nhận ra ngay 1 nội dung trọng tâm chính (Điểm ngày / Lịch tháng / Tinh bàn 12 cung / Điểm tương hợp / 3 thẻ KPI thu chi / Bảng & Biểu đồ Giá Vàng).
- [ ] **Progressive Disclosure**: Cấu hình đồng bộ Cloud, Xuất/Nhập DB, chỉnh sửa mẫu không chiếm diện tích bề mặt chính khi người dùng không bấm mở.

## Vòng 2 — Anti-Slop & Đồng Nhất Hệ Token

- [ ] Toàn bộ thẻ dùng đúng tầng bề mặt Obsidian (`--surface-rail` `#0e1118`, `--surface-card` `#131722`, `--surface-elevated` `#191f2e`), không lẫn màu nền lệch tông.
- [ ] Toàn bộ số tiền VND, phần trăm, chỉ/lượng vàng, điểm số và ngày trên lưới lịch gắn `.num-tabular`.
- [ ] Khoảng cách đồng bộ theo bội số `4px` (`gap-3`, `gap-4`, `gap-5`, `p-5`).

## Vòng 3 — Polish, Tiếng Việt & Accessibility PC

- [ ] **Dấu tiếng Việt nguyên vẹn**: Mọi tiêu đề/tên người dùng `.truncate` không bị mất dấu ở rìa trên/dưới.
- [ ] **Trạng thái tương tác đầy đủ**: Mọi nút bấm, ô lịch, thẻ giá vàng đều có `:hover`, trạng thái đang chọn rõ ràng và `.focus-ring` khi dùng phím `Tab`.
- [ ] **Co giãn cửa sổ**: Kiểm tra tốt ở cả cửa sổ tối thiểu `1024×700`, mặc định `1280×820` và toàn màn hình khi Sidebar mở (`232px`) lẫn thu gọn (`68px`), không xuất hiện thanh cuộn ngang ngoài ý muốn (`overflow-x-hidden`).
- [ ] **Xác minh kỹ thuật**: `npx tsc --noEmit -p tsconfig.json` đạt **0 lỗi**, `npm run build` và `scripts\build-app.ps1` chạy thành công.

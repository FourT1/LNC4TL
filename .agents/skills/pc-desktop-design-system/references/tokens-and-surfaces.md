# Tham Chiếu Design Tokens & Bề Mặt Obsidian (LNC4TL PC)

Tài liệu tham chiếu cho skill [pc-desktop-design-system](../SKILL.md).

## 1. Biến CSS Cốt Lõi (`src/index.css` `:root`)

| Biến CSS | Giá trị | Vai trò sử dụng |
| :--- | :--- | :--- |
| `--surface-canvas` | `#090b10` | Nền toàn ứng dụng & vùng cuộn nội dung chính |
| `--surface-rail` | `#0e1118` | Nền Sidebar & TopWorkspaceBar cố định phía trên |
| `--surface-card` | `#131722` | Nền thẻ `.card`, khung lịch, khung biểu đồ |
| `--surface-elevated` | `#191f2e` | Nền Modal, Command Palette, Popover, nút nổi |
| `--border-hairline` | `rgba(148, 163, 184, 0.14)` | Đường phân cách 1px giữa rail, thanh công cụ và thẻ |
| `--color-gold` | `#fbbf24` | Màu nhấn chính (Active Tab, CTA chính, Đại Cát/Tiên Thiên) |
| `--color-rose` | `#fb7185` | Màu nhấn cặp đôi (Duyên Phận, hồ sơ nhánh L) |

## 2. Độ Tương Phản WCAG AA Tối Thiểu

- Văn bản chính trên `--surface-card` (`#131722`): tối thiểu `text-slate-100` (`#f1f5f9`) hoặc `text-slate-200` (`#e2e8f0`) — độ tương phản > 12:1.
- Văn bản phụ / mô tả: dùng `text-slate-400` (`#94a3b8`) — đạt ngưỡng > 5.8:1 trên `#131722`.
- **Tránh lạm dụng `text-slate-600`** cho chữ đọc được trên nền `#131722` hoặc `#090b10` (chỉ dùng cho dấu chấm ngăn cách hoặc đường kẻ).

## 3. Tiện Ích Bắt Buộc Trong `@layer components`

- `.card`: Bề mặt `#131722/90`, viền `slate-700/40`, bo góc `rounded-xl`, `p-5`, đường highlight đỉnh `inset 0 1px 0 0 rgba(255,255,255,0.04)`.
- `.card-subtle`: Bề mặt `#0e1118/80`, viền `slate-800/80`, dùng cho khối phụ lồng bên trong `.card`.
- `.num-tabular`: `font-variant-numeric: tabular-nums;` — áp dụng cho toàn bộ VND, % thay đổi, chỉ vàng, điểm số.
- `.kbd-chip`: Phím tắt nhỏ (`Ctrl K`, `Alt+1..6`, `Ctrl+B`), chữ `font-mono text-[10px]`.
- `.focus-ring`: Viền tiêu điểm bàn phím `ring-2 ring-amber-400/60` theo chuẩn truy cập PC.

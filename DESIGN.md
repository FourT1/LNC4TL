---
version: "alpha"
name: "Luu Nhat Cac — Oriental Observatory"
description: "Cross-platform Desktop (1440x900) and Mobile (390x844) design system for Luu Nhat Cac, fusing Vietnamese Oriental aesthetics with precision calendar and Tu Vi astrology ergonomics."
colors:
  background: "#171F1B"
  surface: "#222D25"
  surface-raised: "#2A372E"
  surface-tint: "#2E392B"
  primary: "#D8A34D"
  on-primary: "#101010"
  accent: "#8DB29A"
  text-main: "#F3EADC"
  text-muted: "#B8B2A6"
  border: "#3D4E43"
  border-strong: "#6E8274"
  good: "#91D3A7"
  sky: "#7CC4FA"
  neutral-status: "#9AA89F"
  caution: "#F4C47C"
  danger: "#FFAAA6"
  event-rose: "#F6A6B8"
  holiday-lotus: "#D0AEF5"
typography:
  display:
    fontFamily: "Noto Serif, Georgia, serif"
    fontSize: "64px"
    fontWeight: "600"
    lineHeight: "1.05"
    letterSpacing: "-0.06em"
  h1:
    fontFamily: "Noto Serif, Georgia, serif"
    fontSize: "30px"
    fontWeight: "600"
    lineHeight: "1.25"
    letterSpacing: "-0.03em"
  h2:
    fontFamily: "Noto Serif, Georgia, serif"
    fontSize: "21px"
    fontWeight: "600"
    lineHeight: "1.32"
    letterSpacing: "-0.02em"
  h3:
    fontFamily: "Be Vietnam Pro, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: "600"
    lineHeight: "1.45"
  body:
    fontFamily: "Be Vietnam Pro, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: "400"
    lineHeight: "1.55"
  label:
    fontFamily: "Be Vietnam Pro, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: "600"
    lineHeight: "1.4"
  caption:
    fontFamily: "Be Vietnam Pro, system-ui, sans-serif"
    fontSize: "11.5px"
    fontWeight: "500"
    lineHeight: "1.35"
rounded:
  xs: "8px"
  sm: "10px"
  md: "12px"
  lg: "18px"
  xl: "20px"
  sheet: "24px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  2xl: "24px"
  3xl: "32px"
  4xl: "40px"
components:
  button-primary:
    background: "{colors.primary}"
    color: "{colors.on-primary}"
    borderColor: "{colors.primary}"
    borderRadius: "{rounded.md}"
    paddingX: "{spacing.lg}"
    paddingY: "{spacing.md}"
    gap: "{spacing.sm}"
    minHeight: "44px"
    fontWeight: "600"
  button-secondary:
    background: "{colors.surface-raised}"
    color: "{colors.text-main}"
    borderColor: "{colors.border}"
    borderRadius: "{rounded.md}"
    paddingX: "{spacing.lg}"
    paddingY: "{spacing.md}"
    gap: "{spacing.sm}"
    minHeight: "44px"
    fontWeight: "500"
  card:
    background: "{colors.surface}"
    color: "{colors.text-main}"
    borderColor: "{colors.border}"
    borderRadius: "{rounded.xl}"
    padding: "{spacing.xl}"
    gap: "{spacing.md}"
  day-cell:
    background: "{colors.surface}"
    selectedBackground: "{colors.primary}"
    selectedColor: "{colors.on-primary}"
    color: "{colors.text-main}"
    mutedColor: "{colors.text-muted}"
    borderColor: "{colors.border}"
    activeRingColor: "{colors.primary}"
    borderRadius: "{rounded.sm}"
    padding: "{spacing.sm}"
    minHeight: "66px"
  input:
    background: "{colors.background}"
    color: "{colors.text-main}"
    placeholderColor: "{colors.text-muted}"
    borderColor: "{colors.border}"
    focusBorderColor: "{colors.primary}"
    borderRadius: "{rounded.xs}"
    paddingX: "{spacing.md}"
    paddingY: "{spacing.sm}"
    minHeight: "44px"
---

## Overview

**Lưu Nhật Các (LNC4TL)** embodies a **Quiet Oriental Observatory** (*Đài Thiên Văn Đông Phương Tĩnh Lặng*) design language for a single-owner personal Lunar-Solar Calendar (*Lịch Vạn Niên*), Personalized Day Selection (*Trạch Nhật Cá Nhân*), 12-Palace Tử Vi Astrology (*Tinh Bàn 12 Cung*), and *Đại Sư Tử Vi AI*. The interface pairs calm, matte Vietnamese lacquered-ink surfaces and warm gold accents with modern PC and mobile software ergonomics—strictly prioritizing legibility, data precision, and tranquil daily reflection over ornamental clutter.

- **Cross-Platform Parity**: One unified design token system and authentic Vietnamese copy governing both the **Desktop Tauri App (`1440×900`, min `1024×700`)** and the **Mobile Companion (`390×844`, min `320×568`)**.
- **Dual Appearance System**: Defaults to Dark Mode **Mặc Sơn & Vàng Kim** (inspired by *Dần · Sơn Lâm* in `linh-vat.json`), paired with a complete WCAG AA Light Mode counterpart **Giấy Dó & Chu Sa** (inspired by *Sửu · Đồng Nội*).
- **Brand Logo Rule (Non-Negotiable)**: MUST preserve the application's existing emblem (`src-tauri/icons/128x128@2x.png`): a dark `#090B10` rounded squircle enclosing a crescent moon forming a celestial ring with 3 stars rendered in an Amber Gold (`#FBBF24`) to Sunset Coral/Rose (`#FB7185`) gradient, paired with the `Lưu Nhật Các` wordmark (subtitles: `Không gian cá nhân` in Sidebar; `Tử Vi Đẩu Số • Lịch Vạn Niên Cá Nhân` on Auth screens). **Strictly forbid** replacing this logo with a red Chinese seal `日` or lotus seal emblem.
- **Canonical Reference Visual State**: Unless designing an authentication flow, every screen renders as a signed-in **Admin** with a complete natal profile (*Nguyễn Minh Quân*, Canh Ngọ 1990, sinh 15/08/1990 Giờ Tỵ 09:45, Hỏa Lục Cục, Mệnh Tử Vi – Thiên Phủ, Thân cư Quan Lộc) anchored on reference date *Thứ Sáu, 15/05/2026 — 29 Tháng Ba Âm lịch, Ngày Mậu Tuất, Trực Thành, Sao Bích, Hoàng Đạo, 91/100 Đại Cát*.

## Colors

All foreground-to-background text combinations across both Dark Mode and Light Mode strictly satisfy **WCAG AA (`>= 4.5:1`)**.

### Default Dark Mode — Mặc Sơn & Vàng Kim (Inspired by *Dần · Sơn Lâm*)

The Dark Mode surface architecture uses 4 matte forest-obsidian tiers to separate hierarchy without heavy shadows:

| Token | Hex | Role & Surface Tier | Verified Contrast |
| --- | --- | --- | --- |
| `background` | `#171F1B` | Tier 0 — App canvas & recessed input wells | Base (`#F3EADC` 14.11:1, `#B8B2A6` 7.98:1) |
| `surface` | `#222D25` | Tier 1 — Sidebar, TopWorkspaceBar, primary cards, calendar frame | Base (`#F3EADC` 11.98:1, `#B8B2A6` 6.77:1) |
| `surface-raised` | `#2A372E` | Tier 2 — Modals, popovers, secondary buttons, nested detail blocks | Base (`#F3EADC` 10.46:1, `#B8B2A6` 5.91:1) |
| `surface-tint` | `#2E392B` | Tier 3 — Bloc-style `.day-head` split header, active hover fills | Base (`#F3EADC` 10.14:1, `#B8B2A6` 5.73:1) |
| `primary` | `#D8A34D` | Warm gold CTA fill, active nav accent edge, bloc top rule, Mệnh highlights | 6.30:1 on `#222D25` |
| `on-primary` | `#101010` | Ink text/icons on `primary` gold surfaces | 8.40:1 on `#D8A34D` |
| `accent` | `#8DB29A` | Quiet jade botanical secondary highlight & decorative motif stroke | 6.10:1 on `#222D25` |
| `text-main` | `#F3EADC` | Primary warm parchment-ivory typography | 11.98:1 on `#222D25` |
| `text-muted` | `#B8B2A6` | Secondary labels, lunar captions, hints, metadata | 6.77:1 on `#222D25` |
| `border` | `#3D4E43` | `1px` hairline dividers, card rims, grid cell frames | Structural hairline |
| `border-strong` | `#6E8274` | Hover outlines, focused controls, prominent panel separators | Interactive edge |
| `good` | `#91D3A7` | Đại Cát, Hoàng Đạo, Nghi, Miếu brightness, Hóa Lộc, Lục Hợp | 8.22:1 on `#222D25` |
| `sky` | `#7CC4FA` | Tốt, Lưu Nhật overlay, Sao badge, Vượng brightness, Hóa Khoa, Tam Hợp | 7.57:1 on `#222D25` |
| `neutral-status` | `#9AA89F` | Bình Thường day state, Bình brightness, neutral tags | 5.77:1 on `#222D25` |
| `caution` | `#F4C47C` | Cần Tránh advisory, Hóa Kỵ, Đắc brightness, weather warnings | 8.87:1 on `#222D25` |
| `danger` | `#FFAAA6` | Hắc Đạo, Kỵ, Hãm brightness, Hóa Quyền, Lục Xung / destructive actions | 7.86:1 on `#222D25` |
| `event-rose` | `#F6A6B8` | Sự kiện cá nhân (Hồng Golden paired with `#D8A34D`) | 7.53:1 on `#222D25` |
| `holiday-lotus` | `#D0AEF5` | Ngày lễ Việt Nam (Lotus purple semantic accent) | 7.52:1 on `#222D25` |

### Light Mode Counterpart — Giấy Dó & Chu Sa

Switching to Light Mode preserves 100% identical layout, radii, and elevation hierarchy while remapping all surfaces to warm handmade *Giấy Dó* paper and deep vermilion-chestnut ink:

| Token | Hex | Role | Verified Contrast |
| --- | --- | --- | --- |
| `background` | `#F4EFE4` | Tier 0 — Warm Giấy Dó app canvas | Base (`#382D22` 11.69:1, `#635344` 6.42:1) |
| `surface` | `#FFF9ED` | Tier 1 — Sidebar, TopWorkspaceBar, primary cards | Base (`#382D22` 12.78:1, `#635344` 7.02:1) |
| `surface-raised` | `#FFFFFF` | Tier 2 — Elevated modals, popovers, secondary controls | Base (`#382D22` 13.40:1, `#635344` 7.37:1) |
| `surface-tint` | `#EFE5D2` | Tier 3 — Bloc-style `.day-head` tinted header & subtle highlights | Base (`#382D22` 10.73:1, `#635344` 5.90:1) |
| `primary` | `#80512F` | Warm Chu Sa-chestnut CTA fill, active nav accent edge, bloc top rule | 6.39:1 on `#FFF9ED` |
| `on-primary` | `#FFFFFF` | Crisp white text/icons on `primary` | 6.70:1 on `#80512F` |
| `text-main` | `#382D22` | Primary roasted-ink typography | 12.78:1 on `#FFF9ED` |
| `text-muted` | `#635344` | Secondary metadata, lunar dates, subtitles | 7.02:1 on `#FFF9ED` |
| `border` | `#D8CEBE` | `1px` paper hairline dividers & card rims | Structural hairline |
| `good` | `#276B45` | Đại Cát, Hoàng Đạo, Nghi, Miếu, Hóa Lộc | 6.11:1 on `#FFF9ED` |
| `sky` | `#1D5E8A` | Tốt, Lưu Nhật overlay, Sao badge, Vượng, Hóa Khoa | 6.63:1 on `#FFF9ED` |
| `caution` | `#855419` | Cần Tránh advisory, Hóa Kỵ, Đắc | 6.11:1 on `#FFF9ED` |
| `danger` | `#A33735` | Hắc Đạo, Kỵ, Hãm, Hóa Quyền, destructive | 6.35:1 on `#FFF9ED` |
| `event-rose` | `#9E3654` | Sự kiện cá nhân (Hồng Golden paired with `#80512F`) | 6.44:1 on `#FFF9ED` |
| `holiday-lotus` | `#683B96` | Ngày lễ Việt Nam (Lotus purple) | 7.54:1 on `#FFF9ED` |

### 6-State Calendar Cell Semantic Mapping

Calendar day cells follow a strict visual priority hierarchy matching `Tab3_FengShuiCalendar.tsx`: **Sự kiện cá nhân > Ngày lễ Việt Nam > Điểm Trạch Cát (Đại Cát / Tốt / Bình Thường / Cần Tránh)**:

1. **Sự kiện cá nhân (Hồng Golden)**: `#F6A6B8` + `#D8A34D` subtle tint & rim (Light: `#9E3654` + `#80512F`), plus an `8px` top-right Rose-Gold dot.
2. **Ngày lễ Việt Nam**: `#D0AEF5` lotus tint & border (Light: `#683B96`).
3. **Đại Cát (`excellent`)**: `#91D3A7` jade-emerald tint & border (Light: `#276B45`).
4. **Tốt (`good`)**: `#7CC4FA` celestial-sky tint & border (Light: `#1D5E8A`).
5. **Bình Thường (`neutral`)**: `#9AA89F` muted slate-sage border on `surface` (Light: `#635344`).
6. **Cần Tránh (`caution`)**: `#F4C47C` / `#FFAAA6` muted crimson-amber tint & border (Light: `#855419` / `#A33735`).

### 12 Địa Chi Linh Vật Reference Palettes (from `linh-vat.json`)

These 12 palettes power optional user-selectable theme presets and subtle Zodiac mascot motifs inside the bloc `.day-head` slot. They are **never** rendered as monthly artwork or palette credit footers in the Sidebar or bottom of screens.

| ID | Tên Linh Vật | Mode | Motif | Background | Surface | Text | Primary | Accent | On-Primary | Mô tả |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ty` | Tý · Ngân Nguyệt | Light | `mouse` | `#F0F3F5` | `#FFFFFF` | `#23374A` | `#42647B` | `#A87943` | `#FFFFFF` | Chuột ngọc dưới trăng, nét bạc thanh mảnh |
| `suu` | Sửu · Đồng Nội | Light | `buffalo` | `#F4EFE4` | `#FFF9ED` | `#382D22` | `#80512F` | `#B88A40` | `#FFFFFF` | Trâu, đồng lúa và chất liệu giấy dó |
| `dan` | Dần · Sơn Lâm *(Default)* | Dark | `tiger` | `#171F1B` | `#222D25` | `#F3EADC` | `#D8A34D` | `#8DB29A` | `#101010` | Hổ cách điệu, vằn rừng và nền xanh đen |
| `mao` | Mão · Miêu Liên | Light | `cat` | `#FFF0F0` | `#FFF9F8` | `#492E3D` | `#A24D70` | `#A97742` | `#FFFFFF` | Mèo Việt Nam, hoa sen và sắc hồng phấn |
| `thin` | Thìn · Long Vân | Dark | `dragon` | `#142B30` | `#1C3B40` | `#F6EAD0` | `#E3BE70` | `#6DBCB2` | `#101010` | Rồng mây, viền kim tuyến cổ điển |
| `tyj` | Tỵ · Huyền Ngọc | Dark | `snake` | `#162720` | `#20372D` | `#EAF3E7` | `#A6D0A7` | `#D0A965` | `#101010` | Rắn uốn chữ S, ngọc lục bảo |
| `ngo` | Ngọ · Xích Mã | Light | `horse` | `#FFF2E4` | `#FFFAF3` | `#582C23` | `#AC4635` | `#A77534` | `#FFFFFF` | Ngựa phi, mặt trời và nét son |
| `mui` | Mùi · Vân Thảo | Light | `goat` | `#F1F3E9` | `#FBFCF5` | `#344536` | `#53794B` | `#A07742` | `#FFFFFF` | Dê núi, cỏ mềm và xanh sage |
| `than` | Thân · Kim Hầu | Light | `monkey` | `#FFF1D9` | `#FFFBF2` | `#493321` | `#926020` | `#B04E37` | `#FFFFFF` | Khỉ, cành đào, họa tiết vàng hổ phách |
| `dau` | Dậu · Bình Minh | Light | `rooster` | `#FFF0E9` | `#FFF9F5` | `#552B32` | `#AF4055` | `#986A2A` | `#FFFFFF` | Gà trống, bình minh đỏ cam |
| `tuat` | Tuất · An Gia | Light | `dog` | `#EBF0F7` | `#FBFCFF` | `#253B59` | `#3C6294` | `#A8744D` | `#FFFFFF` | Chó, mái nhà và chòm sao bảo hộ |
| `hoi` | Hợi · Phúc Viên | Light | `pig` | `#F7EDF6` | `#FFFAFF` | `#4D3453` | `#8B558E` | `#A9783F` | `#FFFFFF` | Heo dân gian, đồng tiền và hoa phúc |

*(Shared semantic statuses across Light presets: `good: #276B45`, `caution: #855419`, `danger: #A33735`; across Dark presets: `good: #91D3A7`, `caution: #F4C47C`, `danger: #FFAAA6`.)*

## Typography

### Typeface Role Split

- **`Noto Serif, Georgia, serif` (Editorial & Ceremonial Focal Points)**: Reserved for the oversized bloc-calendar solar day (`display`, `64px / 600 / 1.05 / -0.06em`), month and screen headings (`h1`, `30px / 600 / 1.25 / -0.03em`), card/section headers and the Thiên Bàn owner name (`h2`, `21px / 600 / 1.32 / -0.02em`), and the `Lưu Nhật Các` brand wordmark.
- **`Be Vietnam Pro, system-ui, sans-serif` (Precision Vietnamese UI & Astrology Data)**: Engineered for Vietnamese diacritics across sub-headings (`h3`, `16px / 600 / 1.45`), body & Đại Sư AI readings (`body`, `15px / 400 / 1.55`), controls, badges, and buttons (`label`, `13px / 600 / 1.4`), and lunar sub-labels or compact palace captions (`caption`, `11.5px / 500 / 1.35`).

### Numeric Precision & Vietnamese Diacritic Safety

- **Mandatory `tabular-nums` (`font-variant-numeric: tabular-nums`)**: Required on every solar/lunar day cell, score badge (`91/100`, `93đ`), formatted date (`15/05/2026`), countdown pill (`Còn 3 ngày`), keyboard shortcut hint (`Alt+1`, `Alt+2`, `Ctrl+B`), version string (`LNC4TL v0.1.0`), weather temperature (`29°C`), Đại vận age span, and 6-box OTP digit.
- **Diacritic Clipping Prevention**: Vietnamese stacked accents (`ế`, `ệ`, `ữ`, `ậ`, `ổ`, `Ở`) MUST never clip inside single-line truncated controls. Always enforce `padding-block: 0.08em` (`py-[0.08em]`) and `line-height >= 1.35` on every `truncate` / `overflow: hidden` text element.
- **Hard Minimum Size Floor**: Never render readable UI text smaller than **`11px`** on either Desktop or Mobile—including compact Mobile `4×4` Tinh Bàn cells (standard caption `11.5px`, absolute floor `11px`).

## Layout

### Desktop Shell (`1440×900`, min `1024×700`) — 100% Live App (`src/`) Parity

- **App Shell**: Full-viewport `100vh` lock (`overflow: hidden`) composed of a collapsible left **Sidebar** plus a right column containing the fixed `52px` **TopWorkspaceBar** and an independently scrollable main canvas (`max-w-7xl mx-auto`, `20px` padding, `16px` grid gutters).
- **Collapsible Left Sidebar (`232px` expanded <-> `68px` collapsed, `Ctrl+B`)**:
  - **Header (`52px` height, `1px` bottom border)**: App crescent-moon logo (`128x128@2x.png`) + `Lưu Nhật Các` + subtitle `Không gian cá nhân` + collapse toggle icon (`PanelLeftClose` / `PanelLeftOpen`, tooltip `Thu gọn thanh bên (Ctrl+B)`).
  - **Navigation Group `MỆNH LÝ & LỊCH PHÁP`** — contains **ONLY 2 items**:
    1. `Lịch Tử Vi AI` (`Calendar` icon, shortcut `Alt+1`) — Default landing workspace (hub for Monthly Calendar & Daily Detail drilldown).
    2. `Tinh Bàn` (`Compass` icon, shortcut `Alt+2`) — 12-Palace Natal/Daily chart & Master AI.
  - **Footer (`1px` top border)**:
    - **Personal Profile Card**: Avatar + display name (e.g., `Nguyễn Minh Quân`) + gold `ADMIN` pill (when Admin) + subtitle (`Quản trị • AI & Cài đặt` for Admin; `Hồ sơ cá nhân & Mật khẩu` for standard users) + `Settings` gear icon. Clicking opens *Tài khoản & Hồ sơ cá nhân*.
    - **Version Row**: `LNC4TL v0.1.0` (left, `tabular-nums`) and `✓ Mới nhất` (right, `good` green; transforms into animated update pill `vX.Y.Z` when a newer build exists).
    - **Zero Footer Clutter**: Strictly **NO** monthly artwork attribution or zodiac palette credit label in the Sidebar footer or at page bottom.
- **Fixed TopWorkspaceBar (`52px` height, `1px` bottom border)**:
  - **Left Cluster**: Clickable parent breadcrumb when inside a subview (`Lịch Tử Vi AI › Chi Tiết Nhật Vận`) + active view title + muted contextual subtitle (`· Tổng quan tháng, điểm ngày tốt xấu & sự kiện cá nhân`, `· Thập nhị trực, giờ hoàng đạo & luận giải AI cá nhân`, or `· An sao 12 cung & Đại Sư Tử Vi AI`).
  - **Right Cluster**:
    1. Bell button `Chào Ngày Mới` (`Bell` icon with `event-rose`/`danger` numeric count badge, e.g. `3`).
    2. Admin-only `Sao lưu` SQLite popover button (`Database` icon + `Sao lưu` label; opens popover with `Dữ liệu cục bộ (SQLite)`, `Xuất tệp sao lưu (.db)`, and `Nhập khôi phục từ (.db)`).
- **Workspace Content Grids**:
  - *Lịch Tử Vi AI (Tháng)*: 3-column desktop grid (`2/3` calendar grid left, `1/3` 3 stacked detail cards right).
  - *Chi Tiết Nhật Vận*: 2-column `60% / 40%` split (`grid-cols-5`: 3 cols left, 2 cols right) above a full-width *Luận Giải Nhật Vận AI* panel.
  - *Tinh Bàn*: Full-width traditional `4×4` square board above a collapsible 2-column *Luận Giải Lá Số Bản Mệnh* section.

### Mobile Shell (`390×844`, min `320×568`)

- **Compact Fixed Top Header (`52px` height, `1px` bottom border)**: App crescent-moon logo (`28×28px`) + concise screen title (`Lịch Tử Vi AI`, `Nhật Vận`, `Tinh Bàn`, `Hồ Sơ`) + right utility cluster: Bell `Chào Ngày Mới` (with count badge) + `Sao lưu` icon button (Admin).
- **Single-Column Scrollable Canvas**: `16px` horizontal margins, `16px` vertical card spacing, and bottom safe-area clearance (`>= 76px + env(safe-area-inset-bottom)`).
- **Fixed 4-Item Bottom Navigation Bar (`64px` height + safe area, `1px` top border)**:
  1. `Lịch` (`Calendar`) — Monthly calendar & stacked day detail cards.
  2. `Nhật Vận` (`Sparkles`) — Full Daily Detail & AI reading.
  3. `Tinh Bàn` (`Compass`) — Compact `4×4` Tinh Bàn + Active Palace Detail Card/Sheet below.
  4. `Hồ Sơ` (`UserCheck`) — Account, Natal Profile, AI Gateway, Password & Supabase settings.
- Complex dialogs (*Trạch Nhật* filters, *Chi tiết cung*, *Thêm sự kiện / Nhật ký*) open as `24px`-top-radius **Bottom Sheets** or full-screen vertical views.

## Elevation & Depth

- **Matte Tonal Layering**: Depth is expressed via crisp surface shifts (`background` → `surface` → `surface-raised` → `surface-tint`) rather than heavy drop shadows or frosted glassmorphism over text cards.
- **1px Hairline Borders**: Every container, sidebar edge, top bar, calendar cell, and table divider uses `1px solid {colors.border}` (`#3D4E43` Dark / `#D8CEBE` Light), stepping to `{colors.border-strong}` or `{colors.primary}` on hover and selection.
- **Ultra-Subtle Woodblock Background Texture**: A fixed, non-interactive (`pointer-events: none; z-index: -1`) Vietnamese Đông Hồ woodblock grain texture sits subtly behind Tier 0 `background` at very low opacity (`<= 0.10` Dark / `<= 0.15` Light), never obscuring foreground copy or lowering text contrast.
- **Signature Structural Accents**:
  - **Primary `3px–4px` Accent Border**: A `4px` solid `{colors.primary}` top bar crowns the bloc-style *Chi tiết ngày* card; a `3px` solid `{colors.primary}` left edge marks the active Sidebar navigation item and score highlight callout.
  - **Tinted `.day-head` Surface**: The upper split zone of *Chi tiết ngày* uses `{colors.surface-tint}` (`#2E392B` Dark / `#EFE5D2` Light) bounded by a `1px` hairline divider beneath it, framing the oversized `Noto Serif` solar date and Zodiac mascot motif.
  - **`2px` Vertical Rule**: Auspicious hour ranges (*Giờ Hoàng Đạo*), score commentary, and key *Đại Sư Tử Vi AI* advice quotes carry a crisp `2px` solid left vertical accent rule (`{colors.primary}` or semantic status color).
- **Modal Scrims**: Dialog overlays dim the workspace with `rgba(9, 11, 16, 0.72)` and light `backdrop-filter: blur(4px)` strictly on the modal backdrop, framed by a `1px` gold-tinted rim.

## Shapes

### Concentric Border Radius Scale

| Token | Value | Usage |
| --- | --- | --- |
| `rounded.xl` | `20px` | Desktop primary cards, workspace panels, and modal shells |
| `rounded.lg` | `18px` | Mobile primary cards and stacked detail containers |
| `rounded.sheet` | `24px` | Top corners (`24px 24px 0 0`) of Mobile Bottom Sheets |
| `rounded.md` | `12px` | Primary & secondary buttons, nav items, segmented controls |
| `rounded.sm` | `10px` | Monthly calendar day cells, Tinh Bàn palace cells, compact chips |
| `rounded.xs` | `8px` | Text inputs, date pickers, select dropdowns, 6-box OTP inputs |
| `rounded.full` | `9999px` | Status badges, quick prompt chips, score bars, unread count dots |

### Touch Targets & Vector Iconography

- **Touch & Click Ergonomics**: Every interactive button, icon action, nav link, checkbox hit area, and bottom-bar tab enforces a minimum target size of **`>= 44×44px`**; calendar day cells maintain `min-height: 66px`. Keyboard focus renders a `3px solid {colors.primary}` ring with `2px` offset.
- **Icon Standard**: 100% crisp vector **`Lucide`** (`lucide-react`) icons at uniform **`1.5px` stroke weight** (`16px` inside controls/nav, `18px–20px` in headers and Mobile Bottom Bar). Preserve domain-specific glyphs only where canonical in app copy (such as `🪷` on Vietnamese holidays).

## Components

### 1. Calendar Header & 7-Column Month Grid (*Lịch Tử Vi AI — Tổng quan Tháng*)

- **Header Row**: `CalendarDays` icon + `Lịch & Trạch Cát — <Tên>` (fallback: `Lịch & Trạch Cát Cá Nhân`), right-aligned action buttons: `Thêm sự kiện` (secondary rose-gold accent) and `Tìm Ngày Đẹp` (primary gold CTA).
- **Month Switcher Card**: `<` (`ChevronLeft`), centered `Noto Serif` month heading (`Tháng 5, 2026`) with lunar line (`Âm lịch: Tháng Ba năm Bính Ngọ`), `>` (`ChevronRight`). **Strictly NO large artwork banner above the calendar grid.**
- **7-Column Grid (`T2`, `T3`, `T4`, `T5`, `T6`, `T7`, `CN`)**:
  - Each `10px`-radius cell (`min-height: 66px`) shows the solar day (`tabular-nums`) and lunar sub-label (`Mùng 1` and `Ngày Rằm` highlighted in gold; regular days numeric).
  - Applies 6-state color semantics (Personal Event > Holiday > Score Category), a top-right `8px` Rose-Gold dot on event days, a `2px` gold ring on the selected date, a `1px` sky ring on today, and muted `0.35` opacity for adjacent-month overflow days.
- **6-Item Legend Below Grid**:
  - Row 1: `Sự kiện cá nhân (Hồng Golden)`, `Ngày lễ Việt Nam`.
  - Row 2: `Đại Cát`, `Tốt`, `Bình Thường`, `Cần Tránh`.

### 2. Right-Column 3 Stacked Cards (*CalendarDayDetailSidebar*)

1. **Bloc-Style `Chi tiết ngày (dd/MM/yyyy)` Card**:
   - Top `4px` solid `{colors.primary}` accent bar.
   - **`.day-head` Tinted Split Header** (`{colors.surface-tint}`): Left side shows weekday, oversized `Noto Serif` `display` (`64px`) solar day number, and lunar date (`Âm lịch: 29 Tháng Ba` / `Ngày Rằm`); Right side renders the **Zodiac mascot illustration slot** (clean woodblock/line-art motif from `linh-vat.json`, max-height `160px`).
   - Optional lotus-tinted holiday ribbon (`🪷 <Tên ngày lễ>`).
   - Can Chi line (`Ngày Mậu Tuất • Tháng Quý Tỵ`) + 3 semantic badges: `Trực: Thành` (gold), `Sao: Bích` (sky), `Hoàng Đạo` (good) or `Hắc Đạo` (danger).
   - Score block: `Điểm Trạch Cát của <Tên>` (or `Điểm thiên khí chung`) + `91/100` (`tabular-nums`), category-colored progress bar, concise summary, and up to 4 bulleted scoring reasons.
   - Full-width CTA button: `Xem Chi tiết Nhật Vận →`.
2. **`Sự kiện cá nhân` Card**:
   - Header `Sự kiện cá nhân` + compact `+` (`Thêm sự kiện cá nhân`) and `📝` (`Thêm nhật ký`) action buttons.
   - `Trong ngày dd/MM/yyyy` section: rose-gold tinted items showing event title, description, type badge (`Kỷ niệm`, `Sinh nhật`, `Sự kiện`, `Ghi chú`), optional `Hằng năm` tag, and inline `Sửa sự kiện` (`Pencil`) / `Xóa sự kiện` (`Trash2`) icons.
   - `Nhắc nhở sắp tới (7 ngày)` section: clickable upcoming event rows with date, `Hôm nay` / `Còn X ngày` gold badge, and inline edit/delete actions.
3. **`Ngày lễ` Card**:
   - Header `🪷 Ngày lễ`, active-date holiday callout (when present), and `Nhắc nhở lễ hội sắp tới (7 ngày)` clickable rows showing holiday name, solar date + lunar label, and lotus countdown badge.

### 3. Subview *Chi Tiết Nhật Vận* (*Tab1_DailyDashboard*)

- **Top Action**: Right-aligned `← Quay lại Lịch Tháng` button (synchronized with TopWorkspaceBar breadcrumb `Lịch Tử Vi AI › Chi Tiết Nhật Vận`).
- **Date Banner**: `<` (`Ngày trước`), centered `Thứ Sáu, 15/05/2026` + conditional `Về hôm nay` pill + lunar/Can Chi/Tiết khí row (`Âm lịch: ... • Ngày ... — Năm ... • Tiết: ...`), `>` (`Ngày kế tiếp`).
- **2-Column Content Split** (Desktop `60% / 40%`; Mobile single column):
  - **Left (60%)**:
    - `Thông Tin Ngày`: 4 badges (`Trực: ...`, `Sao: ...`, `✦ Hoàng Đạo` / `✧ Hắc Đạo`, `Đại Cát — 91đ`), `Điểm ngày của <Tên>` `xx/100` progress bar, summary & reasons, plus auspicious hours (*Giờ Hoàng Đạo*) framed with `2px` vertical accent rules.
    - 2-column `Nghi` (good green badges) and `Kỵ` (danger red badges) cards.
  - **Right (40%)**:
    - `Lưu Nhật của <Tên>` (gold-accented card showing `xxđ — Đại Cát`, `Mệnh lưu` & `Tứ Hóa lưu` highlights).
    - `Sự kiện trong ngày` card.
    - `Ghi chú nghiệm lý` card with `+ Thêm` button and mood-tagged personal journal cards.
- **Full-Width Bottom Panel — `Luận Giải Nhật Vận AI — <Ngày>`**:
  - Header with `Ngày <Can Chi>` badge, `Luận sâu AI` button (`RefreshCw`), and `Hỏi Đại Sư Tử Vi AI` button (`MessageSquare`).
  - Body blocks accented with `2px` vertical rules: `Tổng quan khí vận`, `Nhật vận của <Tên>` (`xx/100đ`, `Công việc & Tài chính`, `Cảm xúc & Sức khỏe`, action tip), and `Lời khuyên hành động trong ngày`.

### 4. Modal *Trạch Nhật Cá Nhân* (`Tìm Ngày Đẹp` — *TrachNhatPanel*)

- **Header**: `Sparkles` icon badge + `Trạch Nhật Cá Nhân` + subtitle `Tìm ngày đẹp theo việc cần làm — Nghi/Kỵ, Hoàng Đạo, Trực, 28 Sao, tuổi bản mệnh` + close button.
- **Desktop 2-Column Layout (`340px` Filter Sidebar + Fluid Results Pane)**; **Mobile**: collapsible filter Bottom Sheet + vertical results stack.
- **Filter Sidebar (5 numbered steps)**:
  1. `1. Nhóm việc`: 8 selectable category toggles (`Hôn nhân`, `Tâm linh`, `Nhà cửa`, `Kinh doanh`, `Xuất hành`, `Mua vàng`, `Cắt tóc`, `Khác`). Selecting `Hôn nhân` reveals the temporary partner-age section.
  2. `2. Bắt đầu từ`: Start date picker + 4 range preset pills (`30 ngày`, `90 ngày`, `180 ngày`, `365 ngày`) + end-date helper.
  3. `3. Mức tối thiểu`: `Rất tốt`, `Tốt`, `Khá`, `Bình thường`.
  4. `4. Bộ lọc thêm`: Checkboxes `Chỉ ngày Hoàng Đạo`, `Chỉ cuối tuần`, `Chỉ ngày Rằm (15 âm)`.
  5. `5. Tuổi`: `Hợp tuổi Bản Mệnh` / `Không lọc tuổi` + owner Can Chi badge (`Tuổi Canh Ngọ`), documenting Lục Xung exclusion and Lục Hợp/Tam Hợp/Lục Hại scoring.
  - Primary `Tìm ngày đẹp` button, secondary `Đặt lại` button, and expandable `Cách tính điểm`.
- **Results Pane**:
  - Result count (`N ngày phù hợp · dd/MM/yyyy – dd/MM/yyyy`) + sort switch (`Xếp hạng` | `Theo tháng`).
  - Collapsible `Gợi ý ngày tốt nhất cho từng việc` summary grid showing the top date & score per category.
  - Scored Day Cards (`DayCard`): rank pill (`#1`), date block (`15 / T5`), weekday & solar date, strength label (`Rất tốt`), lunar/Can Chi, badges (`Hoàng Đạo`, `Trực`, `Nhị Thập Bát Tú`, `Rằm`, tuổi harmony), right-aligned `xx/100` score & progress bar, collapsible `Vì sao?` / `Thu gọn` breakdown (`Lý do chấm điểm`, `Việc nên làm (Nghi)`, `Việc nên tránh (Kỵ)`), and footer actions `Xem trên lịch` (or `Chọn ngày`) and `Thêm sự kiện`.

### 5. *Tinh Bàn 12 Cung* (*Tab4_FullChart* & *PalaceCard*)

- **Mode Toolbar**: Instructional line + segmented toggle `Tiên Thiên` | `Lưu Nhật` + date picker (shown in `Lưu Nhật` mode).
- **Profile Summary Strip**: `Lá số của <Tên>`, birth date (`tabular-nums`), Mệnh chủ badge (e.g., `Vũ Khúc`), Ngũ hành cục badge (`Hỏa Lục Cục`), and `Hỏi Đại Sư Tử Vi AI` CTA.
- **Mandatory Traditional `4×4` Square Palace Board with `2×2` Thiên Bàn Center**:
  - Perimeter holds all 12 palaces in canonical clockwise layout; the center `2×2` **Thiên Bàn** displays owner avatar, `Noto Serif` name, `Sinh:` solar date, `Âm:` lunar date, `Mệnh:`, `Thân:`, `Ngũ hành cục:`, optional `Lưu Nhật` date line, and `Hỏi Đại Sư Tử Vi AI` button.
  - **Desktop Palace Cell**: Palace name (gold on `Mệnh`), `THÂN` pill on Body Palace, `Can Chi`, Đại vận age span, Major Stars (*Chính tinh*) with brightness colors (`Miếu` good, `Vượng` sky, `Đắc` gold, `Bình` muted, `Hãm` danger) and Tứ Hóa indicators (`Hóa Lộc` good, `Hóa Quyền` danger, `Hóa Khoa` sky, `Hóa Kỵ` caution), Minor Stars (*Phụ tinh*), Adjective Stars (*Tạp diệu*), and sky-tinted `Lưu` section in `Lưu Nhật` mode.
  - **Mobile Palace Board (`390×844`)**: Smart compact **`4×4` square grid** preserving traditional geometry at **`>= 11px` crisp text** (displaying palace name, `THÂN` / Tứ Hóa dot, and 1–2 primary stars per cell), paired directly underneath with a dedicated **Active Palace Star Detail Card / Bottom Sheet** listing every Chính tinh, Phụ tinh, Tạp diệu, brightness, Tứ Hóa, and Lưu Nhật star for the tapped palace.
- **Single-Palace Star Detail Popup**: Modal (Desktop) / Bottom Sheet (Mobile) displaying `<Tên cung> — <Tên>`, Can Chi, full star cards (`Chính tinh`, `Phụ tinh`, `Tạp diệu`) with brightness, `Hóa Lộc / Quyền / Khoa / Kỵ`, dictionary descriptions, and `Sao Lưu Nhật`.
- **Collapsible `Luận Giải Lá Số Bản Mệnh`**: Header with title, subtitle, `Kỳ yyyy-MM` badge, and `Thu gọn` / `Mở rộng` toggle; expands into a 2-column Desktop (1-column Mobile) grid of thematic reading cards beneath the board.

### 6. *Đại Sư Tử Vi AI* (*MasterTuViChatModal*)

- **Header**: Master emblem + `Đại Sư Tử Vi & Phong Thủy Thế Giới — <Tên>` + natal metadata strip + controls: `Lịch sử (n/5)` (recent 5-session selector), `Phiên mới`, `Luận Tổng Quan`, and `X` close.
- **Quick Prompt Chips**: Horizontal scrollable pills above the composer for one-tap astrology & feng shui prompts.
- **Mandatory 3-Part Structured Master Response** (using `2px` vertical accent rules for emphasis):
  1. `1. Chốt nhanh tổng quan`
  2. `2. Luận giải theo lá số`
  3. `3. Lời khuyên hành động & Phong thủy cải vận`
- **Composer**: Multi-line input (`Hỏi Đại Sư Tử Vi về vận mệnh, tài lộc, phong thủy của <Tên>...`) + primary gold CTA `Thỉnh Giáo`.

### 7. System Dialogs & Authentication

- **`Lưu Nhật Các — Chào Ngày Mới` (`ReminderPopup`)**: Triggered on launch and via TopWorkspaceBar Bell. Features header with today's solar/lunar date & weather refresh, weather status line, `Nhắc Nhở Sắp Tới (Trong 7 Ngày)` 2-col grid (personal events & Vietnamese holidays with `Hôm nay` / `Còn X ngày` pills), **Local Weather Forecast Card** (province picker `Miền Bắc / Miền Trung / Miền Nam`, current temperature, day-part forecast, weather advice badge), and centered primary CTA `Bắt Đầu Ngày Mới`.
- **`Tài Khoản & Hồ Sơ Cá Nhân` (`AccountSwitchModal`)**: Header `Hồ Sơ Cá Nhân & Cài Đặt AI Gateway` + `ADMIN` pill + active account email. **4 Admin Tabs**: `Hồ sơ cá nhân` (includes appearance switcher *Mặc Sơn & Vàng Kim* / *Giấy Dó & Chu Sa*), `Cài đặt AI Gateway` (`AI Gateway`), `Đổi mật khẩu`, and `Cấu hình Supabase` (`Supabase`). Footer buttons: `Đăng Ký Tài Khoản Mới` and `Đăng Xuất / Đổi Tài Khoản`.
- **`Đăng Nhập / Đăng Ký / Xác thực OTP 6 số` (`LoginScreen`)**: Centered card on `#171F1B` canvas showcasing the **app's crescent-moon logo (`128x128@2x.png`)**, `Lưu Nhật Các`, subtitle `Tử Vi Đẩu Số • Lịch Vạn Niên Cá Nhân`, 2 tabs `Đăng Nhập` | `Đăng Ký`, remembered-account selector, email/password fields, `Quên mật khẩu`, and 6-box `tabular-nums` OTP verification step (`8px` boxes, 60s resend cooldown, `Đổi email / Quay lại`).

## Do's and Don'ts

### Do's

- **DO** preserve the app's original crescent-moon + 3-star logo (`src-tauri/icons/128x128@2x.png`: `#090B10` squircle with `#FBBF24` → `#FB7185` gradient) paired with `Lưu Nhật Các`.
- **DO** mirror live `src/` shell ergonomics: Desktop `232px/68px` Sidebar with ONLY 2 nav items (`Lịch Tử Vi AI` `Alt+1`, `Tinh Bàn` `Alt+2`), Profile Card + `ADMIN` pill + `LNC4TL v0.1.0 · ✓ Mới nhất`, and `52px` TopWorkspaceBar (Bell `Chào Ngày Mới` + `Sao lưu` SQLite); Mobile `52px` compact top header + 4-item bottom bar (`Lịch`, `Nhật Vận`, `Tinh Bàn`, `Hồ Sơ`).
- **DO** preserve the signature bloc-calendar touches: `3px–4px` primary gold accent border on top of *Chi tiết ngày* and left edge of active nav, `.day-head` tinted header (`#2E392B` Dark / `#EFE5D2` Light) pairing oversized `Noto Serif` solar day with the Zodiac mascot slot, and `2px` vertical rules along auspicious hours & reading quotes.
- **DO** render *Tinh Bàn 12 Cung* strictly as a traditional `4×4` square palace grid with `2×2` Thiên Bàn center on both Desktop and Mobile (using compact `>= 11px` cells + active palace detail card/Bottom Sheet on Mobile).
- **DO** enforce WCAG AA `>= 4.5:1` contrast, `tabular-nums` on all digits, `padding-block: 0.08em` on truncated Vietnamese labels, `>= 44×44px` touch targets, `Lucide` `1.5px` stroke icons, and a signed-in Admin default visual state with complete natal profile.

### Don'ts

- **DON'T** draw a Western circular Zodiac wheel or astrology dial for *Tinh Bàn*.
- **DON'T** break *Tinh Bàn 12 Cung* into a 3-column palace list or flat vertical card list.
- **DON'T** replace the app's crescent-moon + 3-star logo with a red Chinese seal `日` or lotus seal emblem.
- **DON'T** render any monthly artwork attribution or zodiac palette credit label in the Sidebar footer or at the bottom of any screen.
- **DON'T** place a tall artwork banner above the monthly calendar grid.
- **DON'T** add an extra `Tra cứu / Kho tri thức` navigation tab or a `Tình huống duyệt` debug button anywhere in the interface.
- **DON'T** use heavy blurred glassmorphism over text cards, neon glow slop, proportional misaligned numbers, or font sizes below `11px`.
- **DON'T** default workspace mockups to a logged-out empty state or incomplete-profile warning.

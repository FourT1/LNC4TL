---
name: lucide
description: Standardize 100% vector Lucide icons across Figma designs and React (lucide-react) components. Invoke whenever adding, replacing, or auditing icons, navigation items, status badges, or buttons.
---

# Lucide Vector Icon Standard

Enforce uniform, crisp vector iconography across both Figma files and `lucide-react` implementations for **Lưu Nhật Các** and **Kim Mạch**.

## 1. Pure Vector Lucide Everywhere

Use Lucide vector icons exclusively for navigation, filters, weather, calendar cues, financial metrics, security prompts, and notifications:
- **Code**: Import named components from `lucide-react`.
- **Figma**: Construct icons from official Lucide `24x24` SVG paths via `figma.createNodeFromSvg(...)` (`stroke-linecap="round"`, `stroke-linejoin="round"`, `fill="none"`).
- **Zero Emoji Icons**: Replace any OS emoji characters used as UI icons (`🐉`, `📱`, `🖥️`, `🤖`, `🔔`, `💰`) with semantic Lucide vectors so rendering remains identical across Windows, iOS, and Android.

## 2. Locked Size & Optical Stroke Scale

Standardize all icon sizing onto three strict tiers:
- **`16px` (`w-4 h-4`)**: Inline metadata, tags, table badges, keyboard shortcut chips, compact inputs.
- **`20px` (`w-5 h-5`)**: Primary dock/rail navigation items, toolbar buttons, search triggers, card header actions.
- **`24px` (`w-6 h-6`)**: Modal/drawer headers, empty states, Contextual Auth Gate, Offline Network Popup.

Lock optical stroke weights per product personality:
- **Lưu Nhật Các**: `strokeWidth={1.5}` (refined, classical celestial linework).
- **Kim Mạch**: `strokeWidth={1.75}` (crisp, high-legibility financial terminal strokes).

## 3. Canonical Semantic Mapping

Maintain a 1-to-1 binding between domain concepts and Lucide icon names:

### Lưu Nhật Các
- Lịch Trạch Cát / Lịch tháng: `Calendar`
- Tâm Điểm Ngày Mới / Giờ Hoàng Đạo: `Sun`, `Clock`, `Sparkles`
- Tinh Bàn 12 Cung / Bản Mệnh: `Compass`, `UserCheck`
- Đại Sư Tử Vi AI: `ScrollText`, `MessageSquare`
- Nhật ký & Kho Tri Thức: `BookOpen`, `Feather`
- Giao diện Mặc Huyền ↔ Cổ Thư Giấy Dó: `Moon`, `SunMedium`
- Bảo mật, Đồng bộ & Mạng: `Lock`, `RefreshCw`, `WifiOff`, `Search`

### Kim Mạch
- Sổ Cá Nhân / Thu Chi: `Wallet`, `ArrowDownLeft`, `ArrowUpRight`
- Quỹ Chung Gia Đình: `Users`
- Giá Vàng & Hầm Vàng: `Coins`, `TrendingUp`, `TrendingDown`
- Điểm Tin Hàng Ngày: `Newspaper`, `Cpu`, `BarChart3`
- Thao tác nhanh & Bảo mật: `Plus`, `ShieldCheck`, `WifiOff`

## 4. Hit-Target & Accessibility Rules

- Decorative icons paired with visible text labels carry `aria-hidden="true"`.
- Icon-only buttons enforce a minimum interactive target of **`32x32px` on Desktop** and **`44x44px` on Mobile**, paired with a descriptive Vietnamese `aria-label` and visible `focus-visible` ring.

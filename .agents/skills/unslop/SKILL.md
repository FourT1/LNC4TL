---
name: unslop
description: Eliminate generic AI-generated UI/UX slop in Figma layouts, React/Tailwind components, and Vietnamese microcopy. Invoke before designing screens, styling surfaces, arranging cards, or writing interface labels.
---

# Unslop UI/UX Discipline

Apply all five pillars before finishing any Figma frame, component, or React/Tailwind view across **Lưu Nhật Các** and **Kim Mạch**.

## 1. Tonal Surface Architecture

Build depth through 4 distinct tonal surface tiers (`Canvas` → `Shell/Dock` → `Card` → `Elevated Modal/Drawer`) separated by crisp `1px` low-contrast hairline borders. Keep lighting calm and static with solid, legible surfaces tuned to each app's light and dark modes.

- **Lưu Nhật Các**: *Mặc Huyền* (`#090B10` → `#10141D` → `#171D2B` → `#1F2738`) and *Cổ Thư Giấy Dó* (`#F6F1E7` → `#EFE7D6` → `#E5DAC3` → `#DBCCB0`).
- **Kim Mạch**: *Carbon Terminal* (`#0A0D12` → `#121721` → `#18202D` → `#202A3A`) and *Crisp Ledger* (`#F8FAFC` → `#FFFFFF` → `#F1F5F9` → `#FFFFFF`).

## 2. Single Primary Focal Anchor

Anchor every screen around **one dominant workspace canvas** that earns at least 60% of the viewport (Calendar Grid or 12-Palace Celestial Chart in Lưu Nhật Các; Primary Financial Chart / Bento Cashflow Canvas in Kim Mạch). Break uniform 3–4 equal-card grids by pairing the dominant focal canvas with a compact contextual inspector or slide-over drawer.

## 3. Zero Redundant Chrome

Render each global status signal (signed-in identity, realtime sync health, active date, command shortcut hint) in **one canonical anchor** on the `Floating Celestial Dock` or `Command Rail`. Keep inner cards focused strictly on domain data—omit repeated status pills, decorative counters, or multi-badge headers inside child cards.

## 4. Domain-Authentic Vietnamese Copy & Tabular Numerals

Write concise, domain-exact Vietnamese labels without filler phrasing:
- **Lưu Nhật Các**: *Tiết Khí, Thập Nhị Trực, Giờ Hoàng Đạo, Bản Mệnh, Trạch Nhật, Chiêm Nghiệm*.
- **Kim Mạch**: *Dòng tiền ròng, Sổ Cá Nhân, Quỹ Chung Gia Đình, Hầm Vàng, Giá Vàng SJC, Điểm Tin Sáng*.

Protect Vietnamese diacritics on every text element (`leading-normal` or generous line-height, `padding-block: 0.08em` before truncation). Apply `font-variant-numeric: tabular-nums` to all dates, scores, prices, weights, and currency columns.

## 5. Complete Interactive States

Define explicit visual treatments for every state an element can reach: `default`, `hover`, `active/selected`, `focus-visible` (accessible focus ring), and purposeful `empty` or `guest-locked` states (clean invitation aligned with Progressive Auth Gate rather than broken placeholders).

## Completion Checklist

- [ ] Four tonal surface tiers and `1px` hairline borders verified; zero neon gradients or illegible glass blurs.
- [ ] One dominant focal anchor occupies primary screen real estate with intentional asymmetry.
- [ ] Zero duplicated status badges across dock, headers, and child cards.
- [ ] Vietnamese copy uses crisp domain terminology, intact diacritics, and `tabular-nums` alignment on every numeric field.
- [ ] All `default`, `hover`, `active`, `focus-visible`, and `empty`/`guest-locked` states accounted for.

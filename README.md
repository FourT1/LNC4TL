# Lưu Nhật Các (LNC4TL)

![Platform](https://img.shields.io/badge/Nền%20tảng-Android%20(Tauri%20v2)-3B82F6)
![Stack](https://img.shields.io/badge/Stack-React%2018%20%7C%20TypeScript%20%7C%20Rust%20%7C%20SQLite-10B981)

**Lưu Nhật Các (LNC4TL)** là ứng dụng cá nhân cho **một chủ sở hữu (Bản Mệnh)**, kết hợp **Lịch Vạn Niên & Trạch Nhật Phong Thủy**, **Tử Vi Đẩu Số** và **Trợ Lý Luận Giải AI (Đại Sư Tử Vi)**.

> Từ bản 0.2.1 dự án tập trung cho **điện thoại Android** và tạm dừng cập nhật bản Windows.
> Quản lý thu chi, giá vàng, so sánh cặp đôi, tài khoản gia đình và tin tức không còn trong repo này; phần tài chính nằm ở ứng dụng riêng **Kim Mạch**. Xem [ADR 0001](docs/adr/0001-split-two-isolated-repositories-and-databases.md) và [ADR 0002](docs/adr/0002-strict-single-owner-natal-profile.md).

---

## 1. Tính Năng Chính

Thanh điều hướng đáy (`MobileBottomNav`) có 4 mục:

1. **Hôm Nay (`HomNayView`)**, màn mở đầu: điểm và nhãn của ngày, lý do chính, việc nên làm và nên tránh; thời tiết theo GPS hoặc tỉnh/thành tự chọn; sự kiện và ngày lễ 7 ngày tới; ghi chú; phân tích điểm, sao Lưu Nhật và luận giải AI.
2. **Lịch (`Tab3_FengShuiCalendar`)**: Lịch tháng âm dương, ngày lễ Việt Nam, sự kiện cá nhân; chấm điểm ngày tốt/xấu trong **Web Worker (`score.worker.ts`)**. **Tìm Ngày Đẹp (`TrachNhatPanel`)** tìm ngày theo nhóm việc bằng engine `src/core/trach_nhat/`.
3. **Tinh Bàn (`Tab4_FullChart`)**: An sao 12 cung bằng `iztro`, chính tinh, phụ tinh, Tứ Hóa, Đại Vận; hỏi đáp với **Đại Sư Tử Vi AI (`MasterTuViChatModal`)**.
4. **Hồ Sơ (`AccountSettingsContent`)**: Hồ sơ Bản Mệnh, mật khẩu, giao diện; tài khoản admin có thêm cấu hình AI, Supabase và sao lưu dữ liệu.

Bản Windows mở vào Lịch, có pop-up **Chào Ngày Mới (`ReminderPopup`)** và màn **Chi tiết Nhật Vận (`Tab1_DailyDashboard`)** thay cho Hôm Nay.

### AI Gateway
Mọi câu hỏi tới Đại Sư AI đi qua Supabase Edge Function `master-ai-gateway`. Admin chọn nguồn AI, model và lưu API Key trong **Hồ Sơ → AI**; key nằm trên Supabase Vault qua Edge Function `vault-key-escrow`, không lưu trên máy. Nguồn AI phải là địa chỉ HTTPS công khai vì được gọi từ máy chủ Supabase.

> Mã nguồn của hai Edge Function này hiện chưa có trong repo.

### Đã quyết định, chưa triển khai xong
- [ADR 0003](docs/adr/0003-progressive-auth-gate-for-public-launch.md): Chế độ khách, chỉ yêu cầu đăng nhập khi dùng tính năng cá nhân.
- [ADR 0004](docs/adr/0004-dual-sqlite-and-field-level-e2ee-realtime-sync.md): Tách SQLite tri thức / dữ liệu người dùng, mã hóa trường nhạy cảm (E2EE).
- [ADR 0005](docs/adr/0005-managed-cloud-ai-via-rust-reqwest-streaming.md): Đã bỏ trạm AI cục bộ và chuyển sang Edge Function; phần gọi qua Rust và trả lời dạng stream chưa làm.

---

## 2. Kiến Trúc Tổng Quan

```mermaid
flowchart TB
    UI["Giao diện React + Tailwind (App, views, components)"]
    Worker["Web Worker (score.worker.ts) - chấm điểm ngày"]
    Core["Engine thuần TypeScript (src/core)"]
    Data["Tầng dữ liệu (src/data)"]
    Tauri["Tauri v2 / Rust (src-tauri)"]
    DB["SQLite cục bộ (tauri-plugin-sql)"]
    Weather["API thời tiết"]
    Cloud["Supabase: Auth, Postgres, Edge Functions"]

    UI --> Core
    UI --> Worker
    Worker --> Core
    UI --> Data
    Data --> DB
    Data --> Cloud
    Data --> Tauri
    Core --> Cloud
    Tauri --> Weather
```

- **`src/core/`**: Logic tính lịch, Tử Vi, Trạch Nhật, điều hướng, theme và client AI/Supabase, thuần TypeScript (không import React).
- **`src/data/`**: Truy xuất SQLite/Supabase, hồ sơ Bản Mệnh, bài luận AI, thời tiết, theme và bộ dữ liệu luật.
- **`src/components/` & `src/views/`**: Tầng giao diện React, chỉ gọi dữ liệu và hàm xử lý từ `src/core/` và `src/data/`.

---

## 3. Công Nghệ Sử Dụng (Tech Stack)

| Thành phần | Công nghệ / Thư viện |
| :--- | :--- |
| **Frontend** | React 18, TypeScript 5, Vite 5, Tailwind CSS 3, Lucide React, Motion |
| **Runtime** | Tauri v2 (Rust); plugin `sql` (SQLite), `dialog`, `fs`, `notification`, `geolocation` (Android) |
| **Tử Vi & Lịch Pháp** | `iztro`, `lunar-typescript` |
| **Cloud** | Supabase Auth / Postgres / Edge Functions |
| **Đóng gói** | APK đã ký (GitHub Releases); bộ cài Windows NSIS khi cần |

---

## 4. Cấu Trúc Thư Mục

```text
LNC4TL/
├── src/
│   ├── core/               # Engine thuần TS (calendar/, trach_nhat/, tuvi/, ai/, supabase/, theme/, navigation/, shared/)
│   ├── components/         # Component dùng chung, modal và khối giao diện theo từng màn
│   ├── views/              # CalendarHubView (Tab3 + Tab1), DestinyHubView (Tab4)
│   ├── data/               # Truy xuất SQLite/Supabase, thời tiết, theme, dữ liệu luật (JSON)
│   ├── App.tsx             # Điều phối ứng dụng chính
│   └── main.tsx
├── src-tauri/              # Mã nguồn Rust, dự án Android (gen/android) & cấu hình Tauri v2
├── scripts/
│   ├── android-dev.ps1     # Chạy chế độ dev trên điện thoại Android
│   ├── android-keystore.ps1# Tạo khóa ký APK
│   ├── build-app.ps1       # Build bộ cài Windows (tuỳ chọn)
│   ├── build-ban-thu.ps1   # Build APK "LNC Thử", cài song song với app chính
│   ├── build-theme-assets.ts / build-pwa-icons.ts  # Sinh ảnh giao diện, biểu tượng
│   └── release.ps1         # Phát hành: build APK đã ký, gắn tag, tạo GitHub Release
├── supabase/templates/     # Mẫu email xác nhận đăng ký, đặt lại mật khẩu
├── docs/                   # ADR (docs/adr/) và kế hoạch hoàn thiện engine Tử Vi
├── AGENTS.md               # Quy ước bắt buộc khi làm việc trong repository
├── DESIGN.md               # Hệ thống thiết kế giao diện
├── GLOSSARY.md             # Thuật ngữ nghiệp vụ
└── package.json
```

---

## 5. Hướng Dẫn Cài Đặt & Phát Triển (Development)

### Yêu cầu môi trường
- **Node.js** 22 & **npm**
- **Rust & Cargo** (stable toolchain)
- **JDK 17**, **Android SDK & NDK** để build APK
- **Microsoft Edge WebView2** (có sẵn trên Windows 10/11) nếu chạy bản Windows

### Các lệnh thường dùng
```powershell
npm install                                                          # Cài dependencies
npm run dev                                                          # Vite dev server (cổng 1420)
npx tsc --noEmit -p tsconfig.json                                    # Kiểm tra kiểu, yêu cầu 0 lỗi
npm run build                                                        # Build frontend vào dist/
powershell -ExecutionPolicy Bypass -File scripts\android-dev.ps1     # Chạy dev trên điện thoại Android
```

`tsconfig.json` bật `noUnusedLocals` và `noUnusedParameters`, nên biến, import hoặc tham số thừa sẽ bị báo lỗi khi kiểm tra kiểu.

---

## 6. Build & Phát Hành

- **Android (chính):** chạy trên `main`, không còn thay đổi chưa commit. Script hỏi mật khẩu khóa ký, build APK, gắn tag và tạo GitHub Release; app Android tự hỏi cập nhật ở lần mở tiếp theo.
  ```powershell
  powershell -ExecutionPolicy Bypass -File scripts\release.ps1 -Version x.y.z -Changelog "Mô tả thay đổi"
  ```
- **Windows (tuỳ chọn):**
  ```powershell
  powershell -ExecutionPolicy Bypass -File scripts\build-app.ps1
  ```

Số phiên bản lấy từ `src-tauri/tauri.conf.json`. Cách build từng bước, build APK debug và các lưu ý khi build nằm trong [`AGENTS.md`](AGENTS.md).

---

## 7. Bảo Mật & Quy Ước Dự Án

- **Không đưa bí mật lên Git**: khóa ký chỉ nằm ở `%USERPROFILE%\LNC-keystore`; [`.gitignore`](.gitignore) loại trừ `.env`, tệp SQLite và tệp khóa.
- **Quy ước phát triển**: Mọi thay đổi cần tuân thủ [`AGENTS.md`](AGENTS.md).
- **Tài liệu liên quan**: Các quyết định kiến trúc nằm trong [`docs/adr/`](docs/adr/); kế hoạch hoàn thiện engine Tử Vi tại [`BA_PLAN_TU_VI_DAU_SO.md`](docs/BA_PLAN_TU_VI_DAU_SO.md).

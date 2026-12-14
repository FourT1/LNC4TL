# Lưu Nhật Các (LNC4TL)

![Version](https://img.shields.io/badge/Phiên%20bản-v0.2.0-F59E0B)
![Platform](https://img.shields.io/badge/Nền%20tảng-Windows%20(Tauri%20v2)-3B82F6)
![Stack](https://img.shields.io/badge/Stack-React%2018%20%7C%20TypeScript%20%7C%20Rust%20%7C%20SQLite-10B981)

**Lưu Nhật Các (LNC4TL)** là ứng dụng desktop đa chức năng kết hợp **Tử Vi Đẩu Số**, **Lịch Vạn Niên & Trạch Nhật Phong Thủy**, **Trợ Lý Luận Giải AI (Đại Sư Tử Vi)**, **Quản Lý Thu Chi Gia Đình** và **Theo Dõi Giá Vàng**.

---

## 1. Tính Năng Chính

### 6 Phân Hệ Nghiệp Vụ
1. **Trạch Nhật (`Tab1_DailyDashboard`)**: Xem âm dương lịch, Can Chi ngày/tháng/năm, Trực, Nhị Thập Bát Tú, sao Lưu Nhật, tin sáng, nhật ký cá nhân và nhắc nhở sự kiện.
2. **Duyên Phận (`Tab2_CoupleSynastry`)**: Phân tích mức độ tương hợp (Synastry) giữa các thành viên trong gia đình theo lá số và ngũ hành.
3. **Lịch Trạch Cát (`Tab3_FengShuiCalendar`)**: Chấm điểm ngày tốt/xấu theo từng mục đích công việc bằng **Web Worker (`score.worker.ts`)** kết hợp `trach_nhat_engine.ts` và `trach_cat_engine.ts`, đảm bảo giao diện mượt mà không bị treo.
4. **Tinh Bàn (`Tab4_FullChart` & `MasterTuViChatModal`)**: An sao 12 cung Tử Vi bằng `iztro`, hiển thị chi tiết chính tinh, phụ tinh, Tứ Hóa, Đại Vận; tích hợp Pop-up **Đại Sư Tử Vi & Phong Thủy AI** tự động luận giải Lá Số + Nhật Vận và hỗ trợ hỏi đáp trực tiếp.
5. **Chi Tiêu (`Tab5_Expense`)**: Quản lý thu/chi gia đình theo ví thành viên, lưu trữ SQLite cục bộ và đồng bộ đám mây.
6. **Giá Vàng (`Tab6_GoldPrice`)**: Biểu đồ biến động giá vàng (`lightweight-charts`) kèm nhật ký giao dịch vàng.

### Tài Khoản Gia Đình & Đa Nguồn AI Gateway
- **Không gian Gia đình (`LoginScreen`, `AccountSwitchModal`)**: Đăng nhập tài khoản riêng, hỗ trợ lưu phiên đăng nhập, quản lý tối đa **5 thành viên/gia đình** và đồng bộ qua Supabase Cloud.
- **Tài Khoản & Gateway AI**: Cấu hình trực tiếp trong **Cài Đặt Tài Khoản**, hỗ trợ chọn nhanh nhiều nguồn chuẩn OpenAI:
  - **9Router**: `http://localhost:20128/v1` (models & combos)
  - **OpenRouter**: `https://openrouter.ai/api/v1`
  - **Google AI (LNC Local Gateway)**: `http://127.0.0.1:8787/v1` (trạm trung chuyển cục bộ dùng Google AI Studio Key)
  - **Custom Gateway**: bất kỳ endpoint `/v1` tương thích OpenAI nào khác
  - Hỗ trợ tự tải danh sách `/models`, lọc tìm model và **Kiểm Tra Kết Nối** trực tiếp.

---

## 2. Kiến Trúc Tổng Quan

```mermaid
flowchart TB
    UI["Giao diện React + Tailwind (Sidebar, Views, Modals)"]
    Worker["Web Worker (score.worker.ts) - Chấm điểm Trạch Nhật"]
    Core["Core Engines thuần TypeScript (src/core/*)"]
    Tauri["Tauri v2 Rust Bridge (src-tauri/src/lib.rs)"]
    DB["SQLite Cục Bộ (tauri-plugin-sql)"]
    Gateway["AI Gateways (9Router / OpenRouter / LNC Local :8787)"]
    Cloud["Supabase Cloud & Cập Nhật (Updater)"]

    UI --> Core
    UI --> Worker
    Worker --> Core
    UI --> Tauri
    Tauri --> DB
    Tauri --> Gateway
    UI --> Cloud
```

- **`src/core/`**: Chứa toàn bộ logic tính lịch, Tử Vi, Trạch Nhật, Synastry, Chi Tiêu và dịch vụ AI Gateway thuần TypeScript (không import React).
- **`src/components/` & `src/views/`**: Tầng giao diện React, chỉ gọi dữ liệu và hàm xử lý từ `src/core/` và `src/data/`.

---

## 3. Công Nghệ Sử Dụng (Tech Stack)

| Thành phần | Công nghệ / Thư viện |
| :--- | :--- |
| **Frontend** | React 18, TypeScript 5.6, Vite 5, Tailwind CSS 3, Lucide React |
| **Desktop Runtime** | Tauri v2 (Rust), `tauri-plugin-sql` (SQLite), `dialog`, `fs`, `notification` |
| **Tử Vi & Lịch Pháp** | `iztro` (`^2.4.5`), `lunar-typescript` (`^1.7.5`) |
| **Biểu Đồ** | `lightweight-charts` (`5.2.1`) |
| **AI Gateway Cục Bộ** | Node.js HTTP Server (`scripts/ai-gateway/server.mjs`, cổng mặc định `8787`) |
| **Cloud & Đóng Gói** | Supabase Auth / Postgres, NSIS Installer (`x64-setup.exe`) |

---

## 4. Cấu Trúc Thư Mục

```text
LNC4TL/
├── src/
│   ├── core/               # Engine thuần TS (lịch, Tử Vi, Trạch Nhật, AI Gateway, auth, version)
│   ├── components/         # Component dùng chung & Modals (Sidebar, LoginScreen, AccountSwitchModal...)
│   ├── views/              # 6 màn hình tab chính (Tab1..Tab6)
│   ├── data/               # Truy xuất SQLite/Cloud, JSON cấu hình và bộ dữ liệu luật
│   ├── App.tsx             # Điều phối ứng dụng chính
│   └── main.tsx
├── src-tauri/              # Mã nguồn Rust & cấu hình Tauri v2 (tauri.conf.json, Cargo.toml)
├── scripts/
│   ├── ai-gateway/         # Trạm trung chuyển AI cục bộ (server.mjs, supabase-edge-index.ts)
│   ├── build-app.ps1       # Script build 5 bước (TSC, Vite, đóng app, NSIS, mở lại app)
│   ├── start-ai-gateway.ps1# Khởi động/khởi động lại trạm AI Gateway trên cổng 8787
│   └── release.ps1         # Phát hành bản mới: build APK đã ký + bộ cài Windows, tạo GitHub Release
├── docs/                   # Tài liệu thiết kế nghiệp vụ (BA_PLAN_QUAN_LY_THU_CHI_SAU.md)
├── AGENTS.md               # Quy ước bắt buộc khi làm việc trong repository
└── package.json
```

---

## 5. Hướng Dẫn Cài Đặt & Phát Triển (Development)

### Yêu cầu môi trường
- **Node.js** 18 trở lên & **npm**
- **Rust & Cargo** (stable toolchain)
- **Microsoft Edge WebView2** (có sẵn trên Windows 10/11)

### Cài đặt và chạy môi trường Dev
```powershell
# 1. Cài đặt dependencies
npm install

# 2. Chạy frontend Vite dev server (cổng 1420)
npm run dev

# 3. Kiểm tra kiểu TypeScript (yêu cầu 0 lỗi)
npx tsc --noEmit -p tsconfig.json

# 4. Build thử frontend vào dist/
npm run build
```

> Lưu ý: Để chạy cả vỏ desktop Tauri ở chế độ dev, sử dụng `npx tauri dev` (đảm bảo cấu hình lệnh dev phù hợp nếu máy không cài `pnpm`).

---

## 6. Quy Trình Build & Đóng Gói Bộ Cài Windows (NSIS)

### Cách 1: Chạy script tự động toàn trình (Khuyên dùng)
```powershell
powershell -ExecutionPolicy Bypass -File scripts\build-app.ps1
```
Script sẽ tự động thực hiện đủ 5 bước: kiểm tra TypeScript → build `dist/` → đóng tiến trình `lnc4tl` đang chạy để mở khóa `.exe` → build Tauri + bộ cài NSIS → khởi động lại AI Gateway & mở ứng dụng.

### Cách 2: Chạy từng bước thủ công
Do `src-tauri/tauri.conf.json` đặt `beforeBuildCommand: "pnpm build"` trong khi máy dùng `npm`, **không sửa `tauri.conf.json`** mà dùng file cấu hình tạm `.tauri-build.json`:

```powershell
npx tsc --noEmit -p tsconfig.json
npm run build
node -e "const fs=require('fs');fs.writeFileSync('.tauri-build.json',JSON.stringify({build:{beforeBuildCommand:'echo frontend already built'}}),'utf8');"
npx tauri build -b nsis -c .tauri-build.json
Remove-Item -LiteralPath .tauri-build.json -Force
```

> **Quan trọng:** Phải đóng hoàn toàn `lnc4tl.exe` đang chạy trước khi build để tránh lỗi khóa file Windows (`os error 5` / `os error 32` / `os error 1224`).

**Sản phẩm đầu ra sau khi build:**
- File thực thi: `src-tauri\target\release\lnc4tl.exe`
- Bộ cài Windows (NSIS): `src-tauri\target\release\bundle\nsis\Lưu Nhật Các_0.1.0_x64-setup.exe`

---

## 7. Cấu Hình AI Gateway & Phát Hành Cập Nhật

### Trạm AI Gateway Cục Bộ (Cổng `8787`)
Kiểm tra cú pháp và khởi chạy trạm trung chuyển cục bộ (`http://127.0.0.1:8787`):
```powershell
node scripts/ai-gateway/server.mjs --check
powershell -ExecutionPolicy Bypass -File scripts\start-ai-gateway.ps1
```
Sau khi mở ứng dụng, vào **Cài Đặt Tài Khoản → Tài Khoản & Gateway AI** để chọn nguồn (9Router, OpenRouter, Google AI Studio hoặc Custom), dán API Key, tải danh sách model và bấm **Kiểm Tra Kết Nối**.

### Phát hành phiên bản cập nhật
```powershell
powershell -ExecutionPolicy Bypass -File scripts\release.ps1 -Version "0.2.1" -Changelog "Mô tả thay đổi"
```

---

## 8. Bảo Mật & Quy Ước Dự Án

- **Không đưa bí mật lên Git**: File [`.gitignore`](.gitignore) đã loại trừ `.gateway-auth.json`, `.env`, `*.db`, `*.db-wal`, `*.db-shm`, `*.jks`, `*.keystore`, `*.p12`, `.tauri-build.json`, `node_modules/`, `dist/` và `src-tauri/target/`.
- **Quy ước phát triển**: Mọi thay đổi trong repository cần tuân thủ [`AGENTS.md`](AGENTS.md) (giữ đúng kiểu xuống dòng LF/CRLF cho từng file engine/UI, dùng UTF-8 khi ghi file, luôn kiểm tra TypeScript và build lại đầy đủ khi thay đổi mã nguồn `src/`).
- **Tài liệu nghiệp vụ liên quan**: Xem thêm đặc tả quản lý thu chi tại [`BA_PLAN_QUAN_LY_THU_CHI_SAU.md`](docs/BA_PLAN_QUAN_LY_THU_CHI_SAU.md).

# AGENTS.md — Lưu Nhật Các (LNC4TL)

> Quy ước bắt buộc cho mọi lần làm việc trong repo này.

## 1. Ngôn ngữ
- Báo cáo, giải thích và chú thích UI dùng **tiếng Việt**.
- Kết thúc mỗi báo cáo bằng **một câu hỏi gợi ý** cho bước tiếp theo.

## 2. RÀNG BUỘC BẮT BUỘC

### 2.0. Phạm vi sản phẩm
- Lưu Nhật Các là ứng dụng **một chủ sở hữu (Bản Mệnh)**: lịch âm dương, Trạch Nhật, Tử Vi và Đại Sư AI.
- **Không thêm lại** quản lý thu chi, giá vàng, Duyên Phận / so sánh cặp đôi, tài khoản gia đình nhiều thành viên, đồng bộ Google Drive hay tin tức. Phần tài chính thuộc repo riêng Kim Mạch (xem `docs/adr/0001`, `docs/adr/0002`).

### 2.1. Luôn lập Plan trước khi thực hiện
- Trước khi **sửa lỗi (bug fix) hay cập nhật/thêm tính năng mới** (trừ những câu lệnh tra cứu nhỏ hoặc sửa typo cực nhỏ), **BẮT BUỘC phải lập kế hoạch (Plan)** chi tiết rõ ràng (mục tiêu, kiến trúc, file cần sửa, luồng xử lý) dưới dạng artifact để người dùng review và ghi chú (note) trước khi bắt đầu sửa code.
- Sau khi người dùng duyệt plan mới bắt tay vào triển khai.

### 2.2. Làm việc nhóm đa nhánh & Dùng Code-Diff (`git diff`)
- **Luôn kiểm tra trạng thái Git và dùng `git diff` (code-diff)** trước khi sửa code hoặc lên Plan để nhận biết chính xác các thay đổi mới nhất mà **không cần đọc lại toàn bộ file** (chỉ đọc phần vùng liên quan khi thật sự cần thiết):
  ```powershell
  git status --short --branch
  git rev-parse --short HEAD
  git diff --stat
  git diff --cached --stat
  git diff --stat main...HEAD
  git diff HEAD -- src/App.tsx  # Ví dụ: chỉ xem các đoạn sửa cục bộ của tệp đang xử lý
  ```
- Khi bàn giao, ghi SHA của HEAD và các tệp còn sửa dở. Sang phiên sau, dùng `git diff --name-status <SHA-đã-ghi> HEAD` để tìm các tệp đổi qua commit, rồi xem `git diff <SHA-đã-ghi> HEAD -- <tệp>` ở phần liên quan. `git status` còn liệt kê tệp mới chưa được theo dõi (`??`). Với tệp đang có người cùng sửa, đối chiếu lại diff ngay trước khi ghi.

### 2.3. Ưu tiên điện thoại — luôn build lại và kiểm tra trên giao diện điện thoại

Từ bản 0.2.1 dự án **tập trung phát triển cho điện thoại (Android)**, **tạm dừng cập nhật bản máy tính**:
không thiết kế, không kiểm thử, không phát hành bản Windows cho tới khi người dùng yêu cầu lại.
Chỉ sửa nhánh mobile (`max-md:`); các lớp `md:` giữ nguyên.

Mỗi khi **thêm / sửa / xoá chức năng, tính năng** (bất kỳ thay đổi nào trong `src/`),
**không được dừng ở việc sửa code**. Phải làm đủ các bước, đúng thứ tự:

1. `npx tsc --noEmit -p tsconfig.json` → phải **0 lỗi**.
2. `npm run build` → build lại frontend vào `dist/`.
3. **Kiểm tra trên giao diện cỡ điện thoại** kèm ảnh chụp: chạy `npm run dev` (cổng 1420) và mở
   trong trình duyệt ở khung 375×812 với user agent Android. Máy này **không chạy được trình giả lập
   Android** (chưa bật hypervisor), nên bàn phím ảo chỉ giả lập được bằng cách co chiều cao khung nhìn;
   hành vi thật phải do người dùng xác nhận trên máy thật sau khi phát hành.
4. Build APK debug để chắc phần Android còn biên dịch được (xem biến môi trường trong `scripts\release.ps1`):
   `npx tauri android build --apk --debug --target aarch64 -c .tauri-build.json`.

Chỉ báo "đã cập nhật" **sau khi** đã kiểm tra xong. Báo cáo cần nêu: file đã sửa, ảnh chụp đã kiểm tra,
phần nào chưa kiểm tra được trên máy thật.

Build bộ cài Windows (mục 3) là **tuỳ chọn**, chỉ làm khi người dùng yêu cầu:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\build-app.ps1
```

## 3. Cách build trên máy này
- Máy **không có `pnpm`** trên PATH, nhưng `tauri.conf.json` đặt
  `beforeBuildCommand: "pnpm build"` → **không sửa `tauri.conf.json`**.
  Ngoại lệ duy nhất: trường `"version"` — nguồn số phiên bản duy nhất của app
  (Android `versionName`/`versionCode` và `src/core/version.ts` lấy từ đây), do
  `scripts\release.ps1` ghi khi phát hành.
  Tạo config tạm để bỏ qua bước build frontend trùng lặp:

```powershell
npm run build
node -e "const fs=require('fs');fs.writeFileSync('.tauri-build.json',JSON.stringify({build:{beforeBuildCommand:'echo frontend already built'}}),'utf8');"
npx tauri build -b nsis -c .tauri-build.json
Remove-Item -LiteralPath .tauri-build.json -Force
```

- **Phải đóng app `lnc4tl` trước khi build**, nếu không `.exe` bị khoá và bước
  đóng gói NSIS lỗi `os error 32` / `os error 1224`.
- Output:
  - `src-tauri\target\release\lnc4tl.exe`
  - `src-tauri\target\release\bundle\nsis\Lưu Nhật Các_0.1.0_x64-setup.exe`

## 3b. Phát hành bản mới (chỉ APK)
- Chạy trên nhánh `main`, không còn thay đổi chưa commit:
  `powershell -ExecutionPolicy Bypass -File scripts\release.ps1 -Version x.y.z -Changelog "..."`
- Script hỏi mật khẩu khóa ký (người dùng tự gõ), build APK, gắn tag `vx.y.z`, push và tạo GitHub Release
  **chỉ kèm APK**. Thêm `-WithWindows` nếu muốn build và đính kèm cả bộ cài Windows.
  App Android tự hỏi cập nhật ở lần mở tiếp theo (`UpdateDialog` + `ApkUpdater.kt`). Bản Windows không báo
  cập nhật khi bản phát hành mới không có tệp `.exe` (`src/core/updater.ts`).
- Khóa ký chỉ nằm ở `%USERPROFILE%\LNC-keystore`, không commit, không đưa lên GitHub. Agent không nhập mật khẩu khóa.

## 4. Encoding / kiểu xuống dòng
- Git lưu **LF** cho mọi tệp; bản làm việc trên máy này là **CRLF** (`core.autocrlf=true`). Khi ghi, giữ nguyên
  kiểu xuống dòng tệp đang có. Tránh `sed -i` của Git Bash vì nó đổi tệp sang LF.
- Ghi file bằng `node` + `fs.writeFileSync(path, data, 'utf8')`; tránh
  `Set-Content` / `Out-File` vì dễ hỏng tiếng Việt.
- `package.json` có `"type": "module"`.

## 5. Môi trường
- Không dùng `&&`; dùng `;` hoặc chạy từng lệnh.
- Mở app bằng `Start-Process explorer.exe -ArgumentList '"<đường dẫn exe>"'`
  để cửa sổ chắc chắn hiện trong phiên đăng nhập của người dùng.

## 6. Kiến trúc
- `src/core/` — engine thuần TS (lịch, Trạch Nhật, lá số). Không import React.
- `src/components/` — UI React; không tự tính lịch, chỉ gọi engine.
- `src/data/` — dữ liệu JSON (hồ sơ, cấu hình).
- Mọi công thức / điểm số phải có chú thích tiếng Việt ngắn gọn.

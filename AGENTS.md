# AGENTS.md — Lưu Nhật Các (LNC4TL)

> Quy ước bắt buộc cho mọi lần làm việc trong repo này.

## 1. Ngôn ngữ
- Báo cáo, giải thích và chú thích UI dùng **tiếng Việt**.
- Kết thúc mỗi báo cáo bằng **một câu hỏi gợi ý** cho bước tiếp theo.

## 2. RÀNG BUỘC BẮT BUỘC

### 2.1. Luôn lập Plan trước khi thực hiện
- Trước khi **sửa lỗi (bug fix) hay cập nhật/thêm tính năng mới** (trừ những câu lệnh tra cứu nhỏ hoặc sửa typo cực nhỏ), **BẮT BUỘC phải lập kế hoạch (Plan)** chi tiết rõ ràng (mục tiêu, kiến trúc, file cần sửa, luồng xử lý) dưới dạng artifact để người dùng review và ghi chú (note) trước khi bắt đầu sửa code.
- Sau khi người dùng duyệt plan mới bắt tay vào triển khai.

### 2.2. Làm việc nhóm đa nhánh & Dùng Code-Diff (`git diff`)
- Dự án có **nhiều người cùng tham gia**, nên mã nguồn có thể thay đổi giữa các phiên làm việc (cụ thể: **dew** đang phát triển trên nhánh `feat/mobile-coloros-ios`).
- Khi làm việc mobile, kiểm tra nhánh đang mở bằng `git branch --show-current`. Nếu đang ở nhánh khác, xem `git status --short --branch` rồi dùng `git switch feat/mobile-coloros-ios`. Nếu Git báo xung đột hoặc nhánh đang mở ở worktree khác, giữ các chỉnh sửa hiện có và kiểm tra `git worktree list` trước khi tiếp tục.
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
- Tránh ghi đè, hoàn tác hay xóa nhầm các thay đổi của thành viên khác; trước khi gộp nhánh hoặc chỉnh sửa vùng code chung với `feat/mobile-coloros-ios`, phải đối chiếu diff hai nhánh.

### 2.3. Luôn build lại và chạy lại phần mềm

Mỗi khi **thêm / sửa / xoá chức năng, tính năng** (bất kỳ thay đổi nào trong `src/`),
**không được dừng ở việc sửa code**. Phải làm đủ 4 bước, đúng thứ tự:

1. `npx tsc --noEmit -p tsconfig.json` → phải **0 lỗi**.
2. `npm run build` → build lại frontend vào `dist/`.
3. Build lại app Tauri + bộ cài NSIS (xem mục 3).
4. **Chạy lại phần mềm**: đóng tiến trình `lnc4tl` đang chạy (nếu có) rồi mở
   `src-tauri\target\release\lnc4tl.exe`, xác nhận cửa sổ "Lưu Nhật Các" hiện ra.

Chỉ báo "đã cập nhật" **sau khi** app mới chạy được. Báo cáo cần nêu: file đã sửa,
đường dẫn `.exe`, bộ cài NSIS và giờ build.

Chạy gộp toàn bộ quy trình:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\build-app.ps1
```

## 3. Cách build trên máy này
- Máy **không có `pnpm`** trên PATH, nhưng `tauri.conf.json` đặt
  `beforeBuildCommand: "pnpm build"` → **không sửa `tauri.conf.json`**.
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

## 4. Encoding / kiểu xuống dòng
- `src/core/trach_nhat_engine.ts`: **LF**.
- `src/components/TrachNhatPanel.tsx`: **CRLF** — giữ nguyên khi ghi.
- Ghi file bằng `node` + `fs.writeFileSync(path, data, 'utf8')`; tránh
  `Set-Content` / `Out-File` vì dễ hỏng tiếng Việt.
- `package.json` có `"type": "module"`.

## 5. Môi trường
- Windows, PowerShell 5.1, có Git repo đa nhánh (nhánh chính `main`, nhánh phát triển Mobile của dew `feat/mobile-coloros-ios`).
- Không dùng `&&`; dùng `;` hoặc chạy từng lệnh.
- Mở app bằng `Start-Process explorer.exe -ArgumentList '"<đường dẫn exe>"'`
  để cửa sổ chắc chắn hiện trong phiên đăng nhập của người dùng.

## 6. Kiến trúc
- `src/core/` — engine thuần TS (lịch, Trạch Nhật, lá số). Không import React.
- `src/components/` — UI React; không tự tính lịch, chỉ gọi engine.
- `src/data/` — dữ liệu JSON (hồ sơ, cấu hình).
- Mọi công thức / điểm số phải có chú thích tiếng Việt ngắn gọn.

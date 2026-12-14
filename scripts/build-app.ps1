# scripts/build-app.ps1 — Build lại Lưu Nhật Các và chạy lại app.
# Quy trình bắt buộc sau mỗi lần cập nhật chức năng / tính năng (xem AGENTS.md).
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root

function Step($n, $text) { Write-Host "== $n/5  $text ==" -ForegroundColor Cyan }

Step 1 'Kiểm tra TypeScript'
npx tsc --noEmit -p tsconfig.json
if ($LASTEXITCODE -ne 0) { throw 'TypeScript còn lỗi — dừng build.' }

Step 2 'Build frontend (vite)'
npm run build
if ($LASTEXITCODE -ne 0) { throw 'Build frontend thất bại.' }

Step 3 'Đóng app đang chạy (nếu có)'
$exePath = Join-Path $root 'src-tauri\target\release\lnc4tl.exe'
$running = @(Get-Process lnc4tl -ErrorAction SilentlyContinue)
if ($running.Count -gt 0) {
  $running | Stop-Process -Force
  Write-Host ("Đã gửi lệnh đóng " + $running.Count + " tiến trình lnc4tl.")
} else {
  Write-Host 'Không có tiến trình lnc4tl nào đang chạy.'
}

# Chờ Windows nhả khoá file .exe trước khi build (tránh os error 5 / 32 / 1224).
$unlocked = $false
for ($i = 0; $i -lt 30; $i++) {
  Start-Sleep -Milliseconds 500
  if (-not (Get-Process lnc4tl -ErrorAction SilentlyContinue) -and (Test-Path -LiteralPath $exePath)) {
    try {
      $h = [System.IO.File]::Open($exePath, 'Open', 'ReadWrite', 'None')
      $h.Close()
      $unlocked = $true
      break
    } catch { }
  }
}
if (-not $unlocked -and (Test-Path -LiteralPath $exePath)) { throw "File .exe vẫn bị khoá, không build được." }
Write-Host 'File .exe đã được giải phóng.'

Step 4 'Build app Tauri + bộ cài NSIS'
# pnpm không có trên máy này → bỏ qua beforeBuildCommand gốc bằng config tạm.
$cfg = Join-Path $root '.tauri-build.json'
$json = '{"build":{"beforeBuildCommand":"echo frontend already built"}}'
[System.IO.File]::WriteAllText($cfg, $json, (New-Object System.Text.UTF8Encoding($false)))
try {
  npx tauri build -b nsis -c $cfg
  if ($LASTEXITCODE -ne 0) { throw 'Build Tauri thất bại.' }
} finally {
  if (Test-Path -LiteralPath $cfg) { Remove-Item -LiteralPath $cfg -Force }
}

Step 5 'Chạy lại phần mềm'
$gwStarter = Join-Path $root 'scripts\start-ai-gateway.ps1'
if (Test-Path -LiteralPath $gwStarter) {
  powershell -ExecutionPolicy Bypass -File $gwStarter
}
$exe = Join-Path $root 'src-tauri\target\release\lnc4tl.exe'
if (-not (Test-Path -LiteralPath $exe)) { throw "Không tìm thấy $exe" }

# Mở qua explorer để cửa sổ hiện trong phiên đăng nhập của người dùng.
Start-Process explorer.exe -ArgumentList ('"' + $exe + '"')

# Chờ tiến trình khởi động (tối đa 30s).
$proc = $null
for ($i = 0; $i -lt 30; $i++) {
  Start-Sleep -Seconds 1
  $proc = @(Get-Process lnc4tl -ErrorAction SilentlyContinue) | Select-Object -First 1
  if ($proc) { break }
}
if (-not $proc) { throw 'App không khởi động được sau khi build.' }

# Chờ thêm để cửa sổ chính hiện ra (chỉ để báo cáo, không làm fail build).
$win = $null
for ($i = 0; $i -lt 20; $i++) {
  Start-Sleep -Seconds 1
  $win = @(Get-Process lnc4tl -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 }) | Select-Object -First 1
  if ($win) { break }
}

$info = Get-Item -LiteralPath $exe
# Bộ cài mới nhất (tên chứa số phiên bản lấy từ tauri.conf.json)
$nsis = (Get-ChildItem -LiteralPath (Join-Path $root 'src-tauri\target\release\bundle\nsis') -Filter '*_x64-setup.exe' | Sort-Object LastWriteTime | Select-Object -Last 1).FullName
Write-Host ''
Write-Host 'XONG — đã build và chạy lại app.' -ForegroundColor Green
Write-Host ('  EXE  : ' + $exe + '  (' + $info.LastWriteTime.ToString('dd/MM/yyyy HH:mm') + ')')
Write-Host ('  NSIS : ' + $nsis)
Write-Host ('  PID  : ' + $proc.Id + $(if ($win) { '  (cửa sổ chính đã hiện)' } else { '  (chưa thấy cửa sổ - kiểm tra thanh taskbar)' }))

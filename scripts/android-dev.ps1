# scripts/android-dev.ps1 — Chạy Lưu Nhật Các ở chế độ dev trên điện thoại Android (tauri android dev).
# Sửa giao diện là điện thoại tự cập nhật; log Rust/JS hiện ngay trong cửa sổ này.
#
# Cách dùng:
#   powershell -ExecutionPolicy Bypass -File scripts\android-dev.ps1          # điện thoại cắm USB (khuyên dùng)
#   powershell -ExecutionPolicy Bypass -File scripts\android-dev.ps1 -Wifi    # điện thoại kết nối adb qua Wi-Fi
#   powershell -ExecutionPolicy Bypass -File scripts\android-dev.ps1 -Device <serial>  # khi có nhiều thiết bị
param(
  [switch]$Wifi,
  [string]$Device = ''
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root

# 1. Biến môi trường: ưu tiên giá trị đã có, nếu thiếu thì dùng vị trí cài mặc định trên máy này.
function Set-EnvDefault($name, $fallback) {
  $v = [Environment]::GetEnvironmentVariable($name, 'Process')
  if (-not $v) { $v = [Environment]::GetEnvironmentVariable($name, 'User') }
  if (-not $v) { $v = $fallback }
  if (-not (Test-Path -LiteralPath $v)) { throw "Không tìm thấy $name tại '$v'." }
  Set-Item -Path "Env:$name" -Value $v
  Write-Host "$name = $v"
}
Set-EnvDefault 'JAVA_HOME' 'C:\Users\Admin\Android\jdk-17'
Set-EnvDefault 'ANDROID_HOME' 'C:\Users\Admin\Android\Sdk'
$ndkFallback = Get-ChildItem -LiteralPath (Join-Path $env:ANDROID_HOME 'ndk') -Directory -ErrorAction SilentlyContinue |
  Sort-Object { [version]$_.Name } | Select-Object -Last 1 -ExpandProperty FullName
Set-EnvDefault 'NDK_HOME' $ndkFallback
$env:Path = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:Path"

# 2. Kiểm tra điện thoại đã kết nối adb (trạng thái 'device').
$adb = Join-Path $env:ANDROID_HOME 'platform-tools\adb.exe'
& $adb start-server | Out-Null
$lines = & $adb devices | Select-Object -Skip 1 | Where-Object { $_.Trim() }
$ready = @($lines | Where-Object { $_ -match '\tdevice$' } | ForEach-Object { ($_ -split '\t')[0] })
$unauth = @($lines | Where-Object { $_ -match '\tunauthorized$' })
if ($unauth.Count -gt 0) { Write-Warning 'Có thiết bị chưa cho phép gỡ lỗi: bấm "Cho phép" trên điện thoại rồi chạy lại.' }
if ($ready.Count -eq 0) {
  throw 'Chưa có điện thoại nào kết nối adb. Cắm cáp USB (chế độ Truyền tệp, bật Gỡ lỗi USB) hoặc ghép nối Gỡ lỗi qua Wi-Fi.'
}
# Gỡ lỗi Wi-Fi hay tạo 2 kết nối cho cùng một máy (IP:cổng và tên mDNS); Tauri sẽ hỏi chọn máy và treo.
# Gộp theo số serial phần cứng (ro.serialno): giữ 1 kết nối (ưu tiên -Device, rồi IP:cổng), ngắt các kết nối trùng.
$bySerial = @{}
foreach ($s in $ready) {
  $hw = (& $adb -s $s shell getprop ro.serialno 2>$null | Out-String).Trim()
  if (-not $hw) { $hw = $s }
  if (-not $bySerial.ContainsKey($hw)) { $bySerial[$hw] = @() }
  $bySerial[$hw] += $s
}
$kept = @()
foreach ($hw in $bySerial.Keys) {
  $group = @($bySerial[$hw])
  # `adb disconnect` chỉ ngắt được kết nối dạng IP:cổng (tên mDNS bị gắn thêm :5555 nên báo lỗi),
  # nên giữ kết nối không phải IP (mDNS / USB) nếu có, và ngắt các kết nối IP:cổng trùng.
  $ipRe = '^\d+\.\d+\.\d+\.\d+:\d+$'
  $keep = $group | Where-Object { $_ -notmatch $ipRe } | Select-Object -First 1
  if (-not $keep) { $keep = $group | Where-Object { $_ -eq $Device } | Select-Object -First 1 }
  if (-not $keep) { $keep = $group[0] }
  foreach ($dup in $group | Where-Object { $_ -ne $keep }) {
    if ($dup -match $ipRe) { & $adb disconnect $dup | Out-Null }
    Write-Host "Ngắt kết nối trùng: $dup (cùng máy với $keep)"
  }
  if ($group -contains $Device) { $Device = $keep }
  $kept += $keep
}
$ready = $kept
if ($Device) {
  if ($ready -notcontains $Device) { throw "Không thấy thiết bị '$Device'. Đang có: $($ready -join ', ')" }
} elseif ($ready.Count -gt 1) {
  throw "Có nhiều thiết bị ($($ready -join ', ')). Chạy lại với -Device <serial>."
} else {
  $Device = $ready[0]
}
Write-Host "Thiết bị: $Device" -ForegroundColor Cyan

# 3. Config tạm: máy không có pnpm nên thay beforeDevCommand bằng npm (không sửa tauri.conf.json).
$cfg = Join-Path $root '.tauri-android-dev.json'
node -e "require('fs').writeFileSync(process.argv[1], JSON.stringify({build:{beforeDevCommand:'npm run dev'}}), 'utf8')" $cfg

# 4. Chạy dev. Trên Windows Tauri mặc định cho điện thoại tải giao diện qua IP LAN của PC.
#    Mặc định (USB): chuyển cổng dev 1420 (Vite) và 1421 (HMR) qua cáp bằng adb reverse,
#    rồi trỏ devUrl về 127.0.0.1, nên không phụ thuộc router.
#    -Wifi: điện thoại tải giao diện qua IP LAN của PC (cần router cho phép máy Wi-Fi gặp máy dây).
$env:ANDROID_SERIAL = $Device
$tauriArgs = @('tauri', 'android', 'dev', '-c', $cfg)
if (-not $Wifi) {
  foreach ($port in 1420, 1421) { & $adb -s $Device reverse "tcp:$port" "tcp:$port" | Out-Null }
  Write-Host 'Đã chuyển cổng 1420/1421 qua USB (adb reverse).' -ForegroundColor Cyan
  $tauriArgs += @('--host', '127.0.0.1')
} else {
  $ip = Get-NetIPAddress -AddressFamily IPv4 |
    Where-Object { $_.IPAddress -like '192.168.*' -or $_.IPAddress -like '10.*' } |
    Select-Object -First 1 -ExpandProperty IPAddress
  if (-not $ip) { throw 'Không tìm được IP LAN của PC.' }
  Write-Host "Dev server qua Wi-Fi: http://${ip}:1420" -ForegroundColor Cyan
  $tauriArgs += @('--host', $ip)
}
try {
  npx @tauriArgs
} finally {
  Remove-Item -LiteralPath $cfg -Force -ErrorAction SilentlyContinue
}

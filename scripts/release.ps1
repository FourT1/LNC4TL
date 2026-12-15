# scripts/release.ps1 — Phát hành bản mới của Lưu Nhật Các lên GitHub Releases.
# Build APK Android đã ký, gắn tag, push và tạo Release kèm tệp APK.
# Từ 0.2.1 ưu tiên điện thoại: mặc định KHÔNG build bộ cài Windows.
# Thêm -WithWindows nếu muốn build và đính kèm cả bộ cài Windows (NSIS).
# App trên máy người dùng tự thấy bản mới (src/core/updater.ts đọc Release mới nhất).
#
# Cách chạy (trên nhánh main, không còn thay đổi chưa commit):
#   powershell -ExecutionPolicy Bypass -File scripts\release.ps1 -Version 0.2.1 -Changelog "Nội dung thay đổi"
# Chỉ build thử, không commit/push/tạo Release:
#   powershell -ExecutionPolicy Bypass -File scripts\release.ps1 -Version 0.2.1 -Changelog "thử" -NoPublish
#
# Cần trước (làm một lần): scripts\android-keystore.ps1 (tạo khóa ký), cài gh và chạy "gh auth login".
param(
  [Parameter(Mandatory = $true)][string]$Version,
  [Parameter(Mandatory = $true)][string]$Changelog,
  [switch]$NoPublish,
  [switch]$WithWindows
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root

function Step($text) { Write-Host ''; Write-Host "== $text ==" -ForegroundColor Cyan }
function Write-Utf8NoBom($path, $text) {
  [System.IO.File]::WriteAllText($path, $text, (New-Object System.Text.UTF8Encoding($false)))
}

$KeyFile  = Join-Path $env:USERPROFILE 'LNC-keystore\lnc4tl-upload.jks'
$KeyAlias = 'upload'
$confPath = Join-Path $root 'src-tauri\tauri.conf.json'
$outDir   = Join-Path $root 'dist-release'
$apkName  = "LuuNhatCac-$Version.apk"
$exeName  = "LuuNhatCac-$Version-setup.exe"

# ---------------------------------------------------------------------------
Step '1. Kiểm tra trước khi build'
if ($Version -notmatch '^\d+\.\d+\.\d+$') { throw "Phiên bản phải dạng x.y.z (ví dụ 0.2.1), nhận được '$Version'." }
$conf = [System.IO.File]::ReadAllText($confPath)
if ($conf -notmatch '"version"\s*:\s*"(\d+\.\d+\.\d+)"') { throw 'Không đọc được version trong tauri.conf.json.' }
$current = $Matches[1]
if ([version]$Version -lt [version]$current) { throw "Phiên bản mới ($Version) nhỏ hơn bản hiện tại ($current)." }
Write-Host "Phiên bản: $current -> $Version"

if (-not (Test-Path -LiteralPath $KeyFile)) {
  throw "Chưa có khóa ký tại $KeyFile. Chạy scripts\android-keystore.ps1 trước."
}

$gh = $null
if (-not $NoPublish) {
  $branch = (git rev-parse --abbrev-ref HEAD).Trim()
  if ($branch -ne 'main') { throw "Phải phát hành từ nhánh main (đang ở '$branch')." }
  # So nội dung (git diff), bỏ qua tệp chỉ khác kiểu xuống dòng do công cụ build tự sinh lại
  $dirty = git -c core.safecrlf=false diff --name-only HEAD --
  if ($dirty) { throw ("Còn thay đổi chưa commit:" + [Environment]::NewLine + ($dirty -join [Environment]::NewLine)) }
  if (git tag --list "v$Version") { throw "Tag v$Version đã tồn tại." }
  $ghCmd = Get-Command gh -ErrorAction SilentlyContinue
  if ($ghCmd) { $gh = $ghCmd.Source } elseif (Test-Path 'C:\Program Files\GitHub CLI\gh.exe') { $gh = 'C:\Program Files\GitHub CLI\gh.exe' }
  if (-not $gh) { throw 'Chưa cài GitHub CLI. Chạy: winget install GitHub.cli' }
  & $gh auth status *> $null
  if ($LASTEXITCODE -ne 0) { throw 'GitHub CLI chưa đăng nhập. Chạy: gh auth login' }
}

# Mật khẩu khóa ký: hỏi mỗi lần, không lưu lại trên máy
$sec = Read-Host 'Mật khẩu khóa ký APK' -AsSecureString
$ksPass = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))
if (-not $ksPass) { throw 'Chưa nhập mật khẩu.' }

# Môi trường build Android (cùng mặc định với scripts\android-dev.ps1)
function Set-EnvDefault($name, $fallback) {
  $v = [Environment]::GetEnvironmentVariable($name, 'Process')
  if (-not $v) { $v = [Environment]::GetEnvironmentVariable($name, 'User') }
  if (-not $v) { $v = $fallback }
  if (-not $v -or -not (Test-Path -LiteralPath $v)) { throw "Không tìm thấy $name tại '$v'." }
  Set-Item -Path "Env:$name" -Value $v
}
Set-EnvDefault 'JAVA_HOME' 'C:\Users\Admin\Android\jdk-17'
Set-EnvDefault 'ANDROID_HOME' 'C:\Users\Admin\Android\Sdk'
$ndk = Get-ChildItem -LiteralPath (Join-Path $env:ANDROID_HOME 'ndk') -Directory -ErrorAction SilentlyContinue |
  Sort-Object { [version]$_.Name } | Select-Object -Last 1 -ExpandProperty FullName
Set-EnvDefault 'NDK_HOME' $ndk
$env:Path = "$env:JAVA_HOME\bin;$env:Path"

# ---------------------------------------------------------------------------
Step '2. Ghi số phiên bản (nguồn duy nhất: tauri.conf.json)'
$verRegex = New-Object System.Text.RegularExpressions.Regex('("version"\s*:\s*")\d+\.\d+\.\d+(")')
$newConf = $verRegex.Replace($conf, ('${1}' + $Version + '${2}'), 1)
Write-Utf8NoBom $confPath $newConf

$cfg = Join-Path $root '.tauri-build.json'
$ksProps = Join-Path $root 'src-tauri\gen\android\keystore.properties'
try {
  Step '3. Kiểm tra TypeScript + build frontend'
  npx tsc --noEmit -p tsconfig.json
  if ($LASTEXITCODE -ne 0) { throw 'TypeScript còn lỗi.' }
  npm run build
  if ($LASTEXITCODE -ne 0) { throw 'Build frontend thất bại.' }
  Write-Utf8NoBom $cfg '{"build":{"beforeBuildCommand":"echo frontend already built"}}'

  if ($WithWindows) {
    Step '4. Build bộ cài Windows (NSIS)'
    $running = @(Get-Process lnc4tl -ErrorAction SilentlyContinue)
    if ($running.Count -gt 0) { $running | Stop-Process -Force; Start-Sleep -Seconds 2 }
    npx tauri build -b nsis -c $cfg
    if ($LASTEXITCODE -ne 0) { throw 'Build Windows thất bại.' }
  } else {
    Step '4. Bỏ qua bộ cài Windows (thêm -WithWindows để build)'
  }

  Step '5. Build APK Android (arm64, ký bằng khóa phát hành)'
  # Tệp tạm cho Gradle (app/build.gradle.kts đọc); xoá ngay sau khi build
  $nl = "`n"
  $props = 'keyAlias=' + $KeyAlias + $nl +
           'password=' + $ksPass.Replace('\', '\\') + $nl +
           'storeFile=' + $KeyFile.Replace('\', '/') + $nl
  Write-Utf8NoBom $ksProps $props
  npx tauri android build --apk --target aarch64 -c $cfg
  if ($LASTEXITCODE -ne 0) { throw 'Build APK thất bại (sai mật khẩu khóa ký?).' }
} finally {
  if (Test-Path -LiteralPath $ksProps) { Remove-Item -LiteralPath $ksProps -Force }
  if (Test-Path -LiteralPath $cfg) { Remove-Item -LiteralPath $cfg -Force }
  $ksPass = $null
}

# ---------------------------------------------------------------------------
Step '6. Gom tệp phát hành'
New-Item -ItemType Directory -Force -Path $outDir | Out-Null
$apkSrc = Get-ChildItem -LiteralPath (Join-Path $root 'src-tauri\gen\android\app\build\outputs\apk') -Recurse -Filter '*-release.apk' |
  Sort-Object LastWriteTime | Select-Object -Last 1
if (-not $apkSrc) { throw 'Không tìm thấy APK release đã build.' }
$apkOut = Join-Path $outDir $apkName
Copy-Item -LiteralPath $apkSrc.FullName -Destination $apkOut -Force
Write-Host "APK : $apkOut"
# Danh sách tệp đính kèm Release: luôn có APK, thêm bộ cài Windows khi dùng -WithWindows
$assets = @($apkOut)
if ($WithWindows) {
  $exeSrc = Get-ChildItem -LiteralPath (Join-Path $root 'src-tauri\target\release\bundle\nsis') -Filter ('*_' + $Version + '_x64-setup.exe') |
    Select-Object -First 1
  if (-not $exeSrc) { throw 'Không tìm thấy bộ cài Windows đã build.' }
  $exeOut = Join-Path $outDir $exeName
  Copy-Item -LiteralPath $exeSrc.FullName -Destination $exeOut -Force
  Write-Host "EXE : $exeOut"
  $assets += $exeOut
}

if ($NoPublish) {
  Write-Host ''
  Write-Host 'Đã build xong (-NoPublish): không commit, không tạo Release.' -ForegroundColor Yellow
  Write-Host 'Lưu ý: tauri.conf.json đã đổi số phiên bản; hoàn tác bằng: git checkout -- src-tauri/tauri.conf.json'
  exit 0
}

# ---------------------------------------------------------------------------
Step '7. Commit, gắn tag, push'
# Máy chưa đặt danh tính git thì dùng danh tính mặc định của dự án (không sửa cấu hình git)
$gitId = @()
if (-not (git config user.email)) { $gitId = @('-c', 'user.name=LNC4TL', '-c', 'user.email=lnc4tl@local') }
git add -- $confPath
# Lần phát hành trùng số phiên bản đang ghi (ví dụ bản đầu 0.2.0) thì không có gì để commit
git diff --cached --quiet
if ($LASTEXITCODE -ne 0) {
  git @gitId commit -m "release: v$Version" -m $Changelog
  if ($LASTEXITCODE -ne 0) { throw 'Commit thất bại.' }
}
git @gitId tag -a "v$Version" -m "v$Version"
if ($LASTEXITCODE -ne 0) { throw 'Gắn tag thất bại.' }
git push origin main
if ($LASTEXITCODE -ne 0) { throw 'Push nhánh main thất bại.' }
git push origin "v$Version"
if ($LASTEXITCODE -ne 0) { throw 'Push tag thất bại.' }

Step '8. Tạo GitHub Release'
$notes = Join-Path $env:TEMP ('lnc-release-notes-' + $Version + '.md')
Write-Utf8NoBom $notes $Changelog
& $gh release create "v$Version" @assets --title "Lưu Nhật Các v$Version" --notes-file $notes
if ($LASTEXITCODE -ne 0) { throw 'Tạo Release thất bại (tag đã push; chạy lại lệnh gh release create bằng tay).' }
Remove-Item -LiteralPath $notes -Force

Write-Host ''
Write-Host "XONG — đã phát hành v$Version. App sẽ hỏi cập nhật ở lần mở tiếp theo." -ForegroundColor Green

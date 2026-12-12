# Tạo khóa ký APK cho Lưu Nhật Các (chạy MỘT lần trên PC của bạn).
# Khóa này dùng mãi về sau, kể cả khi lên Google Play: mất khóa là người dùng phải gỡ app cài lại.
# Cách chạy:  powershell -ExecutionPolicy Bypass -File scripts\android-keystore.ps1

$ErrorActionPreference = 'Stop'
$KeyDir   = Join-Path $env:USERPROFILE 'LNC-keystore'
$KeyFile  = Join-Path $KeyDir 'lnc4tl-upload.jks'
$Alias    = 'upload'
$Secrets  = 'https://github.com/FourT1/LNC4TL/settings/secrets/actions/new'

function Pause-Step($msg) { Write-Host ''; Read-Host "$msg  (Enter để tiếp tục)" | Out-Null }

# 1. Cần keytool (đi kèm Java)
$keytool = Get-Command keytool -ErrorAction SilentlyContinue
if (-not $keytool) {
    Write-Host 'Chưa có keytool (Java). Cài bằng lệnh sau rồi mở cửa sổ PowerShell MỚI và chạy lại script:' -ForegroundColor Yellow
    Write-Host '    winget install Microsoft.OpenJDK.17'
    exit 1
}

# 2. Không ghi đè khóa đã có
if (Test-Path $KeyFile) {
    Write-Host "Đã có khóa tại $KeyFile. Không tạo lại để tránh mất khóa cũ." -ForegroundColor Yellow
    Write-Host 'Muốn đưa lại lên GitHub thì xoá dòng kiểm tra này hoặc làm tay bước 4.'
    exit 1
}
New-Item -ItemType Directory -Force -Path $KeyDir | Out-Null

# 3. Mật khẩu (ít nhất 6 ký tự), nhập 2 lần
while ($true) {
    $p1 = Read-Host 'Đặt mật khẩu cho khóa (ít nhất 6 ký tự)' -AsSecureString
    $p2 = Read-Host 'Nhập lại mật khẩu' -AsSecureString
    $s1 = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($p1))
    $s2 = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($p2))
    if ($s1.Length -lt 6) { Write-Host 'Mật khẩu quá ngắn.' -ForegroundColor Red; continue }
    if ($s1 -ne $s2)      { Write-Host 'Hai lần nhập không khớp.' -ForegroundColor Red; continue }
    break
}

# Truyền mật khẩu qua biến môi trường để không lộ trên dòng lệnh
$env:LNC_KS_PASS = $s1
& keytool -genkeypair -v -keystore $KeyFile -storetype PKCS12 -keyalg RSA -keysize 2048 -validity 10000 `
    -alias $Alias -dname 'CN=Luu Nhat Cac, O=LNC4TL, C=VN' -storepass:env LNC_KS_PASS -keypass:env LNC_KS_PASS
Remove-Item Env:LNC_KS_PASS
if (-not (Test-Path $KeyFile)) { throw 'keytool không tạo được khóa.' }
Write-Host "Đã tạo khóa: $KeyFile" -ForegroundColor Green

# 4. Đưa lên GitHub Secrets (làm tay trên web, 3 secret)
$b64 = [Convert]::ToBase64String([IO.File]::ReadAllBytes($KeyFile))
Set-Clipboard -Value $b64
Write-Host ''
Write-Host 'Bước tiếp theo: thêm 3 secret trên GitHub. Trang thêm secret sẽ mở ra.' -ForegroundColor Cyan
Start-Process $Secrets
Pause-Step 'Secret 1: Name = ANDROID_KEYSTORE_BASE64, Secret = dán (Ctrl+V), nội dung đã có sẵn trong clipboard. Bấm "Add secret".'
Set-Clipboard -Value $Alias
Start-Process $Secrets
Pause-Step "Secret 2: Name = ANDROID_KEY_ALIAS, Secret = $Alias (đã có trong clipboard). Bấm ""Add secret""."
Set-Clipboard -Value ' '
Start-Process $Secrets
Pause-Step 'Secret 3: Name = ANDROID_KEYSTORE_PASSWORD, Secret = mật khẩu bạn vừa đặt (tự gõ). Bấm "Add secret".'

# 5. Backup
Write-Host ''
Write-Host 'QUAN TRỌNG: backup khóa ngay.' -ForegroundColor Yellow
Write-Host "  - Chép file $KeyFile lên Google Drive/USB (ít nhất 2 nơi)."
Write-Host '  - Lưu mật khẩu vào trình quản lý mật khẩu.'
Write-Host '  - Không commit file .jks vào repo.'
Start-Process explorer.exe -ArgumentList "`"$KeyDir`""
Write-Host ''
Write-Host 'Xong. Lần build CI tiếp theo sẽ ra APK đã ký.' -ForegroundColor Green

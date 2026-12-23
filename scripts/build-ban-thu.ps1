# scripts/build-ban-thu.ps1 — Build APK "LNC Thử" để thử trên điện thoại thật.
# Bản thử có mã ứng dụng riêng (com.lnc4tl.luunhatcac.thu) nên cài song song với app chính,
# không đụng dữ liệu của app chính. Ký bằng khóa debug, KHÔNG dùng để phát hành.
#
# Cách dùng:  powershell -ExecutionPolicy Bypass -File scripts\build-ban-thu.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root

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

npx tsc --noEmit -p tsconfig.json
if ($LASTEXITCODE -ne 0) { throw 'TypeScript còn lỗi.' }
npm run build
if ($LASTEXITCODE -ne 0) { throw 'Build frontend thất bại.' }

$cfg = Join-Path $root '.tauri-build.json'
[System.IO.File]::WriteAllText($cfg, '{"build":{"beforeBuildCommand":"echo frontend already built"}}', (New-Object System.Text.UTF8Encoding($false)))
$env:LNC_THU = '1'
try {
  npx tauri android build --apk --target aarch64 -c $cfg
  if ($LASTEXITCODE -ne 0) { throw 'Build APK thất bại.' }
} finally {
  Remove-Item Env:LNC_THU -ErrorAction SilentlyContinue
  if (Test-Path -LiteralPath $cfg) { Remove-Item -LiteralPath $cfg -Force }
}

$apk = Get-ChildItem -LiteralPath (Join-Path $root 'src-tauri\gen\android\app\build\outputs\apk') -Recurse -Filter '*-release.apk' |
  Sort-Object LastWriteTime | Select-Object -Last 1
if (-not $apk) { throw 'Không tìm thấy APK đã build.' }
$out = Join-Path $root 'dist-release\LNC-Thu.apk'
New-Item -ItemType Directory -Force -Path (Split-Path -Parent $out) | Out-Null
Copy-Item -LiteralPath $apk.FullName -Destination $out -Force
Write-Host "Bản thử: $out"

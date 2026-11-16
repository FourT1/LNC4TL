# scripts/publish-update.ps1 — Đóng gói và phát hành bản cập nhật mới lên Google Drive cho L
param(
  [string]$Version = "0.1.1",
  [string]$Changelog = "Cập nhật tính năng mới & tối ưu trải nghiệm người dùng",
  [string]$WebAppUrl = "https://script.google.com/macros/s/AKfycbzopJ0nWuJNO7A-bKLbX1OoVoucgJfvw8dJTXwjLer8haz2_8DPzrg9pLu4SrJGVZEWMQ/exec"
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " PHÁT HÀNH BẢN CẬP NHẬT MỚI (LNC4TL v$Version)" -ForegroundColor Yellow
Write-Host " Nội dung: $Changelog" -ForegroundColor White
Write-Host "==========================================================" -ForegroundColor Cyan

# 1. Cập nhật version.ts
$versionFile = Join-Path $root "src\core\version.ts"
$todayStr = (Get-Date).ToString("dd/MM/yyyy")
$versionContent = @"
// ============================================================================
// version.ts — Quản lý phiên bản phần mềm & Thông tin cập nhật (LNC4TL)
// ============================================================================

export const CURRENT_APP_VERSION = '$Version';
export const CURRENT_BUILD_DATE = '$todayStr';

export interface AppVersionInfo {
  latestVersion: string;
  downloadUrl?: string;
  changelog?: string;
  releasedAt?: string;
}

export function compareVersions(v1: string, v2: string): number {
  const parts1 = (v1 || '').replace(/^[^\d]*/, '').split('.').map((p) => parseInt(p, 10) || 0);
  const parts2 = (v2 || '').replace(/^[^\d]*/, '').split('.').map((p) => parseInt(p, 10) || 0);
  const maxLen = Math.max(parts1.length, parts2.length);

  for (let i = 0; i < maxLen; i++) {
    const num1 = parts1[i] ?? 0;
    const num2 = parts2[i] ?? 0;
    if (num1 > num2) return 1;
    if (num1 < num2) return -1;
  }
  return 0;
}

export function isNewerVersionAvailable(latestVersion: string): boolean {
  if (!latestVersion) return false;
  return compareVersions(latestVersion, CURRENT_APP_VERSION) > 0;
}
"@
[System.IO.File]::WriteAllText($versionFile, $versionContent, (New-Object System.Text.UTF8Encoding($false)))
Write-Host "[1/4] Đã cập nhật phiên bản mã nguồn lên v$Version." -ForegroundColor Green

# 2. Build lại toàn bộ ứng dụng và tạo bộ cài mới
Write-Host "[2/4] Tiến hành đóng gói bộ cài mới..." -ForegroundColor Cyan
& powershell -ExecutionPolicy Bypass -File (Join-Path $root "scripts\build-app.ps1")

# 3. Tạo file app_version.json
$distFolder = Join-Path $root "src-tauri\target\release\bundle\nsis"
$setupExe = Join-Path $distFolder "Lưu Nhật Các_0.1.0_x64-setup.exe"
if (-not (Test-Path -LiteralPath $setupExe)) {
  $setupExe = (Get-ChildItem -Path $distFolder -Filter "*setup.exe" | Select-Object -First 1).FullName
}

$versionInfoObj = @{
  latestVersion = $Version
  downloadUrl = "https://drive.google.com/drive/folders/17V6Jeidteu1MHIiThNnS0_OnNGHVKHm2?usp=sharing"
  changelog = $Changelog
  releasedAt = (Get-Date).ToString("dd/MM/yyyy HH:mm")
}
$versionInfoJson = $versionInfoObj | ConvertTo-Json -Compress

# 4. Gửi tín hiệu thông báo cập nhật lên Web App Google Drive
Write-Host "[3/4] Thông báo phiên bản mới lên Google Apps Script Web App..." -ForegroundColor Cyan
try {
  $payload = @{
    action = "publish_update"
    versionInfo = $versionInfoObj
  } | ConvertTo-Json -Compress

  $response = Invoke-RestMethod -Uri $WebAppUrl -Method Post -Body $payload -ContentType "text/plain;charset=utf-8"
  Write-Host "[4/4] ĐÃ PHÁT HÀNH THÀNH CÔNG!" -ForegroundColor Green
  Write-Host "Máy của L sẽ tự động nhận diện và hiển thị thông báo bản mới v$Version khi mở ứng dụng." -ForegroundColor Yellow
} catch {
  Write-Host "Không thể gửi trực tiếp qua mạng, bạn có thể copy file cài đặt lên Google Drive." -ForegroundColor Yellow
}

Write-Host "Bộ cài đặt mới tại: $setupExe" -ForegroundColor Cyan

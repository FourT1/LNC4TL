# scripts/start-ai-gateway.ps1 — Khởi động (hoặc khởi động lại bản mới nhất) LNC AI Proxy/Gateway
$ErrorActionPreference = 'Continue'
$root = Split-Path -Parent $PSScriptRoot
$gatewayScript = Join-Path $root 'scripts\ai-gateway\server.mjs'

# Đóng tiến trình node đang giữ cổng 8787 (nếu có) để luôn nạp code Gateway mới nhất
try {
  $conns = Get-NetTCPConnection -LocalPort 8787 -State Listen -ErrorAction SilentlyContinue
  foreach ($c in $conns) {
    if ($c.OwningProcess -gt 0) {
      Stop-Process -Id $c.OwningProcess -Force -ErrorAction SilentlyContinue
    }
  }
  Start-Sleep -Milliseconds 300
} catch {
  # ignore
}

if (Test-Path -LiteralPath $gatewayScript) {
  Start-Process -FilePath 'node' -ArgumentList @($gatewayScript) -WorkingDirectory $root -WindowStyle Hidden
  Start-Sleep -Milliseconds 800
  try {
    $res = Invoke-RestMethod -Uri 'http://127.0.0.1:8787/health' -Method Get -TimeoutSec 3 -ErrorAction Stop
    if ($res -and $res.ok) {
      Write-Host "[AI-Gateway v2] Đã khởi động tại http://127.0.0.1:8787 (model: $($res.defaultModel) -> $($res.mappedUpstreamModel))." -ForegroundColor Green
    }
  } catch {
    Write-Host "[AI-Gateway v2] Đã gửi lệnh khởi động nền scripts/ai-gateway/server.mjs" -ForegroundColor Yellow
  }
}

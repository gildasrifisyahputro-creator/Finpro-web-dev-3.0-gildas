$ErrorActionPreference = "Stop"

Set-Location (Split-Path $PSScriptRoot -Parent)

$pidFile = Join-Path $PSScriptRoot "frontend-prod.pid"

if (-not (Test-Path $pidFile)) {
  Write-Host "Tidak ada PID file. Frontend production belum dijalankan."
  exit 0
}

$pid = Get-Content $pidFile -ErrorAction SilentlyContinue
if ($pid -and (Get-Process -Id $pid -ErrorAction SilentlyContinue)) {
  Stop-Process -Id $pid -Force
  Write-Host "Frontend production dihentikan."
} else {
  Write-Host "Proses sudah tidak aktif."
}

Remove-Item $pidFile -ErrorAction SilentlyContinue
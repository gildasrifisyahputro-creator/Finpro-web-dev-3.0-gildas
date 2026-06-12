$ErrorActionPreference = "Stop"

Set-Location (Split-Path $PSScriptRoot -Parent)

$env:PORT = if ($env:PORT) { $env:PORT } else { "3000" }
$pidFile = Join-Path $PSScriptRoot "frontend-prod.pid"
$logFile = Join-Path $PSScriptRoot "frontend-prod.log"

if (Test-Path $pidFile) {
  $existingPid = Get-Content $pidFile -ErrorAction SilentlyContinue
  if ($existingPid -and (Get-Process -Id $existingPid -ErrorAction SilentlyContinue)) {
    Write-Host "Frontend sudah berjalan dengan PID $existingPid."
    Write-Host "Log: $logFile"
    exit 0
  }

  Remove-Item $pidFile -ErrorAction SilentlyContinue
}

if (-not (Test-Path (Join-Path $PWD "node_modules"))) {
  throw "node_modules belum ada. Jalankan npm install dulu di folder frontend."
}

$nextBinary = Join-Path $PWD "node_modules\.bin\next.cmd"

$process = Start-Process -FilePath $nextBinary `
  -ArgumentList @("start", "-p", $env:PORT) `
  -WorkingDirectory $PWD `
  -PassThru `
  -WindowStyle Hidden `
  -RedirectStandardOutput $logFile `
  -RedirectStandardError $logFile

Set-Content -Path $pidFile -Value $process.Id
Write-Host "Frontend production berjalan di http://localhost:$env:PORT"
Write-Host "PID: $($process.Id)"
Write-Host "Log: $logFile"
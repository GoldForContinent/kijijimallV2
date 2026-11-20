# Starts PataKaribu detached so it survives the calling shell.
# Usage:  powershell -ExecutionPolicy Bypass -File scripts/start.ps1

$root = Split-Path -Parent $PSScriptRoot
$log  = Join-Path $env:TEMP "patakaribu-server.log"
$err  = Join-Path $env:TEMP "patakaribu-server.err.log"

# stop whatever is on 3000 first
Get-Process -Name node -ErrorAction SilentlyContinue |
  Where-Object { $_.Path -and $_.StartTime -gt (Get-Date).AddHours(-12) } |
  ForEach-Object { try { Stop-Process -Id $_.Id -Force -ErrorAction SilentlyContinue } catch {} }
Start-Sleep -Seconds 1

$proc = Start-Process -FilePath "cmd.exe" `
  -ArgumentList "/c", "npx next start > `"$log`" 2>&1" `
  -WorkingDirectory $root `
  -WindowStyle Hidden `
  -PassThru

Write-Output "started pid=$($proc.Id) log=$log"
Start-Sleep -Seconds 12

try {
  $r = Invoke-WebRequest -Uri "http://localhost:3000" -UseBasicParsing -TimeoutSec 10
  Write-Output "HTTP $($r.StatusCode) on http://localhost:3000"
} catch {
  Write-Output "not up yet: $($_.Exception.Message)"
  if (Test-Path $log) { Get-Content $log -Tail 20 }
}

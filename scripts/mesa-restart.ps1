$conn = Get-NetTCPConnection -LocalPort 18790 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if ($conn) {
  Stop-Process -Id $conn.OwningProcess -Force -ErrorAction SilentlyContinue
  Start-Sleep -Seconds 1
}
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
node app/src/server.js
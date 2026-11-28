$ErrorActionPreference = "SilentlyContinue"
$root = Split-Path -Parent $PSScriptRoot
$port = 18790
$base = "http://127.0.0.1:$port"

function Test-MesaSaudavel {
  try {
    $r = Invoke-WebRequest -Uri "$base/api/saude" -Headers @{ Accept = "application/json" } -TimeoutSec 2 -UseBasicParsing
    $d = $r.Content | ConvertFrom-Json
    return ($d.ok -eq $true -and [int]$d.apiRev -ge 2)
  } catch {
    return $false
  }
}

if (Test-MesaSaudavel) {
  Write-Host "Mesa Guru em $base"
  exit 0
}

$conn = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if ($conn) {
  Stop-Process -Id $conn.OwningProcess -Force -ErrorAction SilentlyContinue
  Start-Sleep -Seconds 1
}

Set-Location $root
node app/src/server.js
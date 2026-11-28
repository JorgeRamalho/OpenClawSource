# Roda após OPENROUTER_API_KEY existir em config/providers.env.local ou no ambiente.
# Uso interno da formação; não imprime a chave.
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
& "$root\scripts\switch-cloud-provider.ps1" -Provider openrouter
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Write-Host "Concluido. Modelo atual:"
openclaw models status --plain
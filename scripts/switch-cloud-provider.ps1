#Requires -Version 5.1
param(
  [ValidateSet("openrouter", "openai", "anthropic", "groq", "deepseek", "gemini")]
  [string]$Provider = "openrouter",
  [string]$Model = "",
  [string]$EnvFile = "",
  [switch]$KeepOllamaFallback,
  [switch]$SkipAgentTest
)

$ErrorActionPreference = "Stop"
$repoRoot = Split-Path -Parent $PSScriptRoot
$defaultEnvFile = Join-Path $repoRoot "config\providers.env.local"

function Import-DotEnv([string]$Path) {
  if (-not (Test-Path $Path)) { return }
  foreach ($line in [System.IO.File]::ReadLines($Path)) {
    if ($line -match "^\s*#" -or $line -match "^\s*$") { continue }
    if ($line -match "^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$") {
      $name = $Matches[1]
      $value = $Matches[2].Trim().Trim('"').Trim("'")
      if ($value) { Set-Item -Path "Env:$name" -Value $value }
    }
  }
}

$providerMap = @{
  openrouter = @{
    Env        = "OPENROUTER_API_KEY"
    PasteId    = "openrouter"
    Onboard    = "openrouter-api-key"
    OnboardKey = "--openrouter-api-key"
    DefaultModel = "openrouter/anthropic/claude-3.5-haiku"
  }
  openai = @{
    Env        = "OPENAI_API_KEY"
    PasteId    = "openai"
    Onboard    = "openai-api-key"
    OnboardKey = "--openai-api-key"
    DefaultModel = "openai/gpt-4o-mini"
  }
  anthropic = @{
    Env        = "ANTHROPIC_API_KEY"
    PasteId    = "anthropic"
    Onboard    = "anthropic-api-key"
    OnboardKey = "--anthropic-api-key"
    DefaultModel = "anthropic/claude-sonnet-4-0"
  }
  groq = @{
    Env        = "GROQ_API_KEY"
    PasteId    = "groq"
    Onboard    = "groq-api-key"
    OnboardKey = "--groq-api-key"
    DefaultModel = "groq/llama-3.3-70b-versatile"
  }
  deepseek = @{
    Env        = "DEEPSEEK_API_KEY"
    PasteId    = "deepseek"
    Onboard    = "deepseek-api-key"
    OnboardKey = "--deepseek-api-key"
    DefaultModel = "deepseek/deepseek-chat"
  }
  gemini = @{
    Env        = "GEMINI_API_KEY"
    PasteId    = "google"
    Onboard    = "gemini-api-key"
    OnboardKey = "--gemini-api-key"
    DefaultModel = "google/gemini-2.0-flash"
  }
}

$cfg = $providerMap[$Provider]
if (-not $cfg) { throw "Provedor desconhecido: $Provider" }

if ($EnvFile) {
  Import-DotEnv (Resolve-Path $EnvFile)
} elseif (Test-Path $defaultEnvFile) {
  Import-DotEnv $defaultEnvFile
}

$envName = $cfg.Env
$apiKey = [Environment]::GetEnvironmentVariable($envName, "Process")
if (-not $apiKey) {
  throw @"
Nenhuma chave em `$env:$envName.
Defina a variável de usuário no Windows ou crie config/providers.env.local a partir de config/providers.env.example.
Depois rode de novo:
  powershell -File scripts/switch-cloud-provider.ps1 -Provider $Provider
"@
}

$targetModel = if ($Model) { $Model } else { $cfg.DefaultModel }
Write-Host "Provedor: $Provider"
Write-Host "Modelo alvo: $targetModel"
Write-Host "Gateway: tentando gravar credencial com paste-api-key (gateway pode continuar no ar)..."

$paste = $apiKey | openclaw models auth paste-api-key --provider $cfg.PasteId 2>&1
if ($LASTEXITCODE -ne 0) {
  Write-Host "paste-api-key falhou; tentando onboarding offline com o gateway parado..."
  openclaw gateway stop 2>&1 | Out-Null
  Start-Sleep -Seconds 8
  $workspace = (Join-Path $repoRoot "").Replace("\", "/")
  $onboardArgs = @(
    "onboard", "--non-interactive", "--accept-risk",
    "--mode", "local",
    "--workspace", $workspace,
    "--auth-choice", $cfg.Onboard,
    $cfg.OnboardKey, $apiKey,
    "--secret-input-mode", "ref",
    "--skip-bootstrap", "--skip-daemon", "--skip-channels", "--skip-skills",
    "--skip-search", "--skip-hooks", "--skip-ui", "--skip-health"
  )
  & openclaw @onboardArgs
  if ($LASTEXITCODE -ne 0) { throw "Onboarding do provedor falhou." }
  openclaw gateway start 2>&1 | Out-Null
  Start-Sleep -Seconds 15
}

Write-Host "Ativando modelo primario..."
openclaw models set $targetModel
if ($LASTEXITCODE -ne 0) {
  Write-Host "Aviso: models set falhou para $targetModel. Liste opcoes com: openclaw models list"
}

if ($KeepOllamaFallback) {
  openclaw models fallbacks add "ollama/qwen3.5:4b" 2>&1 | Out-Null
}

Write-Host ""
openclaw agents list
Write-Host ""
openclaw models status --plain

if (-not $SkipAgentTest) {
  Write-Host ""
  Write-Host "Teste operacional (pode levar 1-2 min com nuvem)..."
  node "$repoRoot\scripts\verify-agent-operacao.mjs"
  if ($LASTEXITCODE -ne 0) {
    Write-Host "O agente respondeu, mas a mesa Garra nao refletiu o registro. Veja docs/08-provedor-nuvem.md"
    exit 1
  }
  Write-Host "Prova na mesa Garra: OK"
}
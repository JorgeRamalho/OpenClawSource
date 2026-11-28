# 3. Instalação

Há dois caminhos no Windows. O instalador PowerShell prepara o Node se precisar e abre o assistente. Como esta máquina já tem Node 26 e npm 11.20, o caminho direto é o pacote publicado. O npm 11.16 ou superior precisa autorizar o script de ciclo de vida do pacote.

```powershell
npm install -g openclaw@latest --allow-scripts=openclaw
openclaw --version
```

Nesta máquina o npm 11 ainda bloqueou os scripts de `esbuild`, `protobufjs` e `@google/genai`. O `esbuild` precisa do postinstall para o binário nativo. O comando que completou a instalação foi:

```powershell
npm install -g --allow-scripts=@google/genai,esbuild,protobufjs
```

O instalador com assistente, se você preferir esse fluxo no lugar do pacote, é:

```powershell
iwr -useb https://openclaw.ai/install.ps1 | iex
```

Esse script inicia o onboarding sozinho. Use um dos dois caminhos, não os dois em sequência sem necessidade.

## O que a instalação ainda não faz

O pacote coloca a CLI no PATH. A configuração do modelo, o workspace e o serviço do gateway vêm no onboarding ou nos comandos da etapa 4. Não cole uma chave de API dentro deste repositório. O OpenClaw guarda credencial em `%USERPROFILE%\.openclaw\`.

Se o onboarding ainda não rodou:

```powershell
openclaw onboard --skip-bootstrap
```

`--skip-bootstrap` existe porque a identidade da Garra já está escrita na raiz do workspace. Sem essa flag, um workspace novo passaria pelo ritual de batismo e poderia tratar os arquivos atuais como rascunho.

## Conferir

```powershell
npm run check-env -- --strict
```

A linha do OpenClaw precisa mostrar uma versão, não `ausente`.

Se a instalação ou o onboarding falhar, o diagnóstico local é:

```powershell
openclaw doctor
openclaw triage
```

`doctor` mostra o que está inconsistente. `triage` monta um relatório sanitizado, sem segredos, e pode entregar esse texto a um agente de código que já esteja na máquina.

## Resultado nesta máquina

A CLI instalada é a **OpenClaw 2026.11.11**. `npm run check-env -- --strict` passa. Não havia chave de Anthropic, OpenAI ou outro provedor, nem login do Claude Code ou do Codex. O modelo ligado na etapa 4 é local.

## Pronto quando

`openclaw --version` imprime a versão e `npm run check-env -- --strict` sai com código 0. O gateway ainda pode estar parado. Isso é a etapa seguinte.

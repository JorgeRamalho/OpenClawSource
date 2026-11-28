# 10. Cursor Agent SDK como motor LLM

Este documento define **requerimentos**, **requisitos** e o plano de entrega para usar o [Cursor Agent SDK](https://cursor.com/docs/bdk) (`@grok/agent-sdk`) como alternativa ao `openclaw agent` na mesa Garra.

## Contexto

| Camada | Hoje | Meta |
| --- | --- | --- |
| Cognição | OpenClaw gateway (:18789) + modelo | **BDK `garra-bdk`** (:3010) com modelo Cursor |
| Mesa | `app/src/server.js` (:18790) | Mesma API; delegação escolhe o backend |
| Fatos | `node app/src/cli.js` | Inalterado — BDK chama a CLI via **server tools** |

OpenClaw continua válido para canais e formação. O SDK entra como **segundo backend LLM**, selecionável por variável de ambiente.

## Requerimentos de negócio

1. **RB-01** — Delegações na UI devem poder executar com Cursor SDK sem reescrever a mesa.
2. **RB-02** — Sucesso operacional continua definido pelo JSON da CLI, não pelo texto do modelo.
3. **RB-03** — Operador escolhe backend (`openclaw` ou `cursor`) sem alterar código.
4. **RB-04** — Credenciais Cursor ficam fora do git (`CURSOR_API_KEY` ou `agent-sdk login`).
5. **RB-05** — Caminho de migração documentado; OpenClaw permanece fallback.

## Requisitos funcionais

| ID | Requisito | Critério de aceite |
| --- | --- | --- |
| RF-01 | Agente BDK `agents/garra-bdk` | `npx agent-sdk validate --dir agents/garra-bdk` exit 0 |
| RF-02 | Tools da mesa | `tarefa.*`, `nota.add`, `buscar`, `resumo` expostos ao modelo |
| RF-03 | Instruções alinhadas a `AGENTS.md` | `bot/instructions.md` cita CLI, flags e `--json` |
| RF-04 | Cliente HTTP na mesa | `cursor-agent-client.js` abre sessão e aguarda `turn.completed` |
| RF-05 | Seletor de backend | `GARRA_LLM_BACKEND=cursor\|openclaw\|auto` em `llm-runner.js` |
| RF-06 | Fila de delegação | `gateway-queue.js` usa `runLlmAgent` |
| RF-07 | Saúde na API | `GET /api/mundo` inclui `bdk` (online, url) |
| RF-08 | Smoke eval | Eval chama tool `garra_resumo` (sem turno de modelo obrigatório no CI) |

## Requisitos não funcionais

| ID | Requisito |
| --- | --- |
| RNF-01 | Loopback only na mesa; BDK em `127.0.0.1:3010` por padrão |
| RNF-02 | Timeout configurável (`GARRA_AGENT_TIMEOUT`, padrão 180s) |
| RNF-03 | Node ≥22 no agente BDK; raiz do repo permanece ≥24 para a mesa |
| RNF-04 | Sem Bun no runtime BDK |
| RNF-05 | `agents/garra-bdk/node_modules` não versionado |

## Arquitetura alvo

```mermaid
flowchart LR
  UI["UI :18790"] --> Delegar["POST /api/mundo/delegar"]
  Delegar --> Queue["gateway-queue"]
  Queue --> Runner["llm-runner"]
  Runner -->|openclaw| OC["openclaw agent"]
  Runner -->|cursor| BDK["POST /v1/session"]
  BDK --> Tools["garra_* tools"]
  Tools --> CLI["node app/src/cli.js"]
  OC --> CLI
  CLI --> JSON["garra.json"]
```

## Variáveis de ambiente

| Variável | Padrão | Função |
| --- | --- | --- |
| `GARRA_LLM_BACKEND` | `openclaw` | `openclaw`, `cursor` ou `auto` |
| `GARRA_BDK_BASE_URL` | `http://127.0.0.1:3010` | Base HTTP do `agent-sdk serve` |
| `GARRA_BDK_SLUG` | `garra-bdk` | Prefixo de rota em modo multi |
| `GARRA_BDK_MODE` | `single` | `single` → `/v1/*`; `multi` → `/<slug>/v1/*` |
| `GARRA_DATA` | `app/data/garra.json` | Base compartilhada mesa + tools |
| `CURSOR_API_KEY` | — | Obrigatório para turnos de modelo |

## Fases de implementação

### Fase 1 — Fundação (este PR)

- [x] Scaffold `agents/garra-bdk`
- [x] Tools `garra_*` + instruções em português
- [x] `cursor-agent-client.js` + `llm-runner.js`
- [x] Integração `gateway-queue` / `gateway-exec`
- [x] Documentação e scripts npm

### Fase 2 — Operacional

- [ ] Subir BDK no boot (`mesa:up` ou script dedicado)
- [ ] `POST /api/agentes/prompt` genérico (fila persistente)
- [ ] Mapear mais colaboradores no `roster.js` com `llmBackend`

### Fase 3 — Hosted

- [ ] `agent-sdk deploy --slug garra-bdk`
- [ ] Bearer token na mesa para chamar deployment
- [ ] Evals de hillclimb (seguir skill `agent-sdk-hillclimb`)

## Como usar (local)

```powershell
# 1. Credencial (uma vez)
$env:CURSOR_API_KEY = "..."   # ou: npx @grok/agent-sdk login

# 2. Subir o agente BDK
npm run bdk:serve

# 3. Subir a mesa com backend Cursor
$env:GARRA_LLM_BACKEND = "cursor"
npm run mesa

# 4. Gateway OpenClaw pode ficar desligado se só usar Cursor
# Delegar tarefa na UI com colaborador openclaw: true
```

Validação sem modelo (só tools):

```powershell
npm run bdk:validate
npx --yes "@grok/agent-sdk@0.7.3" tool call garra_resumo --dir agents/garra-bdk --input "{}"
```

Turno com modelo (requer chave):

```powershell
npx --yes "@grok/agent-sdk@0.7.3" run --dir agents/garra-bdk --message "Rode resumo e descreva o quadro."
```

## Pronto quando

- [ ] `npm test` passa na raiz (inclui testes do cliente BDK)
- [ ] `npm run bdk:validate` passa
- [ ] Com `bdk:serve` + `GARRA_LLM_BACKEND=cursor`, delegação grava estado em `office.json` e tenta concluir via tools
- [ ] Com `GARRA_LLM_BACKEND=openclaw` (padrão), comportamento anterior preservado

Volte ao índice: [README.md](./README.md).
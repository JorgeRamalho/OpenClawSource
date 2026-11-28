# Orquestração — Cursor SDK (backlog executável)

Checklist derivado de [10-cursor-agent-sdk.md](./10-cursor-agent-sdk.md). Marque no PR ou na issue conforme entrega.

## Wave A — Fundação (entregue neste repositório)

| # | Tarefa | Owner sugerido | Status |
| --- | --- | --- | --- |
| A1 | Scaffold `agents/garra-bdk` + tools `garra_*` | agente infra | feito |
| A2 | `llm-runner` + `cursor-agent-client` | agente mesa | feito |
| A3 | API `/api/mundo` com `bdk` + `llmBackend` | agente mesa | feito |
| A4 | Documentação etapa 10 | docs | feito |
| A5 | Scripts `npm run bdk:*` | docs | feito |

## Wave B — Operador local (sua máquina)

| # | Tarefa | Comando / artefato |
| --- | --- | --- |
| B1 | Credencial Cursor | `npx @grok/agent-sdk login` ou `CURSOR_API_KEY` em `config/bdk.env.local` |
| B2 | Subir BDK | `npm run bdk:serve` |
| B3 | Mesa em modo cursor | `$env:GARRA_LLM_BACKEND='cursor'; npm run mesa` |
| B4 | Prova delegação | UI escritório → delegar → ver `office.json` + possível `tarefa.concluir` |
| B5 | Prova turno | `npx @grok/agent-sdk run --dir agents/garra-bdk --message "resumo da mesa"` |

## Wave C — Próximo código (fase 2)

| # | Tarefa | Critério |
| --- | --- | --- |
| C1 | `mesa:up` sobe BDK junto com `:18790` | script PowerShell / systemd |
| C2 | `POST /api/agentes/prompt` | fila persistente em JSON |
| C3 | Hillclimb evals | skill `agent-sdk-hillclimb` |
| C4 | Deploy hosted | `agent-sdk deploy --slug garra-bdk` |

## Dependências entre ondas

```mermaid
flowchart TD
  A[Wave A: código no git] --> B[Wave B: operador liga BDK]
  B --> C[Wave C: automação e nuvem]
```

Sem **B1–B2**, `GARRA_LLM_BACKEND=cursor` devolve `bdk_offline` na fila — comportamento esperado.
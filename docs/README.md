# Documentação da formação Garra

Índice dos materiais deste repositório, na ordem recomendada de leitura.

| # | Documento | Conteúdo |
| --- | --- | --- |
| 1 | [01-compreensao.md](01-compreensao.md) | Gateway, workspace, skills e mesa |
| 2 | [02-ambiente.md](02-ambiente.md) | Node, npm e checagem de ambiente |
| 3 | [03-instalacao.md](03-instalacao.md) | Instalação do OpenClaw |
| 4 | [04-configuracao.md](04-configuracao.md) | Gateway, agente e modelo |
| 5 | [05-agente.md](05-agente.md) | Identidade, conduta e skills |
| 6 | [06-aplicacao.md](06-aplicacao.md) | CLI, base JSON e contrato |
| 7 | [07-validacao.md](07-validacao.md) | Testes locais e checklist do agente |
| 8 | [08-provedor-nuvem.md](08-provedor-nuvem.md) | Troca de modelo e `verify:agent` |
| 9 | [09-interface-web.md](09-interface-web.md) | Mesa em `:18790` e inspeção de UI |
| 10 | [10-cursor-agent-sdk.md](10-cursor-agent-sdk.md) | Cursor Agent SDK como motor LLM |

## Comandos de certificação rápida

Execute na raiz do repositório, nesta ordem:

```powershell
npm test
npm run validate
npm run check-env
npm run mesa
```

Com o servidor da mesa ativo, abra `http://127.0.0.1:18790` e siga o roteiro em [09-interface-web.md](09-interface-web.md). Para provar o agente contra a base real:

```powershell
npm run verify:agent
```

`verify:agent` exige gateway no ar, agente `garra` apontando para este workspace e um modelo que execute `exec` na CLI.

## Arquivos fora de `docs/`

| Arquivo | Função |
| --- | --- |
| [../README.md](../README.md) | Visão geral e primeiros comandos |
| [../AGENTS.md](../AGENTS.md) | Regras operacionais do agente |
| [../SOUL.md](../SOUL.md) | Tom e conduta |
| [../IDENTITY.md](../IDENTITY.md) | Nome e persona |
| [../USER.md](../USER.md) | Preferências estáveis do operador |
| [../MEMORY.md](../MEMORY.md) | Fatos duráveis (sessão privada) |
| [../skills/](../skills/) | Skills de workspace (`SKILL.md` em cada pasta) |
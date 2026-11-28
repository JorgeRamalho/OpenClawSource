# Formação OpenClaw — mesa Garra

Este repositório é o workspace de um agente OpenClaw e a aplicação que esse agente opera. O OpenClaw continua sendo a camada de orquestração: modelo, ferramentas e canais ficam ligados a ele. A Garra é o trabalho real — uma mesa local de tarefas e notas, com testes que não dependem de um modelo.

A formação segue nove etapas. Cada uma tem explicação, comando e um critério de pronto. Índice completo: [docs/README.md](docs/README.md).

| Etapa | Documento | Pronto quando |
| --- | --- | --- |
| 1. Compreensão | [docs/01-compreensao.md](docs/01-compreensao.md) | Você distingue gateway, modelo, workspace e ferramenta |
| 2. Ambiente | [docs/02-ambiente.md](docs/02-ambiente.md) | `npm run check-env` mostra Node compatível |
| 3. Instalação | [docs/03-instalacao.md](docs/03-instalacao.md) | OpenClaw 2026.11.11 instalado; `npm run check-env -- --strict` passa |
| 4. Configuração | [docs/04-configuracao.md](docs/04-configuracao.md) | Gateway em 127.0.0.1:18789, agente `garra`, modelo `ollama/qwen3.5:4b` |
| 5. Agente | [docs/05-agente.md](docs/05-agente.md) | Identidade, conduta e skills estão carregadas |
| 6. Aplicação | [docs/06-aplicacao.md](docs/06-aplicacao.md) | A CLI cria, consulta e resume registros |
| 7. Validação | [docs/07-validacao.md](docs/07-validacao.md) | `npm run validate` passa e o agente executa um pedido de ponta a ponta |
| 8. Provedor nuvem | [docs/08-provedor-nuvem.md](docs/08-provedor-nuvem.md) | `npm run provider:switch` com chave configurada e `npm run verify:agent` com OK na mesa |
| 9. Interface web | [docs/09-interface-web.md](docs/09-interface-web.md) | `npm run mesa` ativo; rotas da UI e API conferidas |
| 10. Cursor SDK | [docs/10-cursor-agent-sdk.md](docs/10-cursor-agent-sdk.md) | `npm run bdk:validate`; mesa com `GARRA_LLM_BACKEND=cursor` |

## Começar pela aplicação

A mesa já pode ser exercitada antes do OpenClaw estar instalado. Na raiz do repositório:

```powershell
npm test
npm run validate
npm run garra -- init
npm run garra -- tarefa add --titulo "Mapear o ambiente" --prioridade alta
npm run garra -- resumo
```

`npm test` prova a aplicação. `npm run validate` prova a aplicação e o formato do workspace que o OpenClaw vai injetar na sessão.

## Interface web (mesa)

A tela **Garra** fica em `http://127.0.0.1:18790` com `npm run mesa` (API + arquivos). Abrir só o Live Server na porta 5501 mostra o layout, mas **não** serve `/api/*` — por isso surgia “A mesa não devolveu JSON.” Com o servidor da mesa no ar, o Live Server em 5501 ainda funciona: a UI detecta a API em 18790. O caminho mais simples continua sendo abrir `http://127.0.0.1:18790` direto.

## O que fica de fora do git

Configuração, credenciais, sessões e a base local da mesa não entram no repositório. O estado do OpenClaw mora em `%USERPROFILE%\.openclaw\`. A base da Garra mora em `app/data/garra.json`, que está no `.gitignore`. O fragmento versionado é `config/openclaw.example.json5`, sem chaves.

Documentação oficial usada como referência: [openclaw.ai](https://openclaw.ai/), [getting started](https://docs.openclaw.ai/start/getting-started), [workspace](https://docs.openclaw.ai/concepts/agent-workspace) e [creating skills](https://docs.openclaw.ai/tools/creating-skills).

# 8. Trocar Ollama por provedor de nuvem

O modelo local `qwen3.5:4b` responde, mas pode **descrever** uma tarefa sem gravá-la na CLI. Um modelo de nuvem costuma seguir melhor chamadas de ferramenta (`exec`) e o contrato em `AGENTS.md`. O ganho real não é só “falar melhor”: é **mutar `app/data/garra.json`** depois do pedido.

## O que muda no OpenClaw

| Peça | Local (hoje) | Nuvem (meta) |
| --- | --- | --- |
| Credencial | nenhuma | `%USERPROFILE%\.openclaw\` (auth store) |
| Modelo primário | `ollama/qwen3.5:4b` | ex. `openrouter/anthropic/claude-3.5-haiku` |
| Prova de valor | texto com `t1` | arquivo `app/data/garra.json` com id real |

Não use `openclaw onboard --reset`. Isso apaga config, credenciais e sessões. Para trocar modelo numa instalação já feita:

1. **Gravar** a chave do provedor (`models auth paste-api-key` ou onboarding sem `--reset`).
2. **Mudar** o primário com `openclaw models set provider/model`.
3. **Opcional:** manter Ollama como fallback (`--KeepOllamaFallback` no script).

Documentação oficial: [openclaw onboard](https://docs.openclaw.ai/cli/onboard), [models CLI](https://docs.openclaw.ai/cli/models).

## Por que nuvem neste projeto

- Menos alucinação de ids e resumos.
- Resposta em segundos, não em 10–15 minutos.
- Menos RAM ocupada (Ollama ~5 GB com o 4B carregado).

Recomendação de custo e ferramentas para formação:

| Provedor | Variável | Modelo padrão do script | Quando escolher |
| --- | --- | --- | --- |
| **OpenRouter** | `OPENROUTER_API_KEY` | `openrouter/anthropic/claude-3.5-haiku` | Uma chave, vários modelos; bom equilíbrio |
| OpenAI | `OPENAI_API_KEY` | `openai/gpt-4o-mini` | API direta, forte em tools |
| Anthropic | `ANTHROPIC_API_KEY` | `anthropic/claude-sonnet-4-0` | Melhor qualidade, mais caro |
| Groq | `GROQ_API_KEY` | `groq/llama-3.3-70b-versatile` | Rápido e barato |
| DeepSeek | `DEEPSEEK_API_KEY` | `deepseek/deepseek-chat` | Alternativa econômica |
| Google | `GEMINI_API_KEY` | `google/gemini-2.0-flash` | Se já usa Gemini |

## Passo a passo (execute)

### 1. Guardar a chave fora do git

Copie o exemplo e preencha **só** na máquina:

```powershell
Copy-Item config\providers.env.example config\providers.env.local
notepad config\providers.env.local
```

Ou defina variável de **usuário** no Windows (Configurações → Variáveis de ambiente), por exemplo `OPENROUTER_API_KEY`.

### 2. Rodar o script deste repositório

Na raiz do projeto:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\switch-cloud-provider.ps1 -Provider openrouter
```

Outros provedores:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\switch-cloud-provider.ps1 -Provider openai
powershell -ExecutionPolicy Bypass -File scripts\switch-cloud-provider.ps1 -Provider groq -KeepOllamaFallback
```

Modelo explícito:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\switch-cloud-provider.ps1 -Provider openrouter -Model "openrouter/openai/gpt-4o-mini"
```

O script:

1. Lê `config/providers.env.local` ou variáveis já exportadas.
2. Grava a credencial com `openclaw models auth paste-api-key` (com gateway no ar, se possível).
3. Executa `openclaw models set` no modelo alvo.
4. Roda `node scripts/verify-agent-operacao.mjs` — só passa se `garra.json` tiver a tarefa de teste.

O script envia o pedido ao OpenClaw com `--message-file` (não `--message` inline), para que flags como `--titulo` dentro do texto não sejam interpretadas pelo CLI no Windows.

Sem chave, o script para com mensagem clara (não tenta adivinhar).

### 3. Conferir manualmente

```powershell
openclaw agents list
openclaw models status --plain
npm run garra -- tarefa list --status todas
```

No dashboard (`openclaw dashboard`), abra **sessão nova** (`/new`) para não herdar contexto do modelo local lento.

### 4. Fluxo interativo (alternativa)

Se preferir assistente em vez do script:

```powershell
openclaw onboard
```

Escolha o provedor, conclua o teste de conclusão e depois:

```powershell
openclaw models set openrouter/anthropic/claude-3.5-haiku
```

Não marque reset. O workspace da Garra permanece este repositório.

Para só adicionar credencial sem trocar o wizard inteiro:

```powershell
openclaw models auth login --provider openrouter --method api-key --set-default
```

(Com TTY; em script use `paste-api-key` com a chave em stdin.)

## Pronto quando

- [ ] `openclaw models status --plain` mostra o modelo de nuvem, não só Ollama.
- [ ] `npm run verify:agent` termina com `OK: t… gravado na mesa`.
- [ ] Você pediu uma tarefa no chat e `app/data/garra.json` existe com esse id.

## Se ainda inventar registro

1. Confirme perfil `tools.profile: "coding"` em `~/.openclaw/openclaw.json`.
2. Nova sessão `/new` no dashboard.
3. Modele um nível acima (ex. Sonnet em vez de Haiku).
4. Reforce no pedido: “Use `exec` e mostre o JSON de `tarefa list`”.

O modelo local pode ficar como fallback com `-KeepOllamaFallback` quando o provedor de nuvem estiver indisponível.
# MEMORY.md

- A fonte dos fatos operacionais é `run()` em `app/src/cli.js`. A CLI do agente e a interface em `app/web/` passam por ela. Registro que não passou por ela não entra na base.
- A interface da mesa é HTML, CSS e JavaScript em `app/web/`, servida só em 127.0.0.1:18790 por `app/src/server.js`. O agente continua usando a CLI.
- Este workspace é a formação prática. A instalação do OpenClaw e as credenciais do modelo ficam fora do git, em `~/.openclaw/`.
- A base local começa vazia. `init --force` só acontece quando o operador pede para apagar a mesa.
- O modelo desta instalação é ollama/qwen3.5:4b, servido só em 127.0.0.1:11434. Não há chave de provedor no workspace.

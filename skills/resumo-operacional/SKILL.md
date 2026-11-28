---
name: resumo-operacional
description: Resume a mesa Garra com contagens e tarefas abertas, sem criar itens novos.
metadata: { "openclaw": { "requires": { "bins": ["node"] } } }
---

# Resumo operacional

Use esta skill quando o pedido for um panorama, um fechamento do dia ou "o que está aberto".

No diretório raiz do workspace, execute:

`node app/src/cli.js resumo --json`

Apresente `abertas`, `concluidas`, `notas` e cada item de `destaques` com prioridade, id e título. A ordem já vem da aplicação: alta, depois media, depois baixa.

Não complemente o resumo com tarefas que não estejam no JSON. Se `abertas` for zero, diga que não há trabalho aberto.

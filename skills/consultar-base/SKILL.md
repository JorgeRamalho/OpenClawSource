---
name: consultar-base
description: Busca tarefas e notas já gravadas na mesa Garra antes de afirmar um fato operacional.
metadata: { "openclaw": { "requires": { "bins": ["node"] } } }
---

# Consultar a base

Use esta skill antes de responder com um fato sobre tarefas, notas ou decisões já registradas.

No diretório raiz do workspace, execute:

`node app/src/cli.js buscar --json --q "<consulta>"`

Para listar sem filtrar, use `nota list --json` ou `tarefa list --json --status todas`.

A consulta é o valor de `--q`, nada além disso. Não invente um registro quando `tarefas` e `notas` vierem vazios: diga que a base não tem esse item.

Responda com id, título e o trecho que fundamenta a resposta.

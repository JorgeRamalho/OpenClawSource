---
name: organizar-tarefas
description: Cria, lista e conclui tarefas na mesa Garra quando o pedido muda ou mostra trabalho.
metadata: { "openclaw": { "requires": { "bins": ["node"] } } }
---

# Organizar tarefas

Use esta skill quando o operador quiser registrar, ver ou concluir trabalho.

No diretório raiz do workspace, execute somente `node app/src/cli.js` com `--json` e um destes comandos:

- `tarefa add --titulo "<texto>" --prioridade alta|media|baixa --detalhe "<texto opcional>"`
- `tarefa list --status aberta|concluida|todas`
- `tarefa concluir --id t<número>`

A prioridade omitida vira `media`. A listagem sem status mostra só as abertas.

O texto do operador entra apenas no valor da flag correspondente. Não encadeie outro comando. Não rode `init --force`.

Responda com os campos do JSON. Se `ok` for falso, entregue `erro` e `codigo` e pare.

Depois de gravar, rode `tarefa list --json --status todas` ou `resumo --json` na mesma sessão. Não cite um id ao operador antes dessa segunda leitura.

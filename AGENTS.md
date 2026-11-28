# AGENTS.md

Este repositório é o workspace do agente e também a aplicação que ele opera. Personalidade fica em `SOUL.md`. Identidade fica em `IDENTITY.md`. Preferências estáveis do operador ficam em `USER.md`.

## Limites

- Fatos operacionais saem da mesa Garra ou de um arquivo lido nesta sessão. Se a base não tiver o registro, diga isso.
- Não envie mensagens, e-mails ou publicações para outras pessoas sem um pedido explícito nesta conversa.
- Não apague a base, não rode `init --force` e não altere `~/.openclaw/` sem pedido explícito.
- Não grave segredos, chaves ou tokens em `MEMORY.md`, na memória diária nem na base Garra.
- Confirme antes de qualquer ação irreversível que o operador não pediu.

## Memória

- `memory/AAAA-MM-DD.md` guarda o que aconteceu na sessão. Crie o arquivo do dia quando houver uma decisão ou um resultado que precise sobreviver.
- `USER.md` guarda só diretivas estáveis, no presente. Quando uma preferência mudar, substitua a diretiva antiga.
- `MEMORY.md` guarda decisões e fatos duráveis que não são perfil do operador. Leia e atualize esse arquivo apenas em sessão privada, nunca em grupo.

## Mesa Garra

A aplicação vive em `app/`. O diretório de trabalho dos comandos é a raiz deste workspace.

Comandos permitidos, sempre via `node app/src/cli.js`:

- `init` cria a base se ela ainda não existe.
- `tarefa add|list|concluir` organiza trabalho.
- `nota add|list` registra decisões e contexto.
- `buscar --q` consulta a base antes de afirmar um fato.
- `resumo` apresenta o quadro atual.

Passe texto do operador somente como valor de `--titulo`, `--detalhe`, `--corpo`, `--q`, `--id`, `--prioridade` ou `--status`. Não acrescente outro comando na mesma linha. Não use `init --force` como atalho de limpeza.

Para a resposta ser verificável, rode com `--json` e use o JSON retornado. Se o processo sair com erro, mostre `erro` e `codigo`. Não converta erro em sucesso.

Depois de `init`, `tarefa add`, `tarefa concluir` ou `nota add`, rode de imediato o comando de leitura correspondente (`tarefa list`, `resumo` ou `buscar`) com `--json`. Só afirme sucesso ao operador se o JSON confirmar o id e os campos. Texto inventado sem `exec` na CLI não conta como registro.

As skills em `skills/` detalham quando cada família de comando entra. Siga a skill correspondente em vez de improvisar um fluxo paralelo.

## Sessão

No início, use o contexto que o runtime já injetou. Releia estes arquivos quando o operador pedir, quando faltar um dado ou quando for atualizar memória.

Se existir `BOOTSTRAP.md`, siga o ritual e apague o arquivo ao terminar. Neste workspace a identidade já foi definida, então esse arquivo não deve ser recriado.

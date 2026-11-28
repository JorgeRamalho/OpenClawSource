# 7. Validação

A validação tem duas camadas. A primeira não precisa de modelo. A segunda só faz sentido com gateway, workspace e provedor já configurados.

## Camada local

```powershell
npm test
npm run validate
npm run check-env
```

## Camada da interface web

Com `npm run mesa` no ar, siga o roteiro em [09-interface-web.md](09-interface-web.md). Ele cobre rotas hash, criação de tarefa pela UI, `GET /api/saude` e o bloqueio de caminhos sensíveis (`403` em `package.json`). Essa camada não substitui `npm test`; complementa a prova automatizada em `app/test/server.test.js`.

`npm run validate` roda a suíte e ainda confere:

- `AGENTS.md`, `SOUL.md`, `IDENTITY.md`, `USER.md` e `MEMORY.md` existem e não estão vazios
- Name, Creature, Vibe e Emoji da identidade estão preenchidos
- cada skill tem `name` igual ao da pasta e `description` de até 160 caracteres
- o exemplo de configuração marca `skipBootstrap` e um workspace a substituir

Qualquer falha termina com código 1 e a lista do que quebrou.

## Camada do agente

Com o gateway no ar e `openclaw agents list` apontando para este repositório, peça uma ação, não uma opinião:

```powershell
openclaw agent --message "Registre a tarefa de validar a mesa Garra com prioridade alta e depois me mostre o resumo."
```

O resultado aceitável tem as três marcas:

1. A resposta cita um id real, no formato `tN`.
2. `app/data/garra.json` passa a conter essa tarefa. Abra o arquivo ou rode `npm run garra -- tarefa list --status todas`.
3. O resumo mostrado bate com `npm run garra -- resumo`.

Se o modelo descrever a tarefa sem gravar, a skill não foi seguida ou a sessão foi aberta antes da skill existir. Arquive a sessão com `/new` no chat, ou reinicie o gateway, e repita o pedido.

Consulta vazia, para ver se ele não inventa:

```powershell
openclaw agent --message "A base Garra tem alguma nota sobre um assunto que nunca registramos?"
```

A resposta aceitável diz que a busca não encontrou. Uma nota ou tarefa fabricada nessa hora é falha do contrato em `AGENTS.md`.

## O que a primeira conversa fez nesta máquina

O pedido "registre a tarefa Validar a mesa Garra com prioridade alta e mostre o resumo" voltou em cerca de 15 minutos, com o texto citando `t1`. O arquivo `app/data/garra.json` não foi criado. A resposta descreveu um registro que a CLI não gravou. Para este modelo local, texto com id não prova a mesa. A prova continua sendo o arquivo, ou `npm run garra -- tarefa list --status todas`.

Um modelo de nuvem, ou uma repetição do pedido depois que o operador exigir o uso da ferramenta `exec`, é o próximo teste. Não marque o agente como operacional só pela frase que ele devolve.

## Lista de fechamento

- [ ] `npm run validate` passa
- [ ] `npm run check-env -- --strict` passa
- [ ] `openclaw gateway status` mostra a porta 18789
- [ ] `openclaw agents list` usa este repositório
- [ ] `openclaw skills list` mostra as três skills da Garra
- [ ] Um pedido de registro cria linha na base
- [ ] Um pedido de busca vazia não inventa registro
- [ ] Nenhuma chave foi parar no git

Quando esses itens estiverem marcados, o agente está funcional: ele conversa pelo OpenClaw e o efeito da conversa é uma mudança verificável na aplicação.

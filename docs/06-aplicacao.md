# 6. Aplicação

A Garra é uma mesa local. Um arquivo JSON guarda tarefas e notas. A CLI é a única escrita prevista para o agente. Isso separa "o modelo disse" de "a base registrou".

A base padrão é `app/data/garra.json`. Testes e ensaios isolados usam outro arquivo com a variável `GARRA_DATA`. O JSON de trabalho está no `.gitignore`. Apagar o arquivo não apaga o código.

## Comandos

Na raiz do repositório:

```powershell
npm run garra -- init
npm run garra -- tarefa add --titulo "Instalar o gateway" --prioridade alta --detalhe "porta 18789"
npm run garra -- nota add --titulo "Provedor" --corpo "A chave fica em .openclaw, fora do git."
npm run garra -- tarefa list
npm run garra -- buscar --q "gateway"
npm run garra -- resumo
npm run garra -- tarefa concluir --id t1
```

`tarefa list` sem `--status` mostra só as abertas. `--status todas` e `--status concluida` mudam o filtro. Prioridade omitida vira `media`. Valores aceitos: `alta`, `media`, `baixa`.

Para a mesma saída que o agente deve ler:

```powershell
npm run garra -- resumo --json
```

Sucesso vai para a saída padrão com código 0. Erro vai para a saída de erro com código 1 e um objeto `ok: false`, `erro` e `codigo`. `init` pela segunda vez recusa sobrescrever, a menos que você passe `--force`. A skill proíbe o agente de usar `--force` sem pedido explícito para apagar a mesa.

## Contrato que os testes travam

- Título vazio ou prioridade fora da lista não grava.
- Concluir uma tarefa já concluída não duplica o registro.
- A busca ignora acentos e maiúsculas.
- O resumo lista abertas com alta antes de media e baixa.
- Um comando desconhecido ou um id inexistente não é reportado como sucesso.

Rode a prova da aplicação sozinha com:

```powershell
npm test
```

## Como o agente deve usar

O diretório de trabalho é a raiz do workspace. O comando é `node app/src/cli.js` mais um único subcomando. Texto livre do operador entra só no valor de uma flag. O agente apresenta o JSON. Se a busca voltar vazia, a resposta correta é que a base não contém o item.

## Pronto quando

`npm test` passa e a sequência manual acima cria `t1`, encontra essa tarefa na busca e, depois de concluir, o `resumo` mostra zero abertas. A etapa 7 repete esse fluxo pela boca do agente.

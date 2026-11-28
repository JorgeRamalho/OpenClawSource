# 5. Agente

O runtime injeta, na primeira interação de uma sessão, o conteúdo dos arquivos da raiz do workspace. Arquivo vazio é ignorado. Arquivo obrigatório ausente vira um aviso de arquivo faltante. `MEMORY.md` só entra na sessão principal, não em grupo.

| Arquivo | Função neste projeto |
| --- | --- |
| `AGENTS.md` | Regras de operação, memória e o contrato da CLI |
| `SOUL.md` | Conduta e tom da Garra |
| `IDENTITY.md` | Nome, tipo, clima e emoji lidos pelo comando de identidade |
| `USER.md` | Diretivas estáveis do operador, com teto próprio de 4.000 caracteres |
| `MEMORY.md` | Fatos e decisões duráveis, fora do perfil |
| `memory/AAAA-MM-DD.md` | Registro do dia, criado quando a sessão produzir algo a lembrar |
| `skills/*/SKILL.md` | Quando usar cada família de comando |

`IDENTITY.md` segue o formato que o OpenClaw analisa: uma linha `- **Rótulo:** valor`. Rótulos reconhecidos incluem Name, Creature, Vibe, Emoji e Avatar. Placeholder entre parênteses é ignorado, então os valores da Garra estão preenchidos na mesma linha.

Não há `BOOTSTRAP.md`. O ritual de primeira conversa apaga esse arquivo ao terminar e, enquanto ele existe, a sessão fica em onboarding. A identidade já está decidida: nome Garra, emoji de lagosta, tom direto. A flag `skipBootstrap` da etapa 4 evita que um gateway novo reabra esse ritual.

## Skills

As três skills do workspace têm precedência sobre skills instaladas com o mesmo nome. Cada `description` cabe em uma linha com menos de 160 caracteres, porque é o texto que o agente vê na descoberta.

- `organizar-tarefas` cria, lista e conclui.
- `consultar-base` busca antes de afirmar um fato.
- `resumo-operacional` lê o panorama e não inventa item.

O corpo da skill manda usar `--json` e tratar `ok: false` como falha. A description diz *quando*. O corpo diz *o comando*. Nenhuma das duas substitui o código em `app/`.

Depois que o gateway estiver no ar, a lista carregada sai com:

```powershell
openclaw skills list
```

Uma skill alterada durante uma sessão aberta entra na sessão seguinte. No chat, `/new` arquiva a sessão atual. Pelo terminal, `openclaw gateway restart` recarrega o processo.

Para invocar pelo nome:

```text
/skill organizar-tarefas
/skill consultar-base
/skill resumo-operacional
```

## Memória na prática

Grave em `USER.md` uma preferência que deve valer em toda sessão, em forma de instrução atual: "Always" ou "Prefer". Quando ela mudar, substitua a linha. O histórico datado vai para `memory/AAAA-MM-DD.md`. Uma decisão do projeto, como "a base só muda pela CLI", fica em `MEMORY.md`.

## Pronto quando

`npm run validate` aceita os arquivos de identidade e as três skills, e `openclaw skills list` mostra `organizar-tarefas`, `consultar-base` e `resumo-operacional` vindas deste workspace.

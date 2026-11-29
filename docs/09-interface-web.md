# 9. Interface web e inspeção de UI

A mesa Garra expõe a mesma base da CLI em `http://127.0.0.1:18790` quando `npm run mesa` está ativo. O `index.html` na raiz também pode ser aberto com Live Server; um script no `<head>` redireciona para a API em `18790` quando detecta outra porta em loopback.

## Subir o servidor

```powershell
npm run mesa
```

Saída esperada: processo escutando em `127.0.0.1:18790`. Alternativa com script PowerShell: `npm run mesa:up`.

## Roteiro de inspeção (Playwright ou navegador)

Com a mesa no ar, verifique cada rota hash. O conteúdo de `#conteudo` deve ter texto útil (não vazio).

| Rota | O que validar |
| --- | --- |
| `#/escritorio` | Mapa 2D, elenco, fila ao vivo, chips de resumo no topo |
| `#/mesa` | Resumo operacional alinhado a `GET /api/resumo` |
| `#/agents` | Cards dos colaboradores e link para o escritório |
| `#/tarefas` | Lista, filtros abertas/concluídas/todas |
| `#/notas` | Notas gravadas na base |
| `#/busca` | Campo de consulta; atalho `/` foca a busca rápida |

### API e segurança

| Verificação | Resultado esperado |
| --- | --- |
| `GET /api/saude` | `ok: true`, `comando: "saude"` |
| `GET /package.json` | HTTP 403, JSON `{ ok: false, codigo: "comando" }` |
| Criar tarefa pela UI | Toast com id `tN`; item aparece na lista e em `GET /api/buscar` |

### Acessibilidade e UX

- Link “Ir ao conteúdo” no topo.
- Botão de tema alterna `data-tema` entre `escuro` e `claro`.
- Diálogos “Nova tarefa” e “Nova nota” usam `<dialog>` nativo.

## Resultado da inspeção em 2026-11-28

Inspeção automatizada via Playwright MCP com `npm run mesa` ativo:

- Todas as seis rotas renderizaram conteúdo.
- `GET /api/saude` retornou `ok: true` (`apiRev: 2`).
- Travessia para `package.json` recusada com 403 (comportamento intencional).
- Fluxo “Nova tarefa” criou registro na base e exibiu toast (`Tarefa tN criada.`).
- Atalho `/` focou `#campo-busca`; alternância de tema funcionou.
- Avatar de Crivo usa `app/web/avatars/mesa-bancada.svg` no mapa (substitui emoji no pin).

Erros no console durante testes manuais de segurança (`fetch('/package.json')`) são esperados e não indicam falha da aplicação.

## Camada RPG do escritório

O `#/escritorio` trata o operador como líder de party. Tarefa aberta é quest; colaborador é membro; delegar e entregar usam as rotas que já existiam.

| Peça | Onde vive |
| --- | --- |
| Barra de party, menu de comando, registro | `app/web/office-rpg.js` + markup em `app/web/office.js` |
| XP do líder | `localStorage` `garra-escritorio-progress` (`{ xp, entregas }`). 100 XP por nível. Alta 24, média 16, baixa 10, só ao entregar. |
| Posição, estado e fala do avatar | `localStorage` `garra-office-positions-v2` |
| Quest e delegação | `garra.json` e `app/data/office.json` via API. O XP não entra nesses arquivos. |

Fluxo: clicar no avatar ou num orbe da party abre a ficha e o menu (Delegar, Entregar, focar, fala, Cancelar). Esc fecha o menu sem alterar a base. O registro guarda as últimas 8 mensagens da sessão. Ao cruzar um nível, o HUD pisca `is-level-up`. Prioridade na fila leva o glifo ★ / ◆ / ○.

## Sem o servidor da mesa

Em **loopback** (Live Server, outra porta local) sem `npm run mesa`, a UI pede o servidor — comportamento intencional.

Em hosts públicos (ex. `*.vercel.app`), a UI entra em **modo vitrine**: elenco, escritório 2D e dados de exemplo vindos de `app/web/preview-snapshot.json` (gerado por `npm run preview:sync` a partir de `app/src/roster.js`). Gravar tarefas/notas ou delegar turnos reais exige `npm run mesa` e `http://127.0.0.1:18790`.

## Pronto quando

- [ ] `npm run mesa` responde em `127.0.0.1:18790`
- [ ] As seis rotas carregam sem tela vazia
- [ ] Criar tarefa/nota pela UI reflete em `app/data/garra.json` (ou no arquivo apontado por `GARRA_DATA`)
- [ ] `package.json` e caminhos fora de `app/web` continuam bloqueados (403)

Para a camada do agente e da CLI, volte a [07-validacao.md](07-validacao.md).
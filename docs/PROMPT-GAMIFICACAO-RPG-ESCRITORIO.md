# PROMPT-GAMIFICACAO-RPG-ESCRITORIO.md

## Metadados

| Campo | Valor |
|-------|--------|
| **Projeto** | Mesa Garra / OpenClaw Source |
| **Referência visual** | Instagram `DZF64M7gAUU` — Leandro Mastellini, ~59s, 720×1280 (`docs/referencias/instagram-DZF64M7gAUU/`) |
| **Vídeo local** | `Video by leandromastellini.ai.mp4` |
| **Frames** | `docs/referencias/instagram-DZF64M7gAUU/frames/frame_00_t00s.jpg` … `frame_11_t55s.jpg` (1 a cada 5s) |
| **Link** | https://www.instagram.com/p/DZF64M7gAUU/ |
| **Produto na tela** | App **Claw3D**, HUD “ESCRITÓRIO FUTURISTAS”, faixa “10 AGENTS” e orbes coloridos `A B C D +4` |
| **Estilo alvo (vídeo)** | Escritório isométrico 3D, chão claro, paredes baixas; avatares voxel com nameplate preto e ponto de status (verde / amarelo / laranja); mesas, mesa redonda, lounge, cabine de vidro, pingue-pongue; toque no avatar para apontar; balão de fala sobre a equipe de IA. |
| **Estilo alvo (produto)** | RPG leve inspirado em Final Fantasy: **operador como líder de party**, mapa explorable, menu de comando contextual, feedback de XP e progressão visível — sem virar MMO nem exigir engine 3D na v1. |

---

## 1. Visão e fantasia do jogador

**Fantasia:** o operador não é um usuário de backlog — é o **líder de uma party** de colaboradores/agentes que habitam um **mapa vivo** (o escritório Mesa Garra). Cada colaborador é um membro da party com papel, atributos e estado. Cada tarefa aberta é uma **quest**. Delegar é emitir **comando de party**; concluir é **resolver a quest** e ganhar XP do líder (operador).

**Promessa em uma frase:** “Vejo minha equipe andando pelo escritório, recebo status em tempo real, comando quem executa o quê — e sinto progresso como num JRPG, ligado a tarefas reais na mesa.”

**Não é:** jogo separado, battle system por turnos contra inimigos inventados, economia de itens, backend novo só para gamificação.

**É:** camada de UX RPG sobre o que já existe — `garra.json` (tarefas/notas), `office.json` (delegações), `/api/mundo`, gateway OpenClaw, localStorage de progresso do navegador.

---

## 2. Pilares de UX extraídos do vídeo (e do código atual)

| Pilar | No vídeo / referência | Já no projeto | Evoluir para FF-like |
|-------|------------------------|---------------|----------------------|
| **Mapa** | Planta isométrica com salas e props | Grid 2D, 9 salas (`SALAS` em `roster.js`), corredores (`office-hall`), câmera com pan/zoom (`OfficeWorld.applyCamera`) | Salas como “regiões” nomeadas; highlight de rota; ícone de save no gateway |
| **Party** | Vários avatares simultâneos com identidade | 12 colaboradores, emoji/avatar, cores, `renderAgentsPage` + mapa | Barra de party fixa (retratos + HP/status simplificado); ordem visual alinhada à fila |
| **Status** | Nameplate + dot (livre/ocupado) | `live-dot`, `office-agent-status`, delegação/gateway em `office-job` | Estados RPG: `livre` / `caminhando` / `executando` / `offline` mapeados 1:1 aos dots |
| **Diálogo / bolhas** | Fala curta sobre o avatar | `[data-bubble]`, `setFala`, `sequenceDelegar` | Bolhas estilo balão FF + fila de “battle log” textual (últimas N ações) |
| **Feedback XP** | Sensação de time “upando” | `PROGRESS_KEY`, barra `office-xp`, `addXp` ao entregar | Level-up modal leve, SFX visual (CSS), XP por delegação opcional (menor que entrega) |
| **Fila ao vivo** | Trabalho visível acontecendo | Painel `Fila ao vivo` + `office-live` | Quest log com prioridade como “rank” de quest (★ alta / ○ baixa) |

---

## 3. Mecânicas RPG → entidades reais

| Metáfora RPG | Entidade Mesa Garra | Fonte de verdade |
|--------------|---------------------|------------------|
| **Quest** | Tarefa `status: aberta` | `garra.json` via `/api/tarefas`, `resumo.destaques` |
| **Quest ativa** | Tarefa delegada / em execução gateway | `office.json` → `delegacoes[tarefaId]` |
| **Party member** | Colaborador (`id`, `nome`, `atributos`, `openclaw`) | `COLABORADORES` em `roster.js`, espelhado em `GET /api/mundo` |
| **Mapa / mundo** | Grade de salas + posições % | `SALAS`, `OfficeWorld`, `garra-office-positions-v2` (localStorage) |
| **Cristal de save** | Nó OpenClaw / gateway `:18789` | `mundo.gateway.online`, sala `gateway`, chip HUD |
| **Comando de party — “Delegar”** | `POST /api/mundo/delegar` + `sequenceDelegar` | Persiste delegação; opcional `execucaoIniciada` + poll `GET /api/mundo/execucao` |
| **Comando — “Entregar”** | `POST /api/tarefas/:id/concluir` + `sequenceEntregar` | Muta `garra.json`; XP local `addXp(prioridade)` |
| **Atributos** | `execucao`, `contexto`, `velocidade`, `disciplina` (0–100) | Estáticos em `roster.js`; exibidos em cards (`atributoBars`) |
| **Líder (operador)** | Jogador; nível/XP do HUD | `localStorage` `garra-escritorio-progress` apenas no browser |
| **Battle log** | Toasts `announce()` + exec badge na fila | Estender para painel RPG sem novo backend |

**Regra de ouro:** nenhuma mecânica RPG pode mostrar estado que não venha de `refresh()` após API, ou de localStorage documentado abaixo.

---

## 4. Telas e modos de interação

### 4.1 Modo exploração (padrão — já existe)

- View hash `#/escritorio`, classe `page-office-2d`.
- **Viewport** com câmera (`--cam-x`, `--cam-y`, `--cam-scale`).
- Interações: clicar avatar (`data-agent`), lista LIVE (`data-live-focus`), “Visão geral” (`data-office-overview`).
- Objetivo da evolução: sensação de “walk the map” sem trocar stack (CSS 2D + `requestAnimationFrame` em `walk()`).

### 4.2 Modo menu de comando (estilo FF — a implementar)

Acionado quando:

- Party member está `is-picked` **e** há quest disponível na ficha, **ou**
- Atalho de teclado (v2): `Esc` abre menu, setas navegam (acessível).

**Layout sugerido (overlay sobre viewport, não substitui fila):**

```
┌─────────────────────────────────────┐
│  [Retrato] Garra — Coordenadora     │
│  ─────────────────────────────────  │
│  ▸ Delegar quest ativa              │
│  ▸ Ver fila deste agente            │
│  ▸ Focar no mapa                    │
│  ▸ Falar (editar bolha — só UI)     │
│  ▸ Cancelar                         │
└─────────────────────────────────────┘
```

- Ações mapeiam para handlers **já existentes** em `app.js` (`data-office-delegar`, `data-office-complete`, `abrirFicha`, `world.focus`).
- Visual: borda ornamentada, fundo semi-opaco, tipografia mono para IDs de quest (`t1`), sem assets externos obrigatórios (CSS puro).

### 4.3 Modo elenco (Agents)

- `#/agents` via `renderAgentsPage`: cards RPG com barras de atributo.
- Evolução: badge de nível **do colaborador** (v2, local) vs nível **do operador** (HUD global).

### 4.4 Modo indisponível

- Se `GET /api/mundo` falhar: manter banner atual; RPG layer não inicializa `OfficeWorld` (já documentado em `renderEscritorio`).

---

## 5. Sistema de progressão (alinhado ao código)

### 5.1 Operador (líder) — já implementado

Arquivo: `app/web/office.js`

| Função | Comportamento |
|--------|----------------|
| `PROGRESS_KEY` | `"garra-escritorio-progress"` |
| `loadProgress` / `saveProgress` | `{ xp, entregas }` |
| `nivelFromXp(xp)` | `floor(xp / 100) + 1` |
| `xpParaProximo(xp)` | 100 XP por nível, barra no HUD |
| `xpPorPrioridade` | alta 24, média 16, baixa 10 |
| `addXp(prioridade)` | chamado após **Entregar** em `app.js` |

**MVP gamificação:** após `addXp`, re-renderizar só a barra XP (ou `refresh()` completo se mais simples) e disparar classe CSS `is-level-up` por 1.2s quando `nivel` aumentar.

### 5.2 Colaboradores (party) — v2, só local

Estender `garra-escritorio-progress` (ou chave irmã `garra-escritorio-party-v1`) com:

```json
{
  "xp": 0,
  "entregas": 0,
  "porAgente": {
    "garra": { "questsConcluidas": 3, "bonusDisciplina": 0 }
  }
}
```

- **Não** gravar em `garra.json` / `office.json` sem pedido explícito do operador.
- Perks (v2): desbloquear rótulos cosméticos (“Veterano da fila”) quando `questsConcluidas >= N`.

### 5.3 Atributos

- Continuam definidos em `app/src/roster.js`; barras em roster card e (v2) no menu FF.
- **Opcional v2:** “bônus de party” visual (+5% largura de barra) quando agente está `executando` — puramente cosmético, não altera delegação real.

---

## 6. Interações detalhadas (especificação para dev)

### 6.1 Clique no agente (mapa)

| Passo | Comportamento atual | Complemento RPG |
|-------|---------------------|-----------------|
| 1 | `abrirFicha(id)` | Som visual leve (`is-picked`) |
| 2 | `world.focus(id, CAM_WORK)` | Travessia suave já existe |
| 3 | `announce(nome)` | Entrada no battle log |
| 4 | — | Se menu FF ativo: abrir overlay em vez de só expandir LIVE |

### 6.2 Foco câmera

- `CAM_WALK` / `CAM_WORK` em `world.js`; delegar usa `sequenceDelegar` com câmera seguindo walk.
- Critério: após delegar OpenClaw, câmera termina em `gateway` ou agente em `executando`.

### 6.3 Caminhada

- `walk(agentId, salaId, options)` com estados `caminhando` → `executando` / `livre`.
- Rota de delegação: `fila` → `bancada` → (`gateway` se OpenClaw).
- Rota de entrega: `fila` → sala home.
- RPG: animações `is-walking`, `is-trail`, corredores `is-routing` — manter.

### 6.4 Speech bubbles

- `setFala(agentId, text)` persiste em `positions[agentId].fala` no localStorage de posições.
- Limitar 72 chars (já feito).
- v2: templates de fala por sala (`salas[salaId].rotulo`) e por estado de delegação (`executando`, `erro_gateway`).

### 6.5 Fila ao vivo e quest log

- Painel direito: jobs com `data-office-delegar` / `data-office-complete`.
- Exibir prioridade como ícone de quest (CSS).
- Estados gateway: badges `office-exec-run`, `office-exec-ok`, `office-exec-erro` — sincronizar bolha do agente com `execucao.resumo` após poll.

### 6.6 Gateway / cristal de save

- Chip `chip-gateway` no HUD; offline bloqueia narrativa “sincronizado” honesta (`presencaAgente` já retorna `Gateway offline` para `openclaw`).

### 6.7 Integração Agents → Escritório

- `data-goto-escritorio-agent` + `state.agenteFoco` + `aplicarFocoAgente()` — preservar e destacar no menu FF como “Retornar ao membro”.

---

## 7. Dados e API — o que persiste onde

### 7.1 `garra.json` (via API existente)

| Dado | Endpoint / fluxo |
|------|-------------------|
| Tarefas, prioridades, conclusão | `POST /api/tarefas`, `POST /api/tarefas/:id/concluir` |
| Notas | `POST /api/notas` (fora do mapa, mas podem alimentar “lore” em bolhas v3) |
| Resumo para UI | fluxo `refresh()` / resumo já usado pelo escritório |

**Não adicionar** campos RPG em tarefas sem migração explícita e testes em `app/test/`.

### 7.2 `app/data/office.json` (delegações)

| Campo | Significado |
|-------|-------------|
| `delegacoes[tarefaId].colaboradorId` | membro da party na quest |
| `estado` | `delegada` → `executando` → `entregue_gateway` / `erro_gateway` |
| `execucao.*` | timestamps, resumo, `autoConcluida` |

API:

- `GET /api/mundo` — colaboradores, salas, delegacoes, gateway
- `POST /api/mundo/delegar` — body `{ colaboradorId, tarefaId }`
- `GET /api/mundo/execucao?tarefaId=` — poll em `app.js`
- `POST /api/mundo/executar` — só se UI precisar re-disparar (já existe; não inventar rota nova)

### 7.3 localStorage (browser)

| Chave | Conteúdo | Dono |
|-------|----------|------|
| `garra-escritorio-progress` | XP e entregas do operador | `office.js` |
| `garra-office-positions-v2` | Posição %, `estado`, `fala`, `sala`, `_layoutRev` | `world.js` |

**Proibido:** gravar segredos, tokens de gateway, ou PII nas chaves acima.

### 7.4 O que **não** persistir (MVP)

- Inventário, moeda, combate HP real.
- Posição 3D / saves múltiplos de mapa.
- Progresso de party em servidor — até haver requisito explícito.

---

## 8. Arquitetura de implementação (módulos)

**Reutilizar e estender — não reescrever:**

| Módulo | Responsabilidade |
|--------|-------------------|
| `app/web/office.js` | Markup HUD, XP, agentes, fila; exportar helpers de re-render XP |
| `app/web/world.js` | Câmera, walk, bolhas, sequências delegar/entregar |
| `app/web/app.js` | Event delegation, API, poll gateway, `abrirFicha` / foco |
| `app/web/styles.css` | Tokens `.office-*`, `.live-*`, novo `.ff-menu-*` |
| `app/src/roster.js` | Salas e atributos estáticos; novos colaboradores só aqui + testes |

**Sugestão (v1):** `app/web/office-rpg.js` — menu FF, battle log, level-up; importado em `app.js` após `mountOfficeWorld`.

**Preview mode:** respeitar `state.modo === "preview"` — bloquear `data-office-delegar` / complete (já existe).

---

## 9. Direção visual (2D “FF office” sem Three.js no MVP)

Referência do vídeo traduzida para o stack atual:

1. **Chão:** manter `office-floor-2d` grid pixel; v2 adicionar props CSS (mesa ping-pong em `lounge`, cristal em `gateway` via `::before` pseudo).
2. **Avatares:** emoji/SVG existentes; sombra `office-agent-shadow`; nameplate compacto no mapa (nome only, status na LIVE).
3. **Profundidade:** `z-index` por `--agent-depth` (já em `renderEscritorio`).
4. **Palette:** cores por sala `--room-cor` e agente `--agent-cor` — não quebrar tema claro/escuro.
5. **FF menu:** cantos chanfrados, sombra interna, cursor custom via CSS opcional.

**Fora de escopo MVP:** WebGL, spritesheet animado, áudio obrigatório.

---

## 10. Fases de implementação

### Fase MVP (entregável mínimo “parece o vídeo + JRPG”)

1. Battle log lateral ou inferior (últimas 8 `announce` + eventos delegar/concluir).
2. Overlay menu FF ao focar agente com ficha aberta (Delegar / Entregar se job na ficha, Focar, Fechar).
3. Feedback level-up no HUD ao cruzar múltiplo de 100 XP.
4. Sincronizar bolha do agente com mensagem de `pollExecucaoGateway` (sucesso/erro).
5. Quest chips de prioridade na fila (CSS only).
6. Documentar no `docs/09-interface-web.md` as chaves localStorage e fluxo RPG.

**Estimativa de toc:** `office-rpg.js` + ~150–250 linhas CSS + pequenos hooks em `app.js` / `office.js`.

### Fase v2

1. Barra de party (retratos horizontais) no HUD.
2. Progresso por agente em localStorage (`porAgente`).
3. Atalhos teclado acessíveis no menu FF.
4. Props de sala (ping-pong, cristal gateway).
5. XP menor ao delegar (ex.: +4), configurável em `office.js`.

### Fase polish

1. Partículas CSS em `celebrate` / level-up.
2. Trilhas no `office-trails` canvas (opcional, já existe elemento).
3. Transição “fade” modo exploração ↔ menu FF.
4. Narrativa procedural curta em bolhas a partir de `tarefa.titulo` (template).

---

## 11. Critérios de aceite testáveis

### Funcionais

1. Com API no ar, `GET /api/mundo` popula mapa com 9 salas e ≥1 colaborador; falha mostra banner e **não** quebra outras views.
2. **Delegar** em agente OpenClaw com gateway online: animação `sequenceDelegar` até sala gateway; poll até `entregue_gateway` ou `erro_gateway`; fila atualiza badges; bolha mostra resumo ou erro.
3. **Delegar** em agente sem OpenClaw: rota fila → bancada; estado `executando` visual; delegação em `office.json` após refresh.
4. **Entregar:** `POST /api/tarefas/:id/concluir` ok; `addXp` aumenta XP conforme prioridade; barra HUD reflete novo valor; `sequenceEntregar` retorna avatar à sala home.
5. Clique no mapa: ficha LIVE abre, câmera foca (`world.focus`), agente `is-picked`.
6. “Visão geral”: `world.overview()`, fichas fecham, `is-picked` removido.
7. Agents card “Ver no escritório”: hash `#/escritorio`, foco no agente correto.
8. Preview: botões delegar/entregar não mutam dados e mostram `PREVIEW_WRITE_MSG`.

### Progressão / localStorage

9. Após 1ª entrega média, `localStorage.getItem("garra-escritorio-progress")` contém `entregas >= 1` e `xp >= 16`.
10. Recarregar página: posições e falhas recentes restauram de `garra-office-positions-v2` (exceto `_layoutRev` reset conforme `LAYOUT_REV`).

### RPG UX (pós-MVP)

11. Menu FF abre com agente focado; Esc fecha sem perder estado da API.
12. Level-up dispara efeito visual uma vez por nível ganho.
13. Battle log registra delegação e conclusão com id de tarefa e nome do colaborador.

### Não regressão

14. `npm test` (ou suite existente em `app/test/`) passa; `office-store.test.js` inalterado em contrato de delegação.
15. CLI `node app/src/cli.js` continua gravando mesma `garra.json` — web não trava arquivo.

---

## 12. Restrições e anti-padrões

1. **Não inventar** endpoints além de: `/api/mundo`, `/api/mundo/delegar`, `/api/mundo/execucao`, `/api/mundo/executar`, `/api/tarefas/*`, `/api/resumo`, etc. já servidos por `app/src/server.js`.
2. **Não** mover XP do operador para `garra.json` no MVP.
3. **Não** alterar `init --force` nem `~/.openclaw/` neste trabalho.
4. **Não** simular sucesso de gateway quando `probeGateway()` retorna offline.
5. Reutilizar `PROGRESS_KEY` e padrões de `OfficeWorld` — evitar segundo sistema de câmera.
6. Texto do operador em APIs só via campos já usados (`titulo`, `colaboradorId`, `tarefaId`).
7. Manter acessibilidade: botões reais, `aria-expanded` em LIVE, `aria-label` nos agentes.
8. i18n: UI em português, consistente com o restante da mesa.

---

## 13. Mapa de salas (referência para level design)

Grid 3×3 em `app/src/roster.js` (`SALAS`):

| Sala ID | Rótulo | Papel RPG |
|---------|--------|-----------|
| `producao` | Linha de produção | Zona de craft / pipelines |
| `fila` | Fila de execução | Hub de quests ativas |
| `gateway` | Nó OpenClaw | Cristal de save / sync |
| `estudo` | Sala de estudo | Treino / lore |
| `mesa` | Mesa central | Quartel-general (Garra) |
| `arquivo` | Arquivo vivo | Biblioteca de contexto |
| `lounge` | Pausa | Área social (ping-pong v2) |
| `agenda` | Agenda e e-mail | Side quests tempo |
| `bancada` | Bancada ativa | Pré-boss / validação |

Corredores em `(34%, 66%)` — rotas de `walk` devem continuar usando esses eixos.

---

## 14. Colaboradores e atributos (party roster)

Fonte única: `COLABORADORES` em `app/src/roster.js` (12 membros). Atributos:

- **Execução** — impacto em copy de “quem manda na entrega”
- **Contexto** — arquivo, busca, estudo
- **Velocidade** — fila, execução rápida
- **Disciplina** — gateway, validação

`openclaw: true` → Garra, Ancla (`openclawAgent` quando aplicável). Delegação com gateway usa `viaOpenClaw` da resposta de delegar.

Algoritmo atual de sugestão: `colaboradorParaTarefa(tarefaId, delegacoes)` — manter para “quest sugerida”; RPG pode rotular como “recomendação da mesa”.

---

## 15. Sequência de eventos (diagrama)

```mermaid
sequenceDiagram
  participant Op as Operador
  participant UI as app.js + office-rpg
  participant W as OfficeWorld
  participant API as /api/mundo + tarefas
  participant LS as localStorage

  Op->>UI: Delegar quest
  UI->>API: POST /api/mundo/delegar
  API-->>UI: colaborador, execucaoIniciada
  UI->>W: sequenceDelegar(...)
  W->>LS: positions + fala
  alt OpenClaw + gateway
    UI->>API: poll GET /api/mundo/execucao
    API-->>UI: entregue_gateway / erro
    UI->>W: setFala / sequenceEntregar
  end
  Op->>UI: Entregar
  UI->>W: sequenceEntregar
  UI->>API: POST /api/tarefas/:id/concluir
  UI->>LS: addXp (PROGRESS_KEY)
  UI->>UI: refresh + battle log
```

---

## 16. Checklist para o agente desenvolvedor

- [ ] Ler `app/web/office.js`, `world.js`, `app.js` (handlers escritório), `app/src/roster.js`, `office-store.js`
- [ ] Assistir referência local: `docs/referencias/instagram-DZF64M7gAUU/*.mp4`
- [ ] Implementar MVP conforme seção 10 sem novas rotas HTTP
- [ ] Testar com `npm run mesa` e gateway on/off
- [ ] Verificar preview mode e banner de API indisponível
- [ ] Atualizar `docs/09-interface-web.md` com modo RPG
- [ ] Garantir critérios da seção 11

---

## 17. Definição de pronto (DoD)

A gamificação RPG do escritório está **pronta para merge** quando:

1. Um operador consegue, só pela UI do escritório, delegar e entregar uma tarefa real vendo animação + XP + log.
2. O comportamento com gateway offline permanece honesto e testado.
3. Nenhum dado crítico de mesa depende só de localStorage.
4. Este documento permanece como referência de produto da implementação.

---

*Fim do prompt de implementação.*
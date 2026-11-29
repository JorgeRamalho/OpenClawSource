const PROGRESS_KEY = "garra-escritorio-progress";

export function loadProgress() {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return { xp: 0, entregas: 0 };
    const parsed = JSON.parse(raw);
    return { xp: Number(parsed.xp) || 0, entregas: Number(parsed.entregas) || 0 };
  } catch {
    return { xp: 0, entregas: 0 };
  }
}

export function saveProgress(progress) {
  localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
}

export function nivelFromXp(xp) {
  return Math.floor(xp / 100) + 1;
}

export function xpParaProximo(xp) {
  const nivel = nivelFromXp(xp);
  const inicio = (nivel - 1) * 100;
  return { atual: xp - inicio, max: 100, nivel };
}

export function xpPorPrioridade(prioridade) {
  if (prioridade === "alta") return 24;
  if (prioridade === "baixa") return 10;
  return 16;
}

export function cruzouNivel(xpAntes, xpDepois) {
  return nivelFromXp(xpDepois) > nivelFromXp(xpAntes);
}

export function addXp(prioridade) {
  const antes = loadProgress();
  const progress = {
    xp: antes.xp + xpPorPrioridade(prioridade),
    entregas: antes.entregas + 1,
  };
  saveProgress(progress);
  const nivel = nivelFromXp(progress.xp);
  return { ...progress, nivel, subiu: cruzouNivel(antes.xp, progress.xp) };
}

function agentePortrait(agente, escapeHtml, { size = "card" } = {}) {
  if (size === "floor") {
    if (agente.avatar) {
      return `<img class="office-agent-avatar" src="${escapeHtml(agente.avatar)}" width="28" height="28" alt="" />`;
    }
    return `<span class="office-agent-emoji" aria-hidden="true">${agente.emoji}</span>`;
  }
  if (agente.avatar) {
    return `<span class="roster-portrait" aria-hidden="true"><img class="roster-portrait-img" src="${escapeHtml(agente.avatar)}" width="26" height="26" alt="" /></span>`;
  }
  return `<span class="roster-emoji" aria-hidden="true">${agente.emoji}</span>`;
}

function atributoBars(atributos, escapeHtml) {
  const labels = [
    ["execucao", "Execução"],
    ["contexto", "Contexto"],
    ["velocidade", "Velocidade"],
    ["disciplina", "Disciplina"],
  ];
  const rows = labels
    .map(([key, rotulo]) => {
      const valor = atributos[key] ?? 0;
      return `<div class="attr-row"><span>${rotulo}</span><span class="attr-track"><i style="width:${valor}%"></i></span></div>`;
    })
    .join("");
  return `<div class="roster-attrs">${rows}</div>`;
}

function rosterTag(agente) {
  if (agente.openclaw) return '<span class="roster-tag">OpenClaw</span>';
  return '<span class="roster-tag is-empty" aria-hidden="true"></span>';
}

function presencaAgente(agente, minhas, gateway) {
  if (minhas.length) {
    return {
      dot: "is-busy",
      presenca: "busy",
      rotulo: minhas.length === 1 ? "Em execução" : `Em execução · ${minhas.length}`,
    };
  }
  if (agente.openclaw && !gateway.online) {
    return { dot: "is-off", presenca: "off", rotulo: "Gateway offline" };
  }
  if (agente.openclaw && gateway.online) {
    return { dot: "is-on", presenca: "sync", rotulo: "Sincronizado" };
  }
  return { dot: "is-on", presenca: "on", rotulo: "Disponível" };
}

function acoesTarefa(tarefa, agente, escapeHtml) {
  return `
    <div class="office-job-actions">
      <button type="button" class="btn btn-ghost btn-sm" data-office-delegar="${escapeHtml(tarefa.id)}" data-agent-target="${escapeHtml(agente.id)}" data-openclaw="${agente.openclaw ? "1" : "0"}" data-task-title="${escapeHtml(tarefa.titulo)}">Delegar</button>
      <button type="button" class="btn btn-primary btn-sm" data-office-complete="${escapeHtml(tarefa.id)}" data-priority="${escapeHtml(tarefa.prioridade)}" data-agent-target="${escapeHtml(agente.id)}">Entregar</button>
    </div>
  `;
}

function resolveAgente(tarefaId, mundo, helpers) {
  const deleg = mundo.delegacoes?.[tarefaId];
  if (deleg?.colaboradorId) {
    return mundo.colaboradores.find((c) => c.id === deleg.colaboradorId) ?? mundo.colaboradores[0];
  }
  return helpers.colaboradorParaTarefa(tarefaId, mundo.delegacoes);
}

function rotuloAgenteStatus(agente, mundo, resumo, helpers) {
  const delegacoes = mundo.delegacoes ?? {};
  const destaques = resumo.destaques ?? [];
  const abertas = destaques.filter((tarefa) => helpers.colaboradorParaTarefa(tarefa.id, delegacoes).id === agente.id).length;
  if (abertas > 0) return abertas === 1 ? "Em execução · 1 aberta" : `Em execução · ${abertas} abertas`;
  if (mundo.gateway?.online && agente.openclaw) return "Sincronizado";
  return "Disponível";
}

export function renderAgentsPage(state, helpers) {
  const { escapeHtml } = helpers;
  const { mundo, resumo } = state;
  if (!mundo?.colaboradores?.length) {
    return `<section class="page"><p class="banner">Carregando elenco…</p></section>`;
  }
  const { colaboradores, salas } = mundo;
  const cards = colaboradores
    .map((agente) => {
      const sala = salas[agente.sala]?.rotulo ?? "";
      const status = rotuloAgenteStatus(agente, mundo, resumo, helpers);
      const meta = sala ? `${status} · ${sala}` : status;
      return `
      <article
        class="roster-card roster-card-action"
        data-goto-escritorio-agent="${escapeHtml(agente.id)}"
        style="--agent-cor:${escapeHtml(agente.cor)}"
        role="link"
        tabindex="0"
      >
        <header>
          ${agentePortrait(agente, escapeHtml)}
          <div>
            <h3>${escapeHtml(agente.nome)}</h3>
            <p>${escapeHtml(agente.cargo)}</p>
          </div>
        </header>
        <p class="roster-funcao">${escapeHtml(agente.funcao)}</p>
        <p class="roster-status">${escapeHtml(meta)}</p>
        ${atributoBars(agente.atributos, escapeHtml)}
        ${rosterTag(agente)}
        <span class="roster-go">Ver no escritório</span>
      </article>
    `;
    })
    .join("");
  return `
    <section class="page">
      <header>
        <p class="eyebrow">Elenco</p>
        <h1>Agents</h1>
        <p class="lede">Colaboradores do projeto. Clique em um card para abrir o Escritório com o avatar em foco.</p>
      </header>
      <div class="office-roster-grid page-agents-grid">${cards}</div>
    </section>
  `;
}

export function renderEscritorio(state, helpers) {
  const { escapeHtml, formatWhen, priorityLabel } = helpers;
  const { resumo, mundo, avisoEscritorio } = state;
  if (!mundo) {
    if (avisoEscritorio) {
      return `
        <section class="page">
          <p class="banner" role="alert">${escapeHtml(avisoEscritorio)}</p>
          <p class="lede">Notas, Mesa e Tarefas continuam funcionando. Só o Escritório 2D depende da API <code>/api/mundo</code>.</p>
        </section>
      `;
    }
    return `<section class="page"><p class="banner">Carregando universo do escritório…</p></section>`;
  }

  const tarefas = resumo.destaques ?? [];
  const progress = loadProgress();
  const barra = xpParaProximo(progress.xp);
  const gateway = mundo.gateway ?? { online: false };
  const { colaboradores, salas } = mundo;

  const salasHtml = Object.entries(salas)
    .map(
      ([id, sala]) => `
      <div class="office-room" data-room="${escapeHtml(id)}" style="--room-x:${sala.x}%;--room-y:${sala.y}%;--room-cor:${sala.cor ?? "#ff6b4a"}">
        <span class="office-room-glow" aria-hidden="true"></span>
        <span class="office-room-desk" aria-hidden="true"></span>
        ${id === "lounge" ? '<span class="room-prop room-prop-ping" aria-hidden="true"></span>' : ""}
        ${id === "gateway" ? '<span class="room-prop room-prop-crystal" aria-hidden="true"></span>' : ""}
        ${id === "mesa" ? '<span class="room-prop room-prop-round" aria-hidden="true"></span>' : ""}
        <span class="office-room-label">${escapeHtml(sala.rotulo)}</span>
      </div>
    `,
    )
    .join("");

  const agentesHtml = colaboradores
    .map((agente) => {
      const sala = salas[agente.sala];
      const ax = (sala?.x ?? 50) + (agente.offsetX ?? 0);
      const ay = (sala?.y ?? 50) + (agente.offsetY ?? 0);
      const minhas = tarefas.filter((t) => resolveAgente(t.id, mundo, helpers).id === agente.id);
      const rotulo = minhas.length ? "Em execução" : gateway.online && agente.openclaw ? "Sincronizado" : "Disponível";
      return `
      <button
        type="button"
        class="office-agent"
        data-agent="${escapeHtml(agente.id)}"
        data-estado="livre"
        style="--agent-x:${ax}%;--agent-y:${ay}%;--agent-cor:${agente.cor};--agent-depth:${Math.round(ay)}"
        aria-label="${escapeHtml(agente.nome)}, ${escapeHtml(rotulo)}"
      >
        <span class="office-agent-shadow" aria-hidden="true"></span>
        <span class="office-bubble" data-bubble hidden></span>
        <span class="office-agent-orb" aria-hidden="true"></span>
        ${agentePortrait(agente, escapeHtml, { size: "floor" })}
        <span class="office-agent-nome">${escapeHtml(agente.nome)}</span>
        <span class="office-agent-cargo">${escapeHtml(agente.cargo)}</span>
        <span class="office-agent-status">${escapeHtml(rotulo)}</span>
      </button>
    `;
    })
    .join("");

  const liveHtml = colaboradores
    .map((agente) => {
      const minhas = tarefas.filter((tarefa) => resolveAgente(tarefa.id, mundo, helpers).id === agente.id);
      const presenca = presencaAgente(agente, minhas, gateway);
      const sala = salas[agente.sala]?.rotulo ?? "";
      const jobs = minhas.length
        ? minhas
            .map(
              (tarefa) => `
              <div class="live-job">
                <p>${escapeHtml(tarefa.titulo)}</p>
                ${acoesTarefa(tarefa, agente, escapeHtml)}
              </div>
            `,
            )
            .join("")
        : `<p class="live-empty">Nenhuma tarefa aberta com este colaborador.</p>`;
      return `
        <li class="live-row" data-live-agent="${escapeHtml(agente.id)}" data-presenca="${presenca.presenca}" data-rotulo="${escapeHtml(presenca.rotulo)}">
          <button type="button" class="live-main" data-live-focus="${escapeHtml(agente.id)}" aria-expanded="false">
            <span class="live-dot ${presenca.dot}" aria-hidden="true"></span>
            ${agentePortrait(agente, escapeHtml)}
            <span class="live-copy">
              <strong>${escapeHtml(agente.nome)}</strong>
              <span class="live-status">${escapeHtml(presenca.rotulo)}</span>
            </span>
          </button>
          <div class="live-ficha" hidden>
            <p class="live-funcao">${escapeHtml(agente.funcao)}</p>
            <p class="live-sala">${escapeHtml(sala)} · ${escapeHtml(agente.cargo)}</p>
            ${jobs}
          </div>
        </li>
      `;
    })
    .join("");

  const hallsHtml = [34, 66]
    .map(
      (pos) =>
        `<div class="office-hall office-hall-h" style="--hall:${pos}%"></div><div class="office-hall office-hall-v" style="--hall:${pos}%"></div>`,
    )
    .join("");

  const filaHtml = tarefas.length
    ? tarefas
        .map((tarefa) => {
          const agente = resolveAgente(tarefa.id, mundo, helpers);
          const deleg = mundo.delegacoes?.[tarefa.id];
          const delegada = Boolean(deleg);
          const execEstado = deleg?.estado ?? "";
          const execResumo = deleg?.execucao?.resumo;
          const autoConcluida = deleg?.execucao?.autoConcluida;
          const execBadge =
            execEstado === "executando"
              ? '<span class="office-exec office-exec-run">OpenClaw executando…</span>'
              : execEstado === "entregue_gateway"
                ? '<span class="office-exec office-exec-ok">Turno no gateway</span>'
                : execEstado === "erro_gateway"
                  ? '<span class="office-exec office-exec-erro">Erro no gateway</span>'
                  : "";
          return `
          <article class="office-job ${delegada ? "is-delegada" : ""} ${execEstado === "executando" ? "is-running" : ""}" data-office-job="${escapeHtml(tarefa.id)}">
            <header class="office-job-head">
              <span class="priority ${escapeHtml(tarefa.prioridade)} quest-rank quest-rank-${escapeHtml(tarefa.prioridade)}"><span class="dot"></span>${escapeHtml(priorityLabel(tarefa.prioridade))}</span>
              <span class="id-tag">${escapeHtml(tarefa.id)}</span>
            </header>
            <h3 class="office-job-title">${escapeHtml(tarefa.titulo)}</h3>
            <p class="office-job-meta">
              ${delegada ? "Delegada" : "Sugerida"} para <strong>${escapeHtml(agente.nome)}</strong>
              · ${escapeHtml(formatWhen(tarefa.criadaEm))}
            </p>
            ${execBadge}
            ${autoConcluida ? '<span class="office-exec office-exec-ok">Concluída na mesa</span>' : ""}
            ${execResumo ? `<p class="office-exec-resumo">${escapeHtml(execResumo)}</p>` : ""}
            ${acoesTarefa(tarefa, agente, escapeHtml)}
          </article>
        `;
        })
        .join("")
    : `
      <div class="office-empty-jobs">
        <p>Nenhuma tarefa aberta na fila.</p>
        <button type="button" class="btn btn-primary" data-open="tarefa">Criar trabalho</button>
      </div>
    `;

  const partyHtml = colaboradores
    .slice(0, 6)
    .map((agente) => {
      const minhas = tarefas.filter((tarefa) => resolveAgente(tarefa.id, mundo, helpers).id === agente.id);
      const estado = minhas.length ? "executando" : "livre";
      return `
        <button type="button" class="party-orb" data-live-focus="${escapeHtml(agente.id)}" data-party-estado="${estado}" style="--agent-cor:${escapeHtml(agente.cor)}" title="${escapeHtml(agente.nome)}" aria-label="${escapeHtml(agente.nome)}">
          <span aria-hidden="true">${agente.emoji}</span>
        </button>
      `;
    })
    .join("");
  const partyExtra = colaboradores.length > 6 ? `<span class="party-more">+${colaboradores.length - 6}</span>` : "";

  const gatewayChip = gateway.online
    ? '<span class="chip chip-gateway is-on"><strong>Gateway</strong> :18789</span>'
    : '<span class="chip chip-gateway is-off"><strong>Gateway</strong> offline</span>';

  return `
    <section class="page page-office page-office-2d" data-office-root>
      <div class="office-aura office-aura-a" aria-hidden="true"></div>
      <div class="office-aura office-aura-b" aria-hidden="true"></div>
      <header class="office-hero">
        <div>
          <p class="eyebrow eyebrow-glow">OpenClaw · universo 2D</p>
          <h1 class="office-title">Colaboradores que <em>andam</em> e <em>entregam</em></h1>
          <p class="lede">Delegar aproxima a câmera, solta a fala do avatar e, com o gateway no ar, dispara um turno real via <code>openclaw agent</code>.</p>
        </div>
      </header>

      <div class="office-layout">
        <div class="office-play">
          <div class="office-stage">
            <div class="office-hud">
              <div class="office-xp" aria-label="Nível ${barra.nivel}">
                <div class="office-xp-head"><span>Nível ${barra.nivel}</span><span>${barra.atual}/${barra.max} XP</span></div>
                <div class="office-xp-track"><div class="office-xp-fill" style="width:${(barra.atual / barra.max) * 100}%"></div></div>
                <p class="office-xp-foot">${progress.entregas} entrega(s) neste navegador</p>
              </div>
              <div class="party-strip" aria-label="Party">
                ${partyHtml}
                ${partyExtra}
                <span class="party-count">${colaboradores.length} AGENTS</span>
              </div>
              <div class="office-hud-actions">
                ${gatewayChip}
                <button type="button" class="btn btn-ghost btn-sm" data-office-overview>Visão geral</button>
              </div>
            </div>
            <div class="office-viewport">
              <div class="ff-menu" data-ff-menu hidden></div>
              <div class="office-camera" data-office-camera>
                <div class="office-floor office-floor-2d" aria-label="Mapa do escritório">
                  <canvas class="office-trails" aria-hidden="true"></canvas>
                  <div class="office-floor-grid" aria-hidden="true"></div>
                  ${hallsHtml}
                  ${salasHtml}
                  ${agentesHtml}
                </div>
              </div>
            </div>
            <ol class="ff-log" data-ff-log aria-label="Registro da party"></ol>
          </div>
          <aside class="office-live" aria-label="Agentes ao vivo">
            <header class="office-live-head">
              <h2>Agentes</h2>
              <span class="live-badge">LIVE</span>
            </header>
            <ul class="office-live-list">${liveHtml}</ul>
          </aside>
        </div>

        <aside class="office-panel">
          <header class="office-panel-head">
            <h2>Fila ao vivo</h2>
            <div class="office-stats">
              <span class="chip"><strong>${resumo.abertas}</strong> abertas</span>
              <span class="chip"><strong>${resumo.concluidas}</strong> feitas</span>
            </div>
          </header>
          <div class="office-jobs">${filaHtml}</div>
        </aside>
      </div>
    </section>
  `;
}

export function pulseAgent(agentId) {
  const btn = document.querySelector(`[data-agent="${agentId}"]`);
  if (!btn) return;
  btn.classList.add("is-pulse");
  window.setTimeout(() => btn.classList.remove("is-pulse"), 900);
}

export function celebrateAgent(agentId) {
  const btn = document.querySelector(`[data-agent="${agentId}"]`);
  if (!btn) return;
  btn.classList.add("is-celebrate");
  window.setTimeout(() => btn.classList.remove("is-celebrate"), 1600);
}

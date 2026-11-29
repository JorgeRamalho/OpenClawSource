import { addXp, celebrateAgent, pulseAgent, renderAgentsPage, renderEscritorio } from "./office.js";
import { abrirMenuComando, fecharMenuComando, flashLevelUp, paintBattleLog, pushBattleLog } from "./office-rpg.js";
import {
  PREVIEW_WRITE_MSG,
  applyPreviewState,
  isRemoteStaticHost,
  loadPreviewSnapshot,
  previewBannerHtml,
  previewBusca,
} from "./preview.js";
import { getOfficeWorld, mountOfficeWorld } from "./world.js";

const views = new Set(["guru", "escritorio", "mesa", "agents", "tarefas", "notas", "busca"]);
const DEFAULT_API_ORIGIN = "http://127.0.0.1:18790";
const EXPECTED_API_REV = 2;

const STALE_MESA_MSG =
  "O processo npm run mesa na porta 18790 está desatualizado. No terminal do projeto rode npm run mesa:restart (ou pare o mesa antigo e rode npm run mesa de novo). Depois atualize a página com F5.";

let apiOrigin = "";

const ui = {
  conteudo: document.querySelector("#conteudo"),
  chips: document.querySelector("#chips-resumo"),
  busca: document.querySelector("#campo-busca"),
  formBusca: document.querySelector("#busca-rapida"),
  toast: document.querySelector("#toast"),
  tema: document.querySelector("#alternar-tema"),
  temaRotulo: document.querySelector("#tema-rotulo"),
  dialogoTarefa: document.querySelector("#dialogo-tarefa"),
  dialogoNota: document.querySelector("#dialogo-nota"),
  formTarefa: document.querySelector("#form-tarefa"),
  formNota: document.querySelector("#form-nota"),
  erroTarefa: document.querySelector("#erro-tarefa"),
  erroNota: document.querySelector("#erro-nota"),
};

const state = {
  modo: "live",
  view: "guru",
  filtro: "aberta",
  resumo: { abertas: 0, concluidas: 0, notas: 0, destaques: [] },
  tarefas: [],
  notas: [],
  busca: { termo: "", tarefas: [], notas: [] },
  mundo: null,
  erro: "",
  avisoEscritorio: "",
  agenteFoco: "",
  previewSnapshot: null,
};

let focarAgente = false;
let menuAgente = "";
let nivelPendente = 0;

function colaboradorParaTarefa(tarefaId, delegacoes = {}) {
  if (delegacoes[tarefaId]?.colaboradorId && state.mundo?.colaboradores) {
    return (
      state.mundo.colaboradores.find((item) => item.id === delegacoes[tarefaId].colaboradorId) ??
      state.mundo.colaboradores[0]
    );
  }
  if (!state.mundo?.colaboradores?.length) return { id: "garra", nome: "Garra" };
  const n = Number(String(tarefaId).replace(/\D/g, "")) || 1;
  return state.mundo.colaboradores[(n - 1) % state.mundo.colaboradores.length];
}

let toastTimer = 0;
let execPollTimer = 0;

async function pollExecucaoGateway(tarefaId, agentId) {
  window.clearInterval(execPollTimer);
  const world = getOfficeWorld();
  if (world) world.setAgentVisual(agentId, { estado: "executando" });

  let tentativas = 0;
  const max = 120;
  execPollTimer = window.setInterval(async () => {
    tentativas += 1;
    try {
      const payload = await api(`/api/mundo/execucao?tarefaId=${encodeURIComponent(tarefaId)}`);
      const estado = payload.delegacao?.estado;
      if (estado === "executando" && tentativas < max) {
        if (tentativas === 1 && world) world.setFala(agentId, "Executando no gateway…");
        return;
      }

      window.clearInterval(execPollTimer);
      if (estado === "entregue_gateway") {
        if (world) {
          if (payload.delegacao.execucao?.autoConcluida) {
            await world.sequenceEntregar(agentId);
            world.celebrate(agentId);
          } else {
            world.setFala(agentId, payload.delegacao.execucao?.resumo || "Turno no gateway.");
            world.celebrate(agentId);
          }
        }
        announce(payload.delegacao.execucao?.resumo ?? "OpenClaw concluiu o turno.");
      } else if (estado === "erro_gateway") {
        if (world) world.setFala(agentId, payload.delegacao.execucao?.resumo || "Falha no gateway.");
        announce(payload.delegacao.execucao?.resumo ?? "Falha na execução via gateway.");
      }
      await refresh();
    } catch {
      if (tentativas >= max) window.clearInterval(execPollTimer);
    }
  }, 2000);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatWhen(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function parseHash() {
  const raw = window.location.hash.replace(/^#\/?/, "");
  const [path, query = ""] = raw.split("?");
  const params = new URLSearchParams(query);
  const view = path && views.has(path) ? path : "guru";
  return { view, q: params.get("q") ?? "" };
}

async function probeApiOrigin(origin) {
  try {
    const response = await fetch(`${origin}/api/saude`, { headers: { accept: "application/json" } });
    const type = response.headers.get("content-type") ?? "";
    if (!type.includes("application/json")) return { ok: false, stale: false };
    const payload = await response.json();
    if (payload?.ok !== true) return { ok: false, stale: false };
    const rev = Number(payload.apiRev ?? 1);
    if (rev < EXPECTED_API_REV) return { ok: false, stale: true };
    return { ok: true, stale: false };
  } catch {
    return { ok: false, stale: false };
  }
}

function apiOriginCandidates() {
  const candidates = [];
  const onMesaPort = window.location.port === "18790";
  if (!onMesaPort) candidates.push(DEFAULT_API_ORIGIN);
  if (window.location.origin && !candidates.includes(window.location.origin)) {
    candidates.push(window.location.origin);
  }
  if (!candidates.includes(DEFAULT_API_ORIGIN)) candidates.push(DEFAULT_API_ORIGIN);
  return candidates;
}

async function resolveApiOrigin() {
  if (apiOrigin) return apiOrigin;
  let viuDesatualizado = false;
  for (const origin of apiOriginCandidates()) {
    const probe = await probeApiOrigin(origin);
    if (probe.stale) viuDesatualizado = true;
    if (probe.ok) {
      apiOrigin = origin;
      return apiOrigin;
    }
  }
  if (viuDesatualizado) throw new Error(STALE_MESA_MSG);
  throw new Error(
    "O servidor da mesa não está no ar. No terminal do projeto, rode: npm run mesa. Depois abra http://127.0.0.1:18790 (ou atualize esta página com F5).",
  );
}

async function api(pathname, options = {}) {
  if (state.modo === "preview") throw new Error(PREVIEW_WRITE_MSG);
  const origin = await resolveApiOrigin();
  const response = await fetch(`${origin}${pathname}`, {
    headers: { accept: "application/json", ...(options.body ? { "content-type": "application/json" } : {}) },
    ...options,
  });
  const type = response.headers.get("content-type") ?? "";
  if (!type.includes("application/json")) {
    throw new Error(
      origin === window.location.origin
        ? "Esta porta só serve arquivos estáticos. Abra http://127.0.0.1:18790 ou rode npm run mesa antes do Live Server."
        : "A mesa em 127.0.0.1:18790 não devolveu JSON. Confira se npm run mesa está rodando.",
    );
  }
  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error("Resposta ilegível da mesa (JSON inválido).");
  }
  if (!payload.ok) {
    const error = new Error(payload.erro || "Falha na mesa.");
    error.codigo = payload.codigo;
    throw error;
  }
  return payload;
}

function announce(message) {
  ui.toast.textContent = message;
  ui.toast.classList.add("is-on");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => ui.toast.classList.remove("is-on"), 2800);
  pushBattleLog(message);
}

function showError(node, message) {
  node.hidden = !message;
  node.textContent = message;
}

function priorityLabel(value) {
  if (value === "alta") return "Alta";
  if (value === "baixa") return "Baixa";
  return "Média";
}

function taskCard(tarefa, { complete = false } = {}) {
  const action =
    complete && tarefa.status === "aberta"
      ? `<button type="button" class="btn btn-quiet" data-complete="${escapeHtml(tarefa.id)}">Concluir</button>`
      : "";
  const detalhe = tarefa.detalhe
    ? `<p class="card-body">${escapeHtml(tarefa.detalhe)}</p>`
    : "";
  const when = tarefa.status === "concluida" && tarefa.concluidaEm
    ? `concluída ${escapeHtml(formatWhen(tarefa.concluidaEm))}`
    : `aberta ${escapeHtml(formatWhen(tarefa.criadaEm))}`;
  return `
    <article class="card ${tarefa.status === "concluida" ? "is-done" : ""}">
      <span class="priority ${escapeHtml(tarefa.prioridade)}"><span class="dot"></span>${escapeHtml(priorityLabel(tarefa.prioridade))}</span>
      <div>
        <h3 class="card-title">${escapeHtml(tarefa.titulo)}</h3>
        <div class="card-meta">
          <span class="id-tag">${escapeHtml(tarefa.id)}</span>
          <span>${when}</span>
        </div>
        ${detalhe}
      </div>
      ${action}
    </article>
  `;
}

function noteCard(nota) {
  return `
    <article class="card">
      <span class="priority baixa"><span class="dot"></span>Nota</span>
      <div>
        <h3 class="card-title">${escapeHtml(nota.titulo)}</h3>
        <div class="card-meta">
          <span class="id-tag">${escapeHtml(nota.id)}</span>
          <span>${escapeHtml(formatWhen(nota.criadaEm))}</span>
        </div>
        <p class="card-body">${escapeHtml(nota.corpo)}</p>
      </div>
    </article>
  `;
}

function emptyState(title, text, action = "") {
  return `
    <section class="empty">
      <p class="eyebrow">Quadro</p>
      <h2>${escapeHtml(title)}</h2>
      <p>${escapeHtml(text)}</p>
      ${action}
    </section>
  `;
}

function renderChips() {
  const { abertas, concluidas, notas } = state.resumo;
  ui.chips.innerHTML = `
    <span class="chip"><strong>${abertas}</strong> abertas</span>
    <span class="chip"><strong>${concluidas}</strong> feitas</span>
    <span class="chip"><strong>${notas}</strong> notas</span>
  `;
}

function renderNav() {
  for (const link of document.querySelectorAll(".nav-link")) {
    link.classList.toggle("is-active", link.dataset.view === state.view);
  }
}

function aplicarFocoAgente() {
  const id = state.agenteFoco;
  for (const el of document.querySelectorAll("#conteudo [data-agent]")) {
    el.classList.toggle("is-picked", Boolean(id) && el.dataset.agent === id);
  }
  if (state.view !== "escritorio" || !id) return;
  const el = document.querySelector(`#conteudo [data-agent="${CSS.escape(id)}"]`);
  if (el?.parentElement) {
    el.parentElement.appendChild(el);
  }
  if (!focarAgente || !el) return;
  focarAgente = false;
  pulseAgent(id);
  abrirFicha(id, { force: true });
}

function fecharFichas() {
  for (const item of document.querySelectorAll("[data-live-agent]")) {
    item.classList.remove("is-open");
    const ficha = item.querySelector(".live-ficha");
    if (ficha) ficha.hidden = true;
    item.querySelector("[data-live-focus]")?.setAttribute("aria-expanded", "false");
  }
}

function abrirFicha(id, { force = false } = {}) {
  const row = document.querySelector(`[data-live-agent="${CSS.escape(id)}"]`);
  const willOpen = force || !row?.classList.contains("is-open");
  fecharFichas();
  if (willOpen && row) {
    row.classList.add("is-open");
    const ficha = row.querySelector(".live-ficha");
    if (ficha) ficha.hidden = false;
    row.querySelector("[data-live-focus]")?.setAttribute("aria-expanded", "true");
    row.scrollIntoView({ block: "nearest" });
  }
  state.agenteFoco = willOpen ? id : "";
  menuAgente = willOpen ? id : "";
  for (const el of document.querySelectorAll("#conteudo [data-agent]")) {
    el.classList.toggle("is-picked", willOpen && el.dataset.agent === id);
  }
  const world = getOfficeWorld();
  if (willOpen) {
    world?.focus(id);
    abrirMenuComando(id);
  } else {
    fecharMenuComando();
    world?.overview();
  }
}

function renderGuru() {
  return `
    <section class="page">
      <header class="hero">
        <div>
          <p class="eyebrow">Orientação</p>
          <h1>Guru Office</h1>
          <p class="lede">Mesa Garra na web: tarefas, notas, agentes e o mesmo arquivo que a CLI. A interface lê e grava a base local; o OpenClaw entra quando o gateway está configurado.</p>
        </div>
      </header>
      <div class="list">
        <article class="card">
          <div>
            <h3 class="card-title">Antes de usar</h3>
            <p class="card-body">Na raiz do projeto rode <code>npm run mesa</code> e abra <code>http://127.0.0.1:18790</code>. Na Vercel você vê o <strong>modo vitrine</strong> (dados de exemplo). Gravação real só com a mesa local.</p>
          </div>
        </article>
        <article class="card">
          <div>
            <h3 class="card-title">O que cada seção faz</h3>
            <p class="card-body"><strong>Escritório</strong> — mapa dos agentes, fila ao vivo e delegação. <strong>Mesa</strong> — resumo do que está aberto. <strong>Tarefas</strong> e <strong>Notas</strong> — lista e registro. <strong>Busca</strong> — consulta na base (atalho <kbd>/</kbd> na barra superior).</p>
          </div>
        </article>
        <article class="card">
          <div>
            <h3 class="card-title">CLI e agente</h3>
            <p class="card-body">O agente continua operando via <code>node app/src/cli.js</code> (ou <code>npm run garra</code>). Web e CLI não competem: gravam o mesmo <code>garra.json</code>.</p>
          </div>
        </article>
      </div>
      <div class="top-actions">
        <a class="btn btn-primary" href="#/escritorio">Ir ao escritório</a>
        <a class="btn btn-ghost" href="#/mesa">Ver a mesa</a>
      </div>
    </section>
  `;
}

function renderMesa() {
  const { abertas, concluidas, notas, destaques } = state.resumo;
  const lista = destaques.length
    ? `<div class="list">${destaques.map((tarefa) => taskCard(tarefa, { complete: true })).join("")}</div>`
    : emptyState(
        abertas === 0 && (concluidas > 0 || notas > 0) ? "Nada aberto no momento." : "A mesa está limpa.",
        "Quando o trabalho chegar, ele senta aqui — alta primeiro, depois o restante.",
        `<button type="button" class="btn btn-primary" data-open="tarefa">Nova tarefa</button>`,
      );
  return `
    <section class="page">
      <header class="hero">
        <div>
          <p class="eyebrow">Resumo</p>
          <h1>O que está aberto</h1>
          <p class="lede">O Guru Office mostra o quadro da base local. Nada aqui substitui a CLI; as duas escrevem o mesmo arquivo.</p>
        </div>
      </header>
      <div class="metrics">
        <article class="metric"><span>Abertas</span><strong>${abertas}</strong></article>
        <article class="metric"><span>Concluídas</span><strong>${concluidas}</strong></article>
        <article class="metric"><span>Notas</span><strong>${notas}</strong></article>
      </div>
      ${lista}
    </section>
  `;
}

function renderTarefas() {
  const filtros = ["aberta", "concluida", "todas"]
    .map((filtro) => {
      const label = filtro === "aberta" ? "Abertas" : filtro === "concluida" ? "Concluídas" : "Todas";
      return `<button type="button" class="filter ${state.filtro === filtro ? "is-active" : ""}" data-filtro="${filtro}">${label}</button>`;
    })
    .join("");
  const lista = state.tarefas.length
    ? `<div class="list">${state.tarefas.map((tarefa) => taskCard(tarefa, { complete: true })).join("")}</div>`
    : emptyState(
        "Nenhuma tarefa neste filtro.",
        "Crie uma tarefa ou mude o status. Prioridade omitida vira média.",
        `<button type="button" class="btn btn-primary" data-open="tarefa">Nova tarefa</button>`,
      );
  return `
    <section class="page">
      <header class="toolbar">
        <div>
          <p class="eyebrow">Trabalho</p>
          <h1>Tarefas</h1>
        </div>
        <div class="filters" role="tablist" aria-label="Status">${filtros}</div>
      </header>
      ${lista}
    </section>
  `;
}

function renderNotas() {
  const lista = state.notas.length
    ? `<div class="list">${state.notas.map(noteCard).join("")}</div>`
    : emptyState(
        "Nenhuma nota gravada.",
        "Notas guardam decisões e contexto. O corpo é obrigatório.",
        `<button type="button" class="btn btn-primary" data-open="nota">Nova nota</button>`,
      );
  return `
    <section class="page">
      <header>
        <p class="eyebrow">Contexto</p>
        <h1>Notas</h1>
      </header>
      ${lista}
    </section>
  `;
}

function renderBusca() {
  const { termo, tarefas, notas } = state.busca;
  if (!termo) {
    return `
      <section class="page">
        <header>
          <p class="eyebrow">Consulta</p>
          <h1>Buscar na mesa</h1>
          <p class="lede">A busca ignora acentos e maiúsculas. Pressione / para focar o campo.</p>
        </header>
        ${emptyState("Digite um termo.", "Tarefas e notas aparecem juntos, cada uma com o próprio id.")}
      </section>
    `;
  }
  const tarefasHtml = tarefas.length
    ? `<h2 class="group-title">Tarefas</h2><div class="list">${tarefas.map((tarefa) => taskCard(tarefa, { complete: true })).join("")}</div>`
    : "";
  const notasHtml = notas.length
    ? `<h2 class="group-title">Notas</h2><div class="list">${notas.map(noteCard).join("")}</div>`
    : "";
  const vazio = !tarefas.length && !notas.length
    ? emptyState("A base não contém esse item.", `Nada encontrado para “${termo}”.`)
    : "";
  return `
    <section class="page">
      <header>
        <p class="eyebrow">Consulta</p>
        <h1>${escapeHtml(termo)}</h1>
        <p class="lede">${tarefas.length} tarefa(s), ${notas.length} nota(s).</p>
      </header>
      ${vazio}${tarefasHtml}${notasHtml}
    </section>
  `;
}

function updateChromeForModo() {
  const preview = state.modo === "preview";
  document.body.dataset.modo = state.modo;
  for (const id of ["#abrir-tarefa", "#abrir-nota"]) {
    const btn = document.querySelector(id);
    if (btn) {
      btn.disabled = preview;
      btn.title = preview ? PREVIEW_WRITE_MSG : "";
    }
  }
}

function render() {
  renderNav();
  renderChips();
  updateChromeForModo();
  if (state.erro && state.modo !== "preview") {
    ui.conteudo.innerHTML = `<section class="page"><p class="banner" role="alert">${escapeHtml(state.erro)}</p></section>`;
    return;
  }
  const pages = {
    guru: renderGuru,
    escritorio: () =>
      renderEscritorio(state, { escapeHtml, formatWhen, priorityLabel, colaboradorParaTarefa }),
    mesa: renderMesa,
    agents: () =>
      renderAgentsPage(state, { escapeHtml, colaboradorParaTarefa }),
    tarefas: renderTarefas,
    notas: renderNotas,
    busca: renderBusca,
  };
  const previewStrip = state.modo === "preview" ? previewBannerHtml(escapeHtml) : "";
  ui.conteudo.innerHTML = previewStrip + pages[state.view]();
  if (state.view === "escritorio" && state.mundo) {
    mountOfficeWorld(ui.conteudo, state.mundo);
    paintBattleLog(ui.conteudo);
    if (menuAgente && state.agenteFoco === menuAgente) abrirMenuComando(menuAgente);
    if (nivelPendente) {
      const nivel = nivelPendente;
      nivelPendente = 0;
      flashLevelUp(nivel);
      pushBattleLog(`Subiu para o nível ${nivel}.`);
    }
  }
  aplicarFocoAgente();
}

function mensagemMundoFalhou(error) {
  if (error?.message === "Rota desconhecida." || error?.codigo === "comando") return STALE_MESA_MSG;
  return error instanceof Error ? error.message : String(error);
}

async function enterPreviewMode() {
  const snapshot = await loadPreviewSnapshot();
  state.previewSnapshot = snapshot;
  applyPreviewState(state, snapshot);
  refreshPreviewLists();
}

function refreshPreviewLists() {
  const snap = state.previewSnapshot;
  if (!snap) return;
  if (state.view === "tarefas") {
    if (state.filtro === "aberta") state.tarefas = snap.tarefas.filter((t) => t.status !== "concluida");
    else if (state.filtro === "concluida") state.tarefas = snap.tarefas.filter((t) => t.status === "concluida");
    else state.tarefas = structuredClone(snap.tarefas);
  }
  if (state.view === "notas") state.notas = structuredClone(snap.notas);
  if (state.view === "busca" && state.busca.termo) {
    state.busca = previewBusca(snap, state.busca.termo);
  }
}

async function refresh() {
  if (state.modo === "preview" && state.previewSnapshot) {
    refreshPreviewLists();
    render();
    return;
  }
  try {
    state.modo = "live";
    state.resumo = await api("/api/resumo");
    state.avisoEscritorio = "";
    try {
      const mundo = await api("/api/mundo");
      state.mundo = {
        colaboradores: mundo.colaboradores,
        salas: mundo.salas,
        delegacoes: mundo.delegacoes,
        gateway: mundo.gateway,
      };
    } catch (mundoError) {
      if (state.view === "escritorio") {
        state.mundo = null;
        state.avisoEscritorio = mensagemMundoFalhou(mundoError);
      }
    }
    if (state.view === "tarefas") {
      const payload = await api(`/api/tarefas?status=${encodeURIComponent(state.filtro)}`);
      state.tarefas = payload.tarefas;
    }
    if (state.view === "notas") {
      const payload = await api("/api/notas");
      state.notas = payload.notas;
    }
    if (state.view === "busca" && state.busca.termo) {
      state.busca = await api(`/api/buscar?q=${encodeURIComponent(state.busca.termo)}`);
    }
    state.erro = "";
  } catch (error) {
    apiOrigin = "";
    if (window.location.protocol === "file:") {
      state.modo = "live";
      state.erro = "Abra a mesa com npm run mesa. O arquivo sozinho não grava a base.";
    } else if (isRemoteStaticHost()) {
      try {
        await enterPreviewMode();
      } catch {
        state.modo = "live";
        state.erro = error.message;
      }
    } else {
      state.modo = "live";
      state.erro = error.message;
    }
  }
  render();
}

function routeFromHash() {
  const { view, q } = parseHash();
  state.view = view;
  if (q) {
    state.busca.termo = q;
    ui.busca.value = q;
  }
  void refresh();
}

function applyTheme(theme) {
  const next = theme === "claro" ? "claro" : "escuro";
  document.documentElement.dataset.tema = next;
  localStorage.setItem("garra-tema", next);
  ui.tema.setAttribute("aria-pressed", String(next === "escuro"));
  ui.temaRotulo.textContent = next === "escuro" ? "Tema escuro" : "Tema claro";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", next === "escuro" ? "#14110f" : "#f3ebe3");
}

function openDialog(dialog) {
  if (typeof dialog.showModal === "function") dialog.showModal();
}

function closeDialog(dialog, form, errorNode) {
  form.reset();
  showError(errorNode, "");
  dialog.close();
}

ui.formBusca.addEventListener("submit", (event) => {
  event.preventDefault();
  const termo = ui.busca.value.trim();
  window.location.hash = termo ? `#/busca?q=${encodeURIComponent(termo)}` : "#/busca";
  state.view = "busca";
  state.busca.termo = termo;
  void refresh();
});

document.querySelector("#abrir-tarefa").addEventListener("click", () => openDialog(ui.dialogoTarefa));
document.querySelector("#abrir-nota").addEventListener("click", () => openDialog(ui.dialogoNota));
document.querySelector("#cancelar-tarefa").addEventListener("click", () => {
  closeDialog(ui.dialogoTarefa, ui.formTarefa, ui.erroTarefa);
});
document.querySelector("#cancelar-nota").addEventListener("click", () => {
  closeDialog(ui.dialogoNota, ui.formNota, ui.erroNota);
});

ui.formTarefa.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = new FormData(ui.formTarefa);
  try {
    const payload = await api("/api/tarefas", {
      method: "POST",
      body: JSON.stringify({
        titulo: String(data.get("titulo") ?? ""),
        prioridade: String(data.get("prioridade") ?? "media"),
        detalhe: String(data.get("detalhe") ?? ""),
      }),
    });
    closeDialog(ui.dialogoTarefa, ui.formTarefa, ui.erroTarefa);
    announce(`Tarefa ${payload.tarefa.id} criada.`);
    await refresh();
  } catch (error) {
    showError(ui.erroTarefa, error.message);
  }
});

ui.formNota.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = new FormData(ui.formNota);
  try {
    const payload = await api("/api/notas", {
      method: "POST",
      body: JSON.stringify({
        titulo: String(data.get("titulo") ?? ""),
        corpo: String(data.get("corpo") ?? ""),
      }),
    });
    closeDialog(ui.dialogoNota, ui.formNota, ui.erroNota);
    announce(`Nota ${payload.nota.id} gravada.`);
    await refresh();
  } catch (error) {
    showError(ui.erroNota, error.message);
  }
});

ui.conteudo.addEventListener("click", async (event) => {
  const writeAction = event.target.closest(
    "[data-office-complete],[data-office-delegar],[data-complete]",
  );
  if (state.modo === "preview" && writeAction) {
    announce(PREVIEW_WRITE_MSG);
    return;
  }
  const verNoEscritorio = event.target.closest("[data-goto-escritorio-agent]");
  if (verNoEscritorio) {
    state.agenteFoco = verNoEscritorio.dataset.gotoEscritorioAgent;
    focarAgente = true;
    const nome = verNoEscritorio.querySelector("h3")?.textContent ?? "Colaborador";
    announce(`${nome} no escritório.`);
    window.location.hash = "#/escritorio";
    return;
  }
  const officeComplete = event.target.closest("[data-office-complete]");
  if (officeComplete) {
    const id = officeComplete.dataset.officeComplete;
    const prioridade = officeComplete.dataset.priority || "media";
    const agentId = officeComplete.dataset.agentTarget;
    const world = getOfficeWorld();
    try {
      if (world) await world.sequenceEntregar(agentId);
      const payload = await api(`/api/tarefas/${encodeURIComponent(id)}/concluir`, { method: "POST" });
      if (world) world.celebrate(agentId);
      else celebrateAgent(agentId);
      const ganho = addXp(prioridade);
      if (ganho.subiu) nivelPendente = ganho.nivel;
      const pts = prioridade === "alta" ? 24 : prioridade === "baixa" ? 10 : 16;
      announce(`${colaboradorParaTarefa(id).nome} entregou ${payload.tarefa.id}. +${pts} XP`);
      await refresh();
    } catch (error) {
      announce(error.message);
    }
    return;
  }

  const officeDelegar = event.target.closest("[data-office-delegar]");
  if (officeDelegar) {
    const tarefaId = officeDelegar.dataset.officeDelegar;
    const agentId = officeDelegar.dataset.agentTarget;
    const openclaw = officeDelegar.dataset.openclaw === "1";
    const world = getOfficeWorld();
    try {
      const payload = await api("/api/mundo/delegar", {
        method: "POST",
        body: JSON.stringify({ colaboradorId: agentId, tarefaId }),
      });
      if (world) {
        await world.sequenceDelegar(agentId, tarefaId, {
          usarGateway: openclaw && payload.viaOpenClaw,
          titulo: officeDelegar.dataset.taskTitle || "",
        });
      } else {
        pulseAgent(agentId);
      }
      announce(payload.mensagem ?? `${payload.colaborador.nome} recebeu ${tarefaId}.`);
      if (payload.execucaoIniciada) {
        void pollExecucaoGateway(tarefaId, agentId);
      }
      await refresh();
    } catch (error) {
      announce(error.message);
    }
    return;
  }

  const fecharMenu = event.target.closest("[data-ff-fechar]");
  if (fecharMenu) {
    menuAgente = "";
    fecharFichas();
    state.agenteFoco = "";
    aplicarFocoAgente();
    fecharMenuComando();
    return;
  }

  const focarMenu = event.target.closest("[data-ff-focus]");
  if (focarMenu) {
    getOfficeWorld()?.focus(focarMenu.dataset.ffFocus);
    return;
  }

  const overview = event.target.closest("[data-office-overview]");
  if (overview && state.view === "escritorio") {
    fecharFichas();
    menuAgente = "";
    state.agenteFoco = "";
    fecharMenuComando();
    aplicarFocoAgente();
    getOfficeWorld()?.overview();
    return;
  }

  const liveFocus = event.target.closest("[data-live-focus]");
  if (liveFocus && state.view === "escritorio") {
    const id = liveFocus.dataset.liveFocus;
    abrirFicha(id);
    const nome =
      liveFocus.querySelector("strong")?.textContent ??
      liveFocus.getAttribute("title") ??
      "Colaborador";
    announce(`${nome} no mapa.`);
    return;
  }

  const agentBtn = event.target.closest("[data-agent]");
  if (agentBtn && state.view === "escritorio") {
    const id = agentBtn.dataset.agent;
    abrirFicha(id);
    const nome = agentBtn.querySelector(".office-agent-nome")?.textContent ?? "Colaborador";
    announce(`${nome} no mapa.`);
    return;
  }

  const complete = event.target.closest("[data-complete]");
  if (complete) {
    try {
      const payload = await api(`/api/tarefas/${encodeURIComponent(complete.dataset.complete)}/concluir`, {
        method: "POST",
      });
      announce(`Tarefa ${payload.tarefa.id} concluída.`);
      await refresh();
    } catch (error) {
      announce(error.message);
    }
    return;
  }
  const open = event.target.closest("[data-open]");
  if (open?.dataset.open === "tarefa") openDialog(ui.dialogoTarefa);
  if (open?.dataset.open === "nota") openDialog(ui.dialogoNota);
  const filtro = event.target.closest("[data-filtro]");
  if (filtro) {
    state.filtro = filtro.dataset.filtro;
    void refresh();
  }
});

ui.conteudo.addEventListener("submit", (event) => {
  const form = event.target.closest?.("[data-ff-fala-form]");
  if (!form) return;
  event.preventDefault();
  const id = form.dataset.ffFalaForm;
  const texto = String(new FormData(form).get("fala") ?? "").slice(0, 72);
  getOfficeWorld()?.setFala(id, texto);
  const nome =
    document.querySelector(`#conteudo [data-agent="${CSS.escape(id)}"] .office-agent-nome`)?.textContent ?? id;
  announce(texto ? `${nome}: ${texto}` : `${nome} recolheu a fala.`);
});

ui.tema.addEventListener("click", () => {
  applyTheme(document.documentElement.dataset.tema === "escuro" ? "claro" : "escuro");
});

window.addEventListener("hashchange", routeFromHash);

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && state.view === "escritorio" && !document.querySelector("dialog[open]")) {
    const menu = document.querySelector("[data-ff-menu]");
    if (menu && !menu.hidden) {
      event.preventDefault();
      menuAgente = "";
      fecharFichas();
      state.agenteFoco = "";
      aplicarFocoAgente();
      fecharMenuComando();
      return;
    }
  }
  const typing = event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement;
  if (event.key === "/" && !typing) {
    event.preventDefault();
    ui.busca.focus();
  }
  if (
    event.key.toLowerCase() === "n" &&
    !typing &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.altKey &&
    !event.shiftKey
  ) {
    event.preventDefault();
    openDialog(ui.dialogoTarefa);
  }
});

const savedTheme = localStorage.getItem("garra-tema");
applyTheme(savedTheme || (window.matchMedia("(prefers-color-scheme: light)").matches ? "claro" : "escuro"));
routeFromHash();

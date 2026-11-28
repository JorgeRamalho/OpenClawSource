const views = new Set(["mesa", "tarefas", "notas", "busca"]);
const DEFAULT_API_ORIGIN = "http://127.0.0.1:18790";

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
  view: "mesa",
  filtro: "aberta",
  resumo: { abertas: 0, concluidas: 0, notas: 0, destaques: [] },
  tarefas: [],
  notas: [],
  busca: { termo: "", tarefas: [], notas: [] },
  erro: "",
};

let toastTimer = 0;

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
  const view = views.has(path) ? path : "mesa";
  return { view, q: params.get("q") ?? "" };
}

async function probeApiOrigin(origin) {
  try {
    const response = await fetch(`${origin}/api/saude`, { headers: { accept: "application/json" } });
    const type = response.headers.get("content-type") ?? "";
    if (!type.includes("application/json")) return false;
    const payload = await response.json();
    return payload?.ok === true;
  } catch {
    return false;
  }
}

async function resolveApiOrigin() {
  if (apiOrigin) return apiOrigin;
  const candidates = [window.location.origin];
  if (!candidates.includes(DEFAULT_API_ORIGIN)) candidates.push(DEFAULT_API_ORIGIN);
  for (const origin of candidates) {
    if (await probeApiOrigin(origin)) {
      apiOrigin = origin;
      return apiOrigin;
    }
  }
  throw new Error(
    "O servidor da mesa não está no ar. No terminal do projeto, rode: npm run mesa. Depois abra http://127.0.0.1:18790 (ou atualize esta página com F5).",
  );
}

async function api(pathname, options = {}) {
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
          <p class="lede">A Garra mostra o quadro da base local. Nada aqui substitui a CLI; as duas escrevem o mesmo arquivo.</p>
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

function render() {
  renderNav();
  renderChips();
  if (state.erro) {
    ui.conteudo.innerHTML = `<section class="page"><p class="banner" role="alert">${escapeHtml(state.erro)}</p></section>`;
    return;
  }
  const pages = { mesa: renderMesa, tarefas: renderTarefas, notas: renderNotas, busca: renderBusca };
  ui.conteudo.innerHTML = pages[state.view]();
}

async function refresh() {
  try {
    state.resumo = await api("/api/resumo");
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
      state.erro = "Abra a mesa com npm run mesa. O arquivo sozinho não grava a base.";
    } else {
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

ui.tema.addEventListener("click", () => {
  applyTheme(document.documentElement.dataset.tema === "escuro" ? "claro" : "escuro");
});

window.addEventListener("hashchange", routeFromHash);

document.addEventListener("keydown", (event) => {
  const typing = event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement;
  if (event.key === "/" && !typing) {
    event.preventDefault();
    ui.busca.focus();
  }
  if (event.key === "n" && !typing && !event.metaKey && !event.ctrlKey) {
    event.preventDefault();
    openDialog(ui.dialogoTarefa);
  }
});

const savedTheme = localStorage.getItem("garra-tema");
applyTheme(savedTheme || (window.matchMedia("(prefers-color-scheme: light)").matches ? "claro" : "escuro"));
routeFromHash();

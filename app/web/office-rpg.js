const LOG_MAX = 8;
const lines = [];

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function pushBattleLog(text) {
  const line = String(text ?? "").trim();
  if (!line) return;
  lines.push(line);
  while (lines.length > LOG_MAX) lines.shift();
  paintBattleLog();
}

export function paintBattleLog(root = document) {
  const list = root.querySelector?.("[data-ff-log]");
  if (!list) return;
  if (!lines.length) {
    list.innerHTML = `<li class="ff-log-empty">A party espera um comando.</li>`;
    return;
  }
  list.innerHTML = lines.map((line) => `<li>${escapeHtml(line)}</li>`).join("");
}

export function flashLevelUp(nivel) {
  const box = document.querySelector(".office-xp");
  if (!box) return;
  box.classList.add("is-level-up");
  box.dataset.levelUp = `Nível ${nivel}`;
  window.setTimeout(() => {
    box.classList.remove("is-level-up");
    delete box.dataset.levelUp;
  }, 1200);
}

export function fecharMenuComando() {
  const menu = document.querySelector("[data-ff-menu]");
  if (!menu) return;
  menu.hidden = true;
  menu.innerHTML = "";
}

export function abrirMenuComando(agentId) {
  const menu = document.querySelector("[data-ff-menu]");
  const agent = document.querySelector(`#conteudo [data-agent="${CSS.escape(agentId)}"]`);
  if (!menu || !agent) return;
  const nome = agent.querySelector(".office-agent-nome")?.textContent ?? "Colaborador";
  const cargo = agent.querySelector(".office-agent-cargo")?.textContent ?? "";
  const row = document.querySelector(`[data-live-agent="${CSS.escape(agentId)}"]`);
  const delegar = [...(row?.querySelectorAll("[data-office-delegar]") ?? [])];
  const quests = delegar
    .map((btn) => {
      const id = btn.dataset.officeDelegar ?? "";
      const entregar = row.querySelector(`[data-office-complete="${CSS.escape(id)}"]`);
      const prioridade = entregar?.dataset.priority || "media";
      return `
        <button type="button" class="ff-item" data-office-delegar="${escapeHtml(id)}" data-agent-target="${escapeHtml(btn.dataset.agentTarget)}" data-openclaw="${escapeHtml(btn.dataset.openclaw)}" data-task-title="${escapeHtml(btn.dataset.taskTitle)}">Delegar ${escapeHtml(id)}</button>
        <button type="button" class="ff-item" data-office-complete="${escapeHtml(id)}" data-priority="${escapeHtml(prioridade)}" data-agent-target="${escapeHtml(btn.dataset.agentTarget)}">Entregar ${escapeHtml(id)}</button>
      `;
    })
    .join("");
  const vazio = quests ? "" : `<p class="ff-empty">Nenhuma quest aberta com este membro.</p>`;
  const falaAtual = agent.querySelector(".office-bubble")?.textContent ?? "";
  menu.hidden = false;
  menu.innerHTML = `
    <div class="ff-card" role="dialog" aria-label="Comando de ${escapeHtml(nome)}">
      <header class="ff-card-head">
        <strong>${escapeHtml(nome)}</strong>
        <span>${escapeHtml(cargo)}</span>
      </header>
      <div class="ff-list">
        ${vazio}
        ${quests}
        <button type="button" class="ff-item" data-ff-focus="${escapeHtml(agentId)}">Focar no mapa</button>
        <form class="ff-fala" data-ff-fala-form="${escapeHtml(agentId)}">
          <label>Fala
            <input name="fala" maxlength="72" value="${escapeHtml(falaAtual)}" />
          </label>
          <button type="submit" class="ff-item">Soltar fala</button>
        </form>
        <button type="button" class="ff-item" data-ff-fechar>Cancelar</button>
      </div>
    </div>
  `;
}

const POS_KEY = "garra-office-positions-v2";
const LAYOUT_REV = 4;

function easeInOut(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

function readPositions() {
  try {
    const raw = localStorage.getItem(POS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    /* usa padrão */
  }
  return {};
}

function writePositions(positions) {
  localStorage.setItem(POS_KEY, JSON.stringify(positions));
}

function agentEl(root, id) {
  return root.querySelector(`[data-agent="${id}"]`);
}

export class OfficeWorld {
  constructor(root, { roster, salas }) {
    this.root = root;
    this.roster = roster;
    this.salas = salas;
    this.positions = readPositions();
    this.moving = new Set();
    this.syncAll();
  }

  coordsForSala(salaId) {
    const sala = this.salas[salaId];
    if (!sala) return { x: 50, y: 50 };
    return { x: sala.x, y: sala.y };
  }

  slotForSala(salaId, agentId) {
    const agente = this.roster.find((item) => item.id === agentId);
    if (agente?.sala === salaId) return this.homeFor(agentId);
    const base = this.coordsForSala(salaId);
    const ox = (agente?.offsetX ?? 0) * 0.45;
    const oy = (agente?.offsetY ?? 0) * 0.45;
    return { x: base.x + ox, y: base.y + oy };
  }

  homeFor(agentId) {
    const agente = this.roster.find((item) => item.id === agentId);
    if (!agente) return { x: 50, y: 50 };
    const base = this.coordsForSala(agente.sala);
    return {
      x: base.x + (agente.offsetX ?? 0),
      y: base.y + (agente.offsetY ?? 0),
    };
  }

  setAgentVisual(agentId, patch) {
    const el = agentEl(this.root, agentId);
    if (!el) return;
    if (patch.estado) el.dataset.estado = patch.estado;
    if (patch.estado === "caminhando") el.classList.add("is-walking");
    else el.classList.remove("is-walking");
    if (patch.estado === "executando") el.classList.add("is-working");
    else if (patch.estado !== "executando") el.classList.remove("is-working");
  }

  applyPosition(agentId) {
    const el = agentEl(this.root, agentId);
    const pos = this.positions[agentId];
    if (!el || !pos) return;
    el.style.setProperty("--agent-x", `${pos.x}%`);
    el.style.setProperty("--agent-y", `${pos.y}%`);
  }

  syncAll() {
    const layoutStale = this.positions._layoutRev !== LAYOUT_REV;
    for (const agente of this.roster) {
      const home = this.homeFor(agente.id);
      const atual = this.positions[agente.id];
      if (!atual || layoutStale) {
        this.positions[agente.id] = { ...home, estado: atual?.estado ?? "livre" };
      }
      this.applyPosition(agente.id);
      this.setAgentVisual(agente.id, { estado: this.positions[agente.id].estado ?? "livre" });
    }
    this.positions._layoutRev = LAYOUT_REV;
    writePositions(this.positions);
  }

  targetForWalk(agentId, salaId, options = {}) {
    const agente = this.roster.find((item) => item.id === agentId);
    if (options.destinoHome || (agente?.sala === salaId && options.estadoFinal === "livre")) {
      return this.homeFor(agentId);
    }
    return this.slotForSala(salaId, agentId);
  }

  walk(agentId, salaId, options = {}) {
    const target = this.targetForWalk(agentId, salaId, options);
    const duration = options.duration ?? 920;
    if (this.moving.has(agentId)) return Promise.resolve();

    const el = agentEl(this.root, agentId);
    if (!el) return Promise.resolve();

    const start = {
      x: this.positions[agentId]?.x ?? target.x,
      y: this.positions[agentId]?.y ?? target.y,
    };

    this.moving.add(agentId);
    this.positions[agentId] = { ...start, estado: "caminhando", sala: salaId, tarefaId: options.tarefaId ?? null };
    this.setAgentVisual(agentId, { estado: "caminhando" });
    el.classList.add("is-trail");

    return new Promise((resolve) => {
      const t0 = performance.now();
      const frame = (now) => {
        const t = Math.min(1, (now - t0) / duration);
        const e = easeInOut(t);
        const x = start.x + (target.x - start.x) * e;
        const y = start.y + (target.y - start.y) * e;
        this.positions[agentId] = { x, y, estado: t < 1 ? "caminhando" : (options.estadoFinal ?? "livre"), sala: salaId, tarefaId: options.tarefaId ?? null };
        this.applyPosition(agentId);
        if (t < 1) {
          requestAnimationFrame(frame);
        } else {
          this.moving.delete(agentId);
          el.classList.remove("is-trail");
          this.setAgentVisual(agentId, { estado: this.positions[agentId].estado });
          writePositions(this.positions);
          resolve();
        }
      };
      requestAnimationFrame(frame);
    });
  }

  async sequenceDelegar(agentId, tarefaId, { usarGateway = false } = {}) {
    await this.walk(agentId, "fila", { tarefaId });
    await this.walk(agentId, "bancada", { tarefaId, duration: 700, estadoFinal: "executando" });
    if (usarGateway) {
      await this.walk(agentId, "gateway", { tarefaId, duration: 800, estadoFinal: "executando" });
    }
    this.setAgentVisual(agentId, { estado: "executando" });
  }

  async sequenceEntregar(agentId) {
    await this.walk(agentId, "fila", { duration: 600, estadoFinal: "caminhando" });
    const home = this.roster.find((a) => a.id === agentId)?.sala ?? "mesa";
    await this.walk(agentId, home, { duration: 900, estadoFinal: "livre", destinoHome: true });
    this.positions[agentId].tarefaId = null;
    writePositions(this.positions);
  }

  celebrate(agentId) {
    const el = agentEl(this.root, agentId);
    if (!el) return;
    el.classList.add("is-celebrate");
    window.setTimeout(() => el.classList.remove("is-celebrate"), 1600);
  }
}

let activeWorld = null;

export function mountOfficeWorld(root, mundo) {
  if (!root?.querySelector?.(".office-floor")) return null;
  activeWorld = new OfficeWorld(root, {
    roster: mundo.colaboradores,
    salas: mundo.salas,
  });
  return activeWorld;
}

export function getOfficeWorld() {
  return activeWorld;
}
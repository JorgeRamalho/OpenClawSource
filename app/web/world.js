const POS_KEY = "garra-office-positions-v2";
const LAYOUT_REV = 5;
const CAM_WALK = 1.72;
const CAM_WORK = 1.62;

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
    this.followWalk = false;
    this.cameraLock = null;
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
    if (el) {
      if (patch.estado) el.dataset.estado = patch.estado;
      if (patch.estado === "caminhando") el.classList.add("is-walking");
      else el.classList.remove("is-walking");
      if (patch.estado === "executando") el.classList.add("is-working");
      else if (patch.estado !== "executando") el.classList.remove("is-working");
    }
    this.paintPresenca(agentId, patch.estado);
  }

  paintPresenca(agentId, estado) {
    const row = this.root.querySelector(`[data-live-agent="${agentId}"]`);
    if (!row || !estado) return;
    row.dataset.estado = estado;
    const dot = row.querySelector(".live-dot");
    const status = row.querySelector(".live-status");
    const presenca = row.dataset.presenca;
    if (dot) {
      const busy = estado === "caminhando" || estado === "executando" || (estado === "livre" && presenca === "busy");
      const off = estado === "livre" && presenca === "off";
      dot.classList.toggle("is-busy", busy);
      dot.classList.toggle("is-off", off);
      dot.classList.toggle("is-on", !busy && !off);
    }
    if (!status) return;
    if (estado === "caminhando") status.textContent = "A caminho";
    else if (estado === "executando") status.textContent = "Em execução";
    else status.textContent = row.dataset.rotulo || "Disponível";
  }

  paintFala(agentId) {
    const bubble = agentEl(this.root, agentId)?.querySelector("[data-bubble]");
    if (!bubble) return;
    const text = this.positions[agentId]?.fala || "";
    bubble.hidden = !text;
    bubble.textContent = text;
  }

  setFala(agentId, text) {
    if (!this.positions[agentId]) return;
    const limpo = String(text ?? "").replace(/\s+/g, " ").trim();
    this.positions[agentId].fala = limpo.length > 72 ? `${limpo.slice(0, 69)}…` : limpo;
    this.paintFala(agentId);
    writePositions(this.positions);
  }

  applyCamera(pos, scale) {
    const cam = this.root.querySelector("[data-office-camera]");
    if (!cam || !pos) return;
    cam.style.setProperty("--cam-x", String(Math.round(pos.x * 10) / 10));
    cam.style.setProperty("--cam-y", String(Math.round(pos.y * 10) / 10));
    cam.style.setProperty("--cam-scale", String(scale));
  }

  markRoom(salaId) {
    for (const room of this.root.querySelectorAll(".office-room")) {
      room.classList.toggle("is-live-room", Boolean(salaId) && room.dataset.room === salaId);
    }
    this.root.querySelector(".office-floor")?.classList.toggle("is-routing", this.moving.size > 0);
  }

  focus(agentId, scale = CAM_WORK) {
    const pos = this.positions[agentId];
    if (!pos) return;
    this.followWalk = true;
    this.cameraLock = agentId;
    this.applyCamera(pos, scale);
    const sala = pos.sala || this.roster.find((item) => item.id === agentId)?.sala;
    this.markRoom(sala);
  }

  overview() {
    this.followWalk = false;
    this.cameraLock = null;
    this.applyCamera({ x: 50, y: 50 }, 1);
    this.markRoom(null);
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
        this.positions[agente.id] = {
          ...home,
          estado: atual?.estado ?? "livre",
          fala: layoutStale ? "" : (atual?.fala ?? ""),
          sala: agente.sala,
        };
      }
      this.applyPosition(agente.id);
      this.setAgentVisual(agente.id, { estado: this.positions[agente.id].estado ?? "livre" });
      this.paintFala(agente.id);
    }
    this.positions._layoutRev = LAYOUT_REV;
    writePositions(this.positions);
    const ativo = this.roster.find((agente) => {
      const estado = this.positions[agente.id]?.estado;
      return estado === "executando" || estado === "caminhando";
    });
    if (ativo) this.focus(ativo.id, CAM_WORK);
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

    const falaInicial = options.fala ?? this.salas[salaId]?.rotulo ?? "";
    this.falaToken = (this.falaToken ?? 0) + 1;
    this.followWalk = options.camera !== false;
    this.cameraLock = agentId;
    this.moving.add(agentId);
    this.positions[agentId] = {
      ...start,
      estado: "caminhando",
      sala: salaId,
      tarefaId: options.tarefaId ?? null,
      fala: falaInicial,
    };
    this.setAgentVisual(agentId, { estado: "caminhando" });
    this.paintFala(agentId);
    this.markRoom(salaId);
    this.applyCamera(start, CAM_WALK);
    el.classList.add("is-trail");

    return new Promise((resolve) => {
      const t0 = performance.now();
      const frame = (now) => {
        const t = Math.min(1, (now - t0) / duration);
        const e = easeInOut(t);
        const x = start.x + (target.x - start.x) * e;
        const y = start.y + (target.y - start.y) * e;
        const estado = t < 1 ? "caminhando" : (options.estadoFinal ?? "livre");
        this.positions[agentId] = {
          x,
          y,
          estado,
          sala: salaId,
          tarefaId: options.tarefaId ?? this.positions[agentId]?.tarefaId ?? null,
          fala: falaInicial,
        };
        this.applyPosition(agentId);
        if (this.followWalk && this.cameraLock === agentId) this.applyCamera({ x, y }, CAM_WALK);
        if (t < 1) {
          requestAnimationFrame(frame);
        } else {
          this.moving.delete(agentId);
          el.classList.remove("is-trail");
          this.setAgentVisual(agentId, { estado: this.positions[agentId].estado });
          this.paintFala(agentId);
          this.markRoom(estado === "livre" ? null : salaId);
          if (estado === "livre" && !options.manterFala) {
            const token = this.falaToken;
            window.setTimeout(() => {
              if (this.falaToken !== token) return;
              if (this.positions[agentId]?.estado !== "livre") return;
              if (this.positions[agentId]?.fala !== falaInicial) return;
              this.positions[agentId].fala = "";
              this.paintFala(agentId);
              writePositions(this.positions);
            }, 1400);
          }
          if (this.cameraLock === agentId && estado !== "livre") this.applyCamera({ x, y }, CAM_WORK);
          writePositions(this.positions);
          resolve();
        }
      };
      requestAnimationFrame(frame);
    });
  }

  async sequenceDelegar(agentId, tarefaId, { usarGateway = false, titulo = "" } = {}) {
    await this.walk(agentId, "fila", { tarefaId, fala: "A caminho da fila." });
    await this.walk(agentId, "bancada", {
      tarefaId,
      duration: 700,
      fala: "Na bancada.",
      estadoFinal: usarGateway ? "caminhando" : "executando",
    });
    if (usarGateway) {
      await this.walk(agentId, "gateway", {
        tarefaId,
        duration: 800,
        fala: "Sincronizando no nó OpenClaw.",
        estadoFinal: "executando",
      });
    }
    this.setFala(agentId, titulo || "Em execução.");
    this.setAgentVisual(agentId, { estado: "executando" });
    this.focus(agentId, CAM_WORK);
  }

  async sequenceEntregar(agentId) {
    await this.walk(agentId, "fila", { duration: 600, fala: "Levando a entrega.", estadoFinal: "caminhando" });
    const home = this.roster.find((a) => a.id === agentId)?.sala ?? "mesa";
    await this.walk(agentId, home, {
      duration: 900,
      fala: "De volta ao posto.",
      estadoFinal: "livre",
      destinoHome: true,
    });
    this.positions[agentId].tarefaId = null;
    this.positions[agentId].fala = "";
    this.paintFala(agentId);
    writePositions(this.positions);
    this.overview();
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
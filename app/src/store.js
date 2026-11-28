import fs from "node:fs";
import path from "node:path";

export class GarraError extends Error {
  constructor(message, code = "erro") {
    super(message);
    this.name = "GarraError";
    this.code = code;
  }
}

export function emptyState() {
  return { versao: 1, tarefas: [], notas: [] };
}

export function loadState(file) {
  if (!fs.existsSync(file)) return emptyState();
  let raw;
  try {
    raw = fs.readFileSync(file, "utf8");
  } catch (error) {
    throw new GarraError(`Não foi possível ler a base: ${error.message}`, "leitura");
  }
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.versao !== 1 || !Array.isArray(parsed.tarefas) || !Array.isArray(parsed.notas)) {
      throw new Error("formato inválido");
    }
    return parsed;
  } catch {
    throw new GarraError("A base Garra está corrompida ou em formato desconhecido.", "formato");
  }
}

export function saveState(file, state) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temporary = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, `${JSON.stringify(state, null, 2)}\n`, "utf8");
  fs.renameSync(temporary, file);
}

function nextId(items, prefix) {
  const highest = items.reduce((max, item) => {
    const value = Number(String(item.id).slice(prefix.length));
    return Number.isInteger(value) ? Math.max(max, value) : max;
  }, 0);
  return `${prefix}${highest + 1}`;
}

function requiredText(value, label) {
  const text = String(value ?? "").trim();
  if (!text) throw new GarraError(`${label} é obrigatório.`, "validacao");
  return text;
}

const PRIORITIES = ["alta", "media", "baixa"];

export function addTask(state, input) {
  const titulo = requiredText(input.titulo, "Título");
  const prioridade = input.prioridade ? String(input.prioridade).trim().toLowerCase() : "media";
  if (!PRIORITIES.includes(prioridade)) {
    throw new GarraError("Prioridade deve ser alta, media ou baixa.", "validacao");
  }
  const tarefa = {
    id: nextId(state.tarefas, "t"),
    titulo,
    prioridade,
    status: "aberta",
    detalhe: String(input.detalhe ?? "").trim(),
    criadaEm: new Date().toISOString(),
    concluidaEm: null,
  };
  return { state: { ...state, tarefas: [...state.tarefas, tarefa] }, tarefa };
}

export function listTasks(state, status = "aberta") {
  const filtro = status || "aberta";
  if (!["aberta", "concluida", "todas"].includes(filtro)) {
    throw new GarraError("Status deve ser aberta, concluida ou todas.", "validacao");
  }
  const tarefas = state.tarefas.filter((tarefa) => filtro === "todas" || tarefa.status === filtro);
  return { filtro, tarefas };
}

export function completeTask(state, id) {
  const alvo = requiredText(id, "Id");
  const atual = state.tarefas.find((tarefa) => tarefa.id === alvo);
  if (!atual) throw new GarraError(`Tarefa ${alvo} não existe.`, "nao_encontrada");
  if (atual.status === "concluida") return { state, tarefa: atual };
  const tarefa = { ...atual, status: "concluida", concluidaEm: new Date().toISOString() };
  return {
    state: {
      ...state,
      tarefas: state.tarefas.map((item) => (item.id === alvo ? tarefa : item)),
    },
    tarefa,
  };
}

export function addNote(state, input) {
  const nota = {
    id: nextId(state.notas, "n"),
    titulo: requiredText(input.titulo, "Título"),
    corpo: requiredText(input.corpo, "Corpo"),
    criadaEm: new Date().toISOString(),
  };
  return { state: { ...state, notas: [...state.notas, nota] }, nota };
}

export function listNotes(state) {
  return state.notas;
}

function fold(value) {
  return String(value).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

export function search(state, query) {
  const termo = fold(requiredText(query, "Consulta"));
  const tarefas = state.tarefas.filter((tarefa) =>
    fold(`${tarefa.titulo} ${tarefa.detalhe} ${tarefa.id}`).includes(termo),
  );
  const notas = state.notas.filter((nota) => fold(`${nota.titulo} ${nota.corpo} ${nota.id}`).includes(termo));
  return { termo: String(query).trim(), tarefas, notas };
}

const PRIORITY_ORDER = { alta: 0, media: 1, baixa: 2 };

export function summarize(state) {
  const abertas = state.tarefas.filter((tarefa) => tarefa.status === "aberta");
  const concluidas = state.tarefas.filter((tarefa) => tarefa.status === "concluida");
  const destaques = [...abertas].sort(
    (a, b) => PRIORITY_ORDER[a.prioridade] - PRIORITY_ORDER[b.prioridade] || a.criadaEm.localeCompare(b.criadaEm),
  );
  return {
    abertas: abertas.length,
    concluidas: concluidas.length,
    notas: state.notas.length,
    destaques,
  };
}

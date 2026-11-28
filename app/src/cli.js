import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  GarraError,
  addNote,
  addTask,
  completeTask,
  emptyState,
  listNotes,
  listTasks,
  loadState,
  saveState,
  search,
  summarize,
} from "./store.js";

const sourceDir = path.dirname(fileURLToPath(import.meta.url));
export const defaultDataFile = path.resolve(sourceDir, "../data/garra.json");

function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (!token.startsWith("--")) {
      positional.push(token);
      continue;
    }
    const key = token.slice(2);
    const next = argv[index + 1];
    if (next === undefined || next.startsWith("--")) flags[key] = true;
    else {
      flags[key] = next;
      index += 1;
    }
  }
  return { positional, flags };
}

function fail(erro, codigo = "erro") {
  return { code: 1, payload: { ok: false, erro, codigo } };
}

function ok(comando, extra) {
  return { code: 0, payload: { ok: true, comando, ...extra } };
}

export function formatText(payload) {
  if (!payload.ok) return `Erro (${payload.codigo}): ${payload.erro}`;
  if (payload.comando === "init") return `Base pronta em ${payload.arquivo}`;
  if (payload.comando === "tarefa.add") {
    return `Tarefa ${payload.tarefa.id} criada [${payload.tarefa.prioridade}] ${payload.tarefa.titulo}`;
  }
  if (payload.comando === "tarefa.list") {
    if (payload.tarefas.length === 0) return `Nenhuma tarefa com status ${payload.filtro}.`;
    return payload.tarefas
      .map((tarefa) => `${tarefa.id}  [${tarefa.prioridade}]  ${tarefa.status}  ${tarefa.titulo}`)
      .join("\n");
  }
  if (payload.comando === "tarefa.concluir") {
    return `Tarefa ${payload.tarefa.id} concluída: ${payload.tarefa.titulo}`;
  }
  if (payload.comando === "nota.add") return `Nota ${payload.nota.id} gravada: ${payload.nota.titulo}`;
  if (payload.comando === "nota.list") {
    if (payload.notas.length === 0) return "Nenhuma nota gravada.";
    return payload.notas.map((nota) => `${nota.id}  ${nota.titulo}`).join("\n");
  }
  if (payload.comando === "buscar") {
    const linhas = [
      `Consulta: ${payload.termo}`,
      `Tarefas: ${payload.tarefas.length}`,
      ...payload.tarefas.map((tarefa) => `  ${tarefa.id}  ${tarefa.titulo}`),
      `Notas: ${payload.notas.length}`,
      ...payload.notas.map((nota) => `  ${nota.id}  ${nota.titulo}`),
    ];
    return linhas.join("\n");
  }
  if (payload.comando === "resumo") {
    const linhas = [
      `Abertas: ${payload.abertas}`,
      `Concluídas: ${payload.concluidas}`,
      `Notas: ${payload.notas}`,
    ];
    for (const tarefa of payload.destaques) {
      linhas.push(`- [${tarefa.prioridade}] ${tarefa.id} ${tarefa.titulo}`);
    }
    return linhas.join("\n");
  }
  return JSON.stringify(payload, null, 2);
}

function mutate(file, change) {
  const current = loadState(file);
  const result = change(current);
  saveState(file, result.state);
  return result;
}

export function run(argv, options = {}) {
  const dataFile = options.dataFile ?? process.env.GARRA_DATA ?? defaultDataFile;
  const { positional, flags } = parseArgs(argv);
  const [group, action] = positional;

  try {
    if (group === "init") {
      if (fs.existsSync(dataFile) && flags.force !== true) {
        return fail("A base já existe. Use init --force apenas para apagar e recomeçar.", "conflito");
      }
      saveState(dataFile, emptyState());
      return ok("init", { arquivo: dataFile });
    }

    if (group === "tarefa" && action === "add") {
      const { tarefa } = mutate(dataFile, (state) => addTask(state, flags));
      return ok("tarefa.add", { tarefa });
    }
    if (group === "tarefa" && action === "list") {
      const { filtro, tarefas } = listTasks(loadState(dataFile), flags.status || "aberta");
      return ok("tarefa.list", { filtro, tarefas });
    }
    if (group === "tarefa" && action === "concluir") {
      const { tarefa } = mutate(dataFile, (state) => completeTask(state, flags.id));
      return ok("tarefa.concluir", { tarefa });
    }
    if (group === "nota" && action === "add") {
      const { nota } = mutate(dataFile, (state) => addNote(state, flags));
      return ok("nota.add", { nota });
    }
    if (group === "nota" && action === "list") {
      return ok("nota.list", { notas: listNotes(loadState(dataFile)) });
    }
    if (group === "buscar") {
      return ok("buscar", search(loadState(dataFile), flags.q));
    }
    if (group === "resumo") {
      return ok("resumo", summarize(loadState(dataFile)));
    }

    return fail(
      "Comando desconhecido. Use init, tarefa add|list|concluir, nota add|list, buscar ou resumo.",
      "comando",
    );
  } catch (error) {
    if (error instanceof GarraError) return fail(error.message, error.code);
    return fail(error instanceof Error ? error.message : String(error), "interno");
  }
}

function isDirectRun() {
  const entry = process.argv[1];
  if (!entry) return false;
  return path.resolve(entry) === fileURLToPath(import.meta.url);
}

if (isDirectRun()) {
  const json = process.argv.slice(2).includes("--json");
  const result = run(process.argv.slice(2).filter((token) => token !== "--json"));
  const text = json ? JSON.stringify(result.payload, null, 2) : formatText(result.payload);
  if (result.code === 0) process.stdout.write(`${text}\n`);
  else process.stderr.write(`${text}\n`);
  process.exit(result.code);
}

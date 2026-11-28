import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GarraError, loadState } from "./store.js";
import { colaboradorPorId } from "./roster.js";

const sourceDir = path.dirname(fileURLToPath(import.meta.url));
export const defaultOfficeFile = path.resolve(sourceDir, "../data/office.json");

export function emptyOfficeState() {
  return { versao: 1, delegacoes: {} };
}

export function loadOfficeState(file = defaultOfficeFile) {
  if (!fs.existsSync(file)) return emptyOfficeState();
  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
    if (!parsed || parsed.versao !== 1 || typeof parsed.delegacoes !== "object") {
      throw new Error("formato");
    }
    return parsed;
  } catch {
    throw new GarraError("Estado do escritório corrompido.", "formato");
  }
}

export function saveOfficeState(file, state) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temporary = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, `${JSON.stringify(state, null, 2)}\n`, "utf8");
  fs.renameSync(temporary, file);
}

export function delegarTarefa(officeState, garraFile, { colaboradorId, tarefaId }) {
  const colaborador = colaboradorPorId(colaboradorId);

  const garra = loadState(garraFile);
  const tarefa = garra.tarefas.find((item) => item.id === tarefaId);
  if (!tarefa) throw new GarraError(`Tarefa ${tarefaId} não existe.`, "nao_encontrada");
  if (tarefa.status !== "aberta") throw new GarraError("Só dá para delegar tarefa aberta.", "validacao");

  const delegacoes = {
    ...officeState.delegacoes,
    [tarefaId]: {
      colaboradorId: colaborador.id,
      desde: new Date().toISOString(),
      estado: "delegada",
    },
  };
  return {
    office: { ...officeState, delegacoes },
    colaborador,
    tarefa,
  };
}

export function listarDelegacoes(officeState) {
  return officeState.delegacoes;
}

export function marcarExecutandoGateway(officeState, tarefaId) {
  const atual = officeState.delegacoes[tarefaId];
  if (!atual) {
    throw new GarraError("Delegue a tarefa antes de executar no gateway.", "validacao");
  }
  const delegacoes = {
    ...officeState.delegacoes,
    [tarefaId]: {
      ...atual,
      estado: "executando",
      execucao: {
        ...(atual.execucao ?? {}),
        iniciadaEm: new Date().toISOString(),
        terminadaEm: null,
        ok: null,
        resumo: null,
      },
    },
  };
  return { ...officeState, delegacoes };
}

export function finalizarExecucaoGateway(officeState, tarefaId, result) {
  const atual = officeState.delegacoes[tarefaId];
  if (!atual) return officeState;
  const delegacoes = {
    ...officeState.delegacoes,
    [tarefaId]: {
      ...atual,
      estado: result.ok ? "entregue_gateway" : "erro_gateway",
      execucao: {
        ...(atual.execucao ?? {}),
        terminadaEm: new Date().toISOString(),
        ok: result.ok,
        codigo: result.codigo,
        sessao: result.sessao,
        resumo: result.resumo,
        stderr: result.stderr,
        autoConcluida: Boolean(result.conclusaoAutomatica?.aplicada),
        conclusaoMotivo: result.conclusaoAutomatica?.motivo ?? null,
        tarefaConcluidaId: result.conclusaoAutomatica?.tarefa?.id ?? null,
      },
    },
  };
  return { ...officeState, delegacoes };
}

export function consultarExecucao(officeState, tarefaId) {
  return officeState.delegacoes[tarefaId] ?? null;
}
import { buildDelegationMessage, sessionKeyFor } from "./gateway-exec.js";
import { runLlmAgent, resolveLlmBackend } from "./llm-runner.js";
import { aplicarConclusaoAutomatica } from "./gateway-sync.js";
import {
  finalizarExecucaoGateway,
  loadOfficeState,
  marcarExecutandoGateway,
  saveOfficeState,
} from "./office-store.js";
import { GarraError, loadState } from "./store.js";
import { colaboradorPorId } from "./roster.js";

const inflight = new Set();

export function isExecutando(tarefaId) {
  return inflight.has(tarefaId);
}

export function iniciarExecucaoGateway(ctx) {
  const { officeFile, dataFile, repoRoot, tarefaId, colaboradorId, runner } = ctx;
  if (inflight.has(tarefaId)) return false;

  const colaborador = colaboradorPorId(colaboradorId);
  if (!colaborador.openclaw) {
    throw new GarraError("Este colaborador não usa o gateway OpenClaw.", "validacao");
  }

  const garra = loadState(dataFile);
  const tarefa = garra.tarefas.find((item) => item.id === tarefaId);
  if (!tarefa) throw new GarraError(`Tarefa ${tarefaId} não existe.`, "nao_encontrada");
  if (tarefa.status !== "aberta") throw new GarraError("A tarefa já não está aberta.", "validacao");

  let office = loadOfficeState(officeFile);
  office = marcarExecutandoGateway(office, tarefaId);
  saveOfficeState(officeFile, office);

  inflight.add(tarefaId);
  const message = buildDelegationMessage(tarefa, colaborador);
  const sessionKey = sessionKeyFor(colaborador, tarefaId);

  const backend = resolveLlmBackend();

  void runLlmAgent({
    backend,
    repoRoot,
    openclawAgent: colaborador.openclawAgent ?? "garra",
    sessionKey,
    message,
    timeoutSec: Number(process.env.GARRA_AGENT_TIMEOUT ?? 180),
    runner,
  })
    .then((result) => {
      const conclusaoAutomatica = aplicarConclusaoAutomatica(dataFile, tarefaId, result);
      let resumo = result.resumo ?? result.erro ?? "Execução terminou.";
      if (conclusaoAutomatica.aplicada) {
        resumo = `Tarefa ${tarefaId} concluída no Guru (${conclusaoAutomatica.motivo}). ${resumo}`.trim();
      } else if (conclusaoAutomatica.motivo === "falha_cli") {
        resumo = `JSON confirmou conclusão, mas a CLI falhou: ${conclusaoAutomatica.erro}`;
      }

      let current = loadOfficeState(officeFile);
      current = finalizarExecucaoGateway(current, tarefaId, {
        ok: result.ok,
        codigo: result.codigo,
        sessao: sessionKey,
        resumo,
        stderr: result.stderr,
        conclusaoAutomatica,
      });
      saveOfficeState(officeFile, current);
    })
    .catch((error) => {
      let current = loadOfficeState(officeFile);
      current = finalizarExecucaoGateway(current, tarefaId, {
        ok: false,
        codigo: "interno",
        sessao: sessionKey,
        resumo: error instanceof Error ? error.message : String(error),
        stderr: "",
      });
      saveOfficeState(officeFile, current);
    })
    .finally(() => {
      inflight.delete(tarefaId);
    });

  return true;
}
import { run } from "./cli.js";
import { conclusaoConfirmadaParaTarefa } from "./gateway-exec.js";
import { loadState } from "./store.js";

/** Confirma conclusão quando o turno trouxe JSON tarefa.concluir com ok true para o id esperado. */
export function aplicarConclusaoAutomatica(dataFile, tarefaId, agentResult) {
  const confirmacao = conclusaoConfirmadaParaTarefa(agentResult, tarefaId);
  if (!confirmacao) {
    return { aplicada: false, motivo: "sem_confirmacao" };
  }

  const antes = loadState(dataFile).tarefas.find((item) => item.id === tarefaId);
  if (!antes) return { aplicada: false, motivo: "tarefa_ausente" };
  if (antes.status === "concluida") {
    return { aplicada: true, motivo: "ja_concluida", tarefa: antes, confirmacao };
  }

  const resultado = run(["tarefa", "concluir", "--id", tarefaId], { dataFile });
  if (resultado.payload?.ok === true && resultado.payload.tarefa?.status === "concluida") {
    return {
      aplicada: true,
      motivo: "sincronizada",
      tarefa: resultado.payload.tarefa,
      confirmacao,
    };
  }

  return {
    aplicada: false,
    motivo: "falha_cli",
    erro: resultado.payload?.erro ?? "Não foi possível concluir na base.",
    confirmacao,
  };
}
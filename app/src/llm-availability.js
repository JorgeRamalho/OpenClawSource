import { probeBdk } from "./cursor-agent-client.js";
import { probeGateway } from "./gateway-probe.js";
import { pickLlmBackend, resolveLlmBackend } from "./llm-runner.js";

/**
 * Indica se a mesa pode enfileirar execução LLM para um colaborador.
 * @param {import("./roster.js").Colaborador} colaborador
 */
export async function llmExecucaoDisponivel(colaborador) {
  if (!colaborador?.openclaw) {
    return { disponivel: false, backend: resolveLlmBackend(), motivo: "colaborador" };
  }
  const backend = await pickLlmBackend();
  if (backend === "cursor") {
    const bdk = await probeBdk();
    return { disponivel: bdk.online, backend, bdk, gateway: null };
  }
  const gateway = await probeGateway();
  return { disponivel: gateway.online, backend, gateway, bdk: null };
}
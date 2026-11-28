import { probeBdk, runCursorAgentTurn } from "./cursor-agent-client.js";
import { runOpenClawAgent } from "./gateway-exec.js";
import { probeGateway } from "./gateway-probe.js";

/**
 * Resolve qual backend LLM usar: openclaw, cursor ou auto.
 */
export function resolveLlmBackend(preferred) {
  const raw = String(preferred ?? process.env.GARRA_LLM_BACKEND ?? "openclaw").toLowerCase();
  if (raw === "cursor" || raw === "openclaw") return raw;
  if (raw === "auto") return "auto";
  return "openclaw";
}

/**
 * Em modo auto, prefere BDK se online; senão OpenClaw se gateway online; senão cursor (erro explícito).
 */
export async function pickLlmBackend(preferred) {
  const mode = resolveLlmBackend(preferred);
  if (mode !== "auto") return mode;

  const [bdk, gateway] = await Promise.all([
    probeBdk(),
    probeGateway(),
  ]);
  if (bdk.online) return "cursor";
  if (gateway.online) return "openclaw";
  return "cursor";
}

/**
 * Executa delegação no backend configurado, com a mesma forma de retorno que gateway-exec.
 * @param {object} options - Parâmetros de runOpenClawAgent + backend opcional.
 */
export async function runLlmAgent(options = {}) {
  const backend = await pickLlmBackend(options.backend);

  if (backend === "cursor") {
    return runCursorAgentTurn({
      message: options.message,
      sessionKey: options.sessionKey,
      timeoutSec: options.timeoutSec,
    });
  }

  return runOpenClawAgent(options);
}
import { defineTool } from "@grok/agent-sdk/tools";
import { z } from "zod/v4";
import { formatGarraToolResult, runGarraCli } from "../lib/garra-cli.js";

/** Lê o panorama operacional atual (tarefas abertas, prioridades). */
export default defineTool({
  description:
    "Resumo operacional da mesa Garra: contagem e lista de tarefas abertas, ordenadas por prioridade. Use antes de responder o que está em aberto.",
  effect: "read",
  inputSchema: z.object({}),
  async execute() {
    return formatGarraToolResult(await runGarraCli(["resumo"]));
  },
});
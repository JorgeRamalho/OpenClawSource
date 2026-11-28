import { defineTool } from "@grok/agent-sdk/tools";
import { z } from "zod/v4";
import { formatGarraToolResult, runGarraCli } from "../lib/garra-cli.js";

/** Lista tarefas da mesa com filtro de status. */
export default defineTool({
  description: "Lista tarefas da mesa. Padrão: só abertas. Use status 'todas' ou 'concluida' quando precisar.",
  effect: "read",
  inputSchema: z.object({
    status: z.enum(["aberta", "concluida", "todas"]).optional(),
  }),
  async execute({ status }) {
    const argv = ["tarefa", "list"];
    if (status && status !== "aberta") {
      argv.push("--status", status);
    }
    return formatGarraToolResult(await runGarraCli(argv));
  },
});
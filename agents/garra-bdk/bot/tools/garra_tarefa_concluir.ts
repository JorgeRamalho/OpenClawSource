import { defineTool } from "@grok/agent-sdk/tools";
import { z } from "zod/v4";
import { formatGarraToolResult, runGarraCli } from "../lib/garra-cli.js";

/** Marca tarefa como concluída pelo id (ex. t1). */
export default defineTool({
  description: "Conclui tarefa pelo id retornado pela mesa (ex. t1). Só use após o trabalho estar feito.",
  effect: "idempotent",
  inputSchema: z.object({
    id: z.string().min(1).describe("Id da tarefa, ex. t1"),
  }),
  async execute({ id }) {
    return formatGarraToolResult(await runGarraCli(["tarefa", "concluir", "--id", id]));
  },
});
import { defineTool } from "@grok/agent-sdk/tools";
import { z } from "zod/v4";
import { formatGarraToolResult, runGarraCli } from "../lib/garra-cli.js";

/** Busca texto na base de tarefas e notas. */
export default defineTool({
  description: "Busca na base Garra por tarefas e notas. Consulte antes de afirmar que um item existe.",
  effect: "read",
  inputSchema: z.object({
    q: z.string().min(1).describe("Termo de busca"),
  }),
  async execute({ q }) {
    return formatGarraToolResult(await runGarraCli(["buscar", "--q", q]));
  },
});
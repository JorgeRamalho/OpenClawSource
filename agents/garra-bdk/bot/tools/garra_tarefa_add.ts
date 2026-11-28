import { defineTool } from "@grok/agent-sdk/tools";
import { z } from "zod/v4";
import { formatGarraToolResult, runGarraCli } from "../lib/garra-cli.js";

/** Grava uma nova tarefa na mesa. */
export default defineTool({
  description: "Cria tarefa na mesa. Título obrigatório; prioridade alta, media ou baixa (padrão media).",
  effect: "write",
  inputSchema: z.object({
    titulo: z.string().min(1),
    prioridade: z.enum(["alta", "media", "baixa"]).optional(),
    detalhe: z.string().optional(),
  }),
  async execute({ titulo, prioridade, detalhe }) {
    const argv = ["tarefa", "add", "--titulo", titulo];
    if (prioridade) argv.push("--prioridade", prioridade);
    if (detalhe) argv.push("--detalhe", detalhe);
    return formatGarraToolResult(await runGarraCli(argv));
  },
});
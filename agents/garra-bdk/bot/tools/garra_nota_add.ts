import { defineTool } from "@grok/agent-sdk/tools";
import { z } from "zod/v4";
import { formatGarraToolResult, runGarraCli } from "../lib/garra-cli.js";

/** Grava nota na mesa. */
export default defineTool({
  description: "Adiciona nota na base com título e corpo.",
  effect: "write",
  inputSchema: z.object({
    titulo: z.string().min(1),
    corpo: z.string().min(1),
  }),
  async execute({ titulo, corpo }) {
    return formatGarraToolResult(await runGarraCli(["nota", "add", "--titulo", titulo, "--corpo", corpo]));
  },
});
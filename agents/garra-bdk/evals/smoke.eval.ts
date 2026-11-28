import { defineEval } from "@grok/agent-sdk/evals";

export default defineEval({
  tags: ["smoke"],
  description: "O agente chama garra_resumo e responde com base no JSON.",
  async test(t) {
    await t.send("Chame a tool garra_resumo e diga quantas tarefas abertas existem, só se o JSON confirmar.");
    t.succeeded();
    t.calledTool("garra_resumo");
  },
});
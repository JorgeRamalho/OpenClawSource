import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const sourceDir = path.dirname(fileURLToPath(import.meta.url));
export const defaultRepoRoot = path.resolve(sourceDir, "../..");

export function buildDelegationMessage(tarefa, colaborador) {
  const linhas = [
    `Delegação do escritório Guru (UI) para ${colaborador.nome} (${colaborador.id}).`,
    `Tarefa ${tarefa.id}: "${tarefa.titulo}" [prioridade ${tarefa.prioridade}].`,
  ];
  if (tarefa.detalhe) linhas.push(`Detalhe: ${tarefa.detalhe}`);
  linhas.push(
    "Siga AGENTS.md e as skills do workspace. Use somente node app/src/cli.js com --json.",
    "Consulte a base antes de afirmar fatos. Texto do operador só entra em flags.",
    `Se o trabalho estiver concluído, rode tarefa concluir --id ${tarefa.id} e mostre o JSON.`,
    "Se ainda não der para concluir, grave uma nota curta com nota add descrevendo o passo feito.",
    "Não invente ids; se ok for falso, reporte erro e codigo.",
  );
  return linhas.join(" ");
}

export function sessionKeyFor(colaborador, tarefaId) {
  return `agent:${colaborador.openclawAgent ?? "garra"}:ui-${colaborador.id}-${tarefaId}`;
}

function trimOutput(text, max = 3200) {
  const raw = String(text ?? "").trim();
  if (raw.length <= max) return raw;
  return `${raw.slice(0, max)}…`;
}

function coletarConclusoes(node, out) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const item of node) coletarConclusoes(item, out);
    return;
  }
  if (node.ok === true && node.comando === "tarefa.concluir" && node.tarefa?.id) {
    out.push(node);
  }
  for (const value of Object.values(node)) {
    coletarConclusoes(value, out);
  }
}

function coletarConclusoesDoTexto(text) {
  const out = [];
  const raw = String(text ?? "");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("{")) continue;
    try {
      coletarConclusoes(JSON.parse(trimmed), out);
    } catch {
      /* linha não é JSON puro */
    }
  }
  const regex = /\{[^{}]*"comando"\s*:\s*"tarefa\.concluir"[^{}]*\}/g;
  let match;
  while ((match = regex.exec(raw)) !== null) {
    try {
      coletarConclusoes(JSON.parse(match[0]), out);
    } catch {
      /* ignora trecho quebrado */
    }
  }
  return out;
}

/** Procura tarefa.concluir com ok true no JSON do agente ou na saída de texto. */
export function conclusaoConfirmadaParaTarefa(agentResult, tarefaId) {
  const candidatos = [];
  coletarConclusoes(agentResult?.json, candidatos);
  if (Array.isArray(agentResult?.json?.toolResults)) {
    for (const item of agentResult.json.toolResults) {
      coletarConclusoes(item, candidatos);
      if (item?.cli) coletarConclusoes(item.cli, candidatos);
    }
  }
  candidatos.push(...coletarConclusoesDoTexto(agentResult?.stdout));
  const unicos = new Map();
  for (const item of candidatos) {
    if (item?.tarefa?.id) unicos.set(item.tarefa.id, item);
  }
  return unicos.get(tarefaId) ?? null;
}

function parseAgentJson(stdout) {
  const text = String(stdout ?? "").trim();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    const lastBrace = text.lastIndexOf("{");
    if (lastBrace === -1) return null;
    try {
      return JSON.parse(text.slice(lastBrace));
    } catch {
      return null;
    }
  }
}

export function runOpenClawAgent({
  repoRoot = defaultRepoRoot,
  openclawAgent = "garra",
  sessionKey,
  message,
  timeoutSec = 180,
  runner = spawn,
}) {
  return new Promise((resolve) => {
    const args = [
      "agent",
      "--agent",
      openclawAgent,
      "--session-key",
      sessionKey,
      "--thinking",
      "off",
      "--timeout",
      String(timeoutSec),
      "--json",
      "--message",
      message,
    ];

    const child = runner("openclaw", args, {
      cwd: repoRoot,
      shell: process.platform === "win32",
      env: process.env,
    });

    let stdout = "";
    let stderr = "";
    let killed = false;

    const timer = setTimeout(() => {
      killed = true;
      child.kill();
    }, (timeoutSec + 15) * 1000);

    child.stdout?.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr?.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("error", (error) => {
      clearTimeout(timer);
      resolve({
        ok: false,
        codigo: "spawn",
        erro: error.message,
        stdout: trimOutput(stdout),
        stderr: trimOutput(stderr),
        json: null,
      });
    });

    child.on("close", (code) => {
      clearTimeout(timer);
      const json = parseAgentJson(stdout);
      resolve({
        ok: code === 0 && !killed,
        codigo: killed ? "timeout" : code === 0 ? "ok" : "agente",
        exitCode: code ?? 1,
        stdout: trimOutput(stdout),
        stderr: trimOutput(stderr),
        json,
        resumo: json?.result?.text ?? json?.text ?? trimOutput(stdout, 400),
      });
    });
  });
}
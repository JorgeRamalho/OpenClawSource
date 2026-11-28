import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const libDir = path.dirname(fileURLToPath(import.meta.url));

/** Caminho da raiz do repositório Garra (workspace OpenClaw). */
export function garraRepoRoot(): string {
  return path.resolve(libDir, "../../../..");
}

export type GarraRunResult = {
  exitCode: number;
  stdout: string;
  stderr: string;
  payload: unknown;
};

type JsonLeaf = string | number | boolean | null;
type JsonValue = JsonLeaf | JsonValue[] | { [key: string]: JsonValue };

/**
 * Normaliza a saída da CLI para o formato aceito pelas server tools do BDK.
 */
export function formatGarraToolResult(result: GarraRunResult): {
  ok: boolean;
  cli: JsonValue;
  stderr?: string;
} {
  let cli: JsonValue;
  if (result.payload !== null && typeof result.payload === "object") {
    cli = JSON.parse(JSON.stringify(result.payload)) as JsonValue;
  } else if (result.stdout) {
    cli = { raw: result.stdout.slice(0, 4000) };
  } else {
    cli = { vazio: true };
  }
  const payloadOk =
    typeof cli === "object" && cli !== null && !Array.isArray(cli) && "ok" in cli
      ? cli.ok !== false
      : result.exitCode === 0;
  return {
    ok: result.exitCode === 0 && payloadOk,
    cli,
    stderr: result.stderr || undefined,
  };
}

/**
 * Executa um subcomando da CLI da mesa e devolve stdout parseado como JSON quando possível.
 * @param argv - Tokens após `node app/src/cli.js` (ex.: `["resumo", "--json"]`).
 */
export function runGarraCli(argv: string[]): Promise<GarraRunResult> {
  const repoRoot = garraRepoRoot();
  const cliPath = path.join(repoRoot, "app/src/cli.js");
  const fullArgv = [...argv];
  if (!fullArgv.includes("--json")) {
    fullArgv.push("--json");
  }

  return new Promise((resolve) => {
    const child = spawn(process.execPath, [cliPath, ...fullArgv], {
      cwd: repoRoot,
      env: {
        ...process.env,
        GARRA_DATA: process.env.GARRA_DATA ?? path.join(repoRoot, "app/data/garra.json"),
      },
    });

    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    child.on("error", (error) => {
      resolve({
        exitCode: 1,
        stdout,
        stderr: error.message,
        payload: { ok: false, erro: error.message, codigo: "spawn" },
      });
    });
    child.on("close", (code) => {
      const exitCode = code ?? 1;
      let payload: unknown = null;
      const trimmed = stdout.trim();
      if (trimmed) {
        try {
          payload = JSON.parse(trimmed) as unknown;
        } catch {
          payload = { ok: false, erro: "Saída não é JSON.", codigo: "formato", texto: trimmed.slice(0, 2000) };
        }
      }
      resolve({ exitCode, stdout: trimmed, stderr: stderr.trim(), payload });
    });
  });
}
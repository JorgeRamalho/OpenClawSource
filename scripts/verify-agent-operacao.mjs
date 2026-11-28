import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dataFile = path.join(repoRoot, "app/data/garra.json");
const marker = `validacao-${Date.now()}`;

if (fs.existsSync(dataFile)) {
  fs.unlinkSync(dataFile);
}

const message =
  "Use exec para rodar node app/src/cli.js init e depois tarefa add --json " +
  `--titulo "${marker}" --prioridade alta. Depois tarefa list --json --status todas. ` +
  "So confirme sucesso se o JSON tiver ok true e um id tN.";

const messageFile = path.join(os.tmpdir(), `garra-verify-${process.pid}.txt`);
fs.writeFileSync(messageFile, message, "utf8");

const run = spawnSync(
  "openclaw",
  ["agent", "--agent", "garra", "--thinking", "off", "--timeout", "300", "--message-file", messageFile],
  {
    cwd: repoRoot,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    shell: process.platform === "win32",
  },
);

try {
  fs.unlinkSync(messageFile);
} catch {
  /* arquivo temporario ja removido */
}

if (run.status !== 0) {
  const err = (run.stderr || run.stdout || "").trim();
  console.error(err || `openclaw agent saiu com codigo ${run.status}`);
  process.exit(run.status ?? 1);
}

if (!fs.existsSync(dataFile)) {
  console.error("Falha: app/data/garra.json nao foi criado. O modelo provavelmente nao executou a CLI.");
  process.exit(1);
}

let state;
try {
  state = JSON.parse(fs.readFileSync(dataFile, "utf8"));
} catch {
  console.error("Falha: garra.json ilegivel.");
  process.exit(1);
}

const task = state.tarefas?.find((item) => item.titulo === marker);
if (!task) {
  console.error(`Falha: nenhuma tarefa com titulo ${marker}.`);
  process.exit(1);
}

console.log(`OK: ${task.id} gravado na mesa (${task.prioridade}).`);
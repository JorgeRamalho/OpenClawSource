import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];

const syncPreview = spawnSync(process.execPath, ["scripts/sync-preview.mjs"], { cwd: root, encoding: "utf8" });
if (syncPreview.status !== 0) {
  failures.push("scripts/sync-preview.mjs falhou.");
  process.stderr.write(syncPreview.stderr ?? "");
} else {
  process.stdout.write(syncPreview.stdout ?? "");
}

function need(relativePath) {
  const absolute = path.join(root, relativePath);
  if (!fs.existsSync(absolute) || fs.statSync(absolute).size === 0) {
    failures.push(`Arquivo ausente ou vazio: ${relativePath}`);
  }
}

function frontmatter(relativePath) {
  const text = fs.readFileSync(path.join(root, relativePath), "utf8");
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) {
    failures.push(`Frontmatter ausente: ${relativePath}`);
    return {};
  }
  const data = {};
  for (const line of match[1].split(/\r?\n/)) {
    const separator = line.indexOf(":");
    if (separator === -1) continue;
    data[line.slice(0, separator).trim()] = line.slice(separator + 1).trim();
  }
  return data;
}

for (const file of [
  "docs/README.md",
  "docs/09-interface-web.md",
  "AGENTS.md",
  "SOUL.md",
  "IDENTITY.md",
  "USER.md",
  "MEMORY.md",
  "app/src/cli.js",
  "app/src/store.js",
  "app/src/server.js",
  "app/src/roster.js",
  "app/src/office-store.js",
  "app/src/gateway-exec.js",
  "app/src/gateway-queue.js",
  "app/src/gateway-sync.js",
  "index.html",
  "app/web/styles.css",
  "app/web/app.js",
  "app/web/office.js",
  "app/web/world.js",
  "app/web/preview.js",
  "app/web/preview-snapshot.json",
  "vercel.json",
]) {
  need(file);
}

const identity = fs.readFileSync(path.join(root, "IDENTITY.md"), "utf8");
for (const label of ["Name", "Creature", "Vibe", "Emoji"]) {
  const match = identity.match(new RegExp(`-\\s\\*\\*${label}:\\*\\*\\s+(\\S.*)$`, "m"));
  if (!match) failures.push(`IDENTITY.md sem ${label} preenchido`);
}

const skillsRoot = path.join(root, "skills");
const skills = fs.readdirSync(skillsRoot, { withFileTypes: true }).filter((entry) => entry.isDirectory());
if (skills.length < 3) failures.push("São necessárias pelo menos três skills de workspace.");

for (const skill of skills) {
  const relative = path.join("skills", skill.name, "SKILL.md");
  need(relative);
  if (!fs.existsSync(path.join(root, relative))) continue;
  const data = frontmatter(relative);
  if (data.name !== skill.name) failures.push(`${relative} usa name "${data.name ?? ""}" e a pasta é "${skill.name}"`);
  const description = data.description ?? "";
  if (!description) failures.push(`${relative} sem description`);
  if (description.length > 160) failures.push(`${relative} tem description acima de 160 caracteres`);
}

const example = fs.readFileSync(path.join(root, "config", "openclaw.example.json5"), "utf8");
if (!example.includes("skipBootstrap: true") || !example.includes("WORKSPACE")) {
  failures.push("config/openclaw.example.json5 não marca o workspace pré-configurado.");
}

const tests = spawnSync(process.execPath, ["--test"], { cwd: root, encoding: "utf8" });
if (tests.status !== 0) {
  failures.push("A suíte node --test falhou.");
  process.stdout.write(tests.stdout ?? "");
  process.stderr.write(tests.stderr ?? "");
} else {
  process.stdout.write(tests.stdout ?? "");
}

if (failures.length > 0) {
  console.error("\nValidação do workspace:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log("Workspace válido: arquivos do agente, skills e mesa Garra passaram.");

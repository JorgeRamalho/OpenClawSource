import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const strict = process.argv.includes("--strict");

function parseVersion(text) {
  const match = String(text).trim().match(/v?(\d+)\.(\d+)\.(\d+)/);
  if (!match) return null;
  return match.slice(1, 4).map(Number);
}

function supportsOpenClaw(version) {
  if (!version) return false;
  const [major, minor, patch] = version;
  if (major === 24) return minor > 16 || (minor === 16 && patch >= 0);
  if (major === 26) return minor > 1 || (minor === 1 && patch >= 0);
  return major > 26;
}

function securityLag(version) {
  if (!version) return false;
  const [major, minor, patch] = version;
  if (major === 24) return minor < 22 || (minor === 22 && patch < 1);
  if (major === 26) return minor < 12 || (minor === 12 && patch < 1);
  return false;
}

function commandVersion(command) {
  if (!/^[a-z0-9.-]+$/i.test(command)) return null;
  try {
    const stdout =
      process.platform === "win32"
        ? execFileSync(process.env.ComSpec ?? "cmd.exe", ["/d", "/s", "/c", `${command} --version`], {
            encoding: "utf8",
            windowsHide: true,
            stdio: ["ignore", "pipe", "pipe"],
          })
        : execFileSync(command, ["--version"], {
            encoding: "utf8",
            stdio: ["ignore", "pipe", "pipe"],
          });
    const match = stdout.match(/v?\d+\.\d+\.\d+/);
    return match ? match[0].replace(/^v/, "") : stdout.trim();
  } catch {
    return null;
  }
}

const nodeText = process.version;
const nodeVersion = parseVersion(nodeText);
const nodeOk = supportsOpenClaw(nodeVersion);
const npmText = commandVersion("npm");
const openclawText = commandVersion("openclaw");

const lines = [
  `Node: ${nodeText} ${nodeOk ? "compativel" : "incompativel"}`,
  `npm: ${npmText ?? "ausente"}`,
  `OpenClaw: ${openclawText ?? "ausente"}`,
  `Workspace: ${root.replaceAll("\\", "/")}`,
];

if (nodeOk && securityLag(nodeVersion)) {
  lines.push("Aviso: a documentação recomenda Node 24.22.1+ ou 26.12.1+ por correções de segurança.");
}

for (const line of lines) console.log(line);

if (!nodeOk) process.exit(1);
if (strict && !openclawText) process.exit(1);

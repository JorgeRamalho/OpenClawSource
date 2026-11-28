import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineAgent } from "@grok/agent-sdk";

const botDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(botDir, "../../..");

export default defineAgent({
  name: "Garra BDK",
  description: "Agente Cursor SDK que opera a mesa Garra via CLI com JSON verificável.",
  model: "composer-2.5",
  local: {
    workspaceDir: repoRoot,
  },
});
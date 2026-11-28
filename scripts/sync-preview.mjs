import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { COLABORADORES, SALAS } from "../app/src/roster.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "app/web/preview-snapshot.json");

const stamp = "2026-11-28T22:00:00.000Z";

const demoTarefas = [
  {
    id: "t-demo-1",
    titulo: "Rodar npm run mesa no projeto",
    prioridade: "alta",
    status: "aberta",
    detalhe: "API local na porta 18790 — gravação real da base Garra.",
    criadaEm: stamp,
  },
  {
    id: "t-demo-2",
    titulo: "Explorar o mapa do escritório",
    prioridade: "media",
    status: "aberta",
    criadaEm: "2026-11-28T21:30:00.000Z",
  },
];

const snapshot = {
  geradoEm: new Date().toISOString(),
  resumo: {
    abertas: demoTarefas.length,
    concluidas: 1,
    notas: 1,
    destaques: demoTarefas,
  },
  mundo: {
    colaboradores: COLABORADORES,
    salas: SALAS,
    delegacoes: {},
    gateway: { online: false },
  },
  tarefas: [
    ...demoTarefas,
    {
      id: "t-demo-0",
      titulo: "Layout Guru Office",
      prioridade: "baixa",
      status: "concluida",
      criadaEm: "2026-11-28T18:00:00.000Z",
      concluidaEm: "2026-11-28T19:11:00.000Z",
    },
  ],
  notas: [
    {
      id: "n-demo-1",
      titulo: "Preview na Vercel",
      corpo: "Esta instância é só demonstração. Tarefas e notas aqui não gravam garra.json. No PC, use npm run mesa e http://127.0.0.1:18790.",
      criadaEm: "2026-11-28T20:00:00.000Z",
    },
  ],
};

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, `${JSON.stringify(snapshot, null, 2)}\n`, "utf8");
console.log(`Preview sincronizado: ${path.relative(root, out)} (${COLABORADORES.length} colaboradores).`);
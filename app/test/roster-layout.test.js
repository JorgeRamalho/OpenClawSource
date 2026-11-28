import assert from "node:assert/strict";
import test from "node:test";
import { COLABORADORES, SALAS } from "../src/roster.js";

const MIN_HYPOT = 18;
const MIN_DX = 16;
const MIN_DY = 20;

function home(agente) {
  const sala = SALAS[agente.sala];
  return {
    x: (sala?.x ?? 50) + (agente.offsetX ?? 0),
    y: (sala?.y ?? 50) + (agente.offsetY ?? 0),
  };
}

test("avatares em casa ficam afastados o bastante para não se cobrirem", () => {
  for (let i = 0; i < COLABORADORES.length; i += 1) {
    for (let j = i + 1; j < COLABORADORES.length; j += 1) {
      const a = home(COLABORADORES[i]);
      const b = home(COLABORADORES[j]);
      const dx = Math.abs(a.x - b.x);
      const dy = Math.abs(a.y - b.y);
      const dist = Math.hypot(dx, dy);
      const ok = dist >= MIN_HYPOT && (dx >= MIN_DX || dy >= MIN_DY);
      assert.ok(
        ok,
        `${COLABORADORES[i].nome} e ${COLABORADORES[j].nome} a dx=${dx.toFixed(1)} dy=${dy.toFixed(1)} hypot=${dist.toFixed(1)}`,
      );
    }
  }
});

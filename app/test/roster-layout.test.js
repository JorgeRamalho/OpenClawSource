import assert from "node:assert/strict";
import test from "node:test";
import { COLABORADORES, PLANTA, SALAS } from "../src/roster.js";

const MIN_HYPOT = 12;

function home(agente) {
  const sala = SALAS[agente.sala];
  return {
    x: (sala?.x ?? 50) + (agente.offsetX ?? 0),
    y: (sala?.y ?? 50) + (agente.offsetY ?? 0),
  };
}

test("placas da planta não se sobrepõem", () => {
  const ids = Object.keys(SALAS);
  for (let i = 0; i < ids.length; i += 1) {
    for (let j = i + 1; j < ids.length; j += 1) {
      const a = SALAS[ids[i]];
      const b = SALAS[ids[j]];
      const dx = Math.abs(a.x - b.x);
      const dy = Math.abs(a.y - b.y);
      assert.ok(
        dx + 0.01 >= PLANTA.largura || dy + 0.01 >= PLANTA.altura,
        `${ids[i]} e ${ids[j]} dx=${dx.toFixed(1)} dy=${dy.toFixed(1)}`,
      );
    }
  }
});

test("avatar fica dentro da placa da própria sala", () => {
  for (const agente of COLABORADORES) {
    const ox = Math.abs(agente.offsetX ?? 0);
    const oy = Math.abs(agente.offsetY ?? 0);
    assert.ok(ox + PLANTA.margemX <= PLANTA.largura / 2, `${agente.nome} offsetX ${ox}`);
    assert.ok(oy + PLANTA.margemY <= PLANTA.altura / 2, `${agente.nome} offsetY ${oy}`);
  }
});

test("avatares em casa não se empilham", () => {
  for (let i = 0; i < COLABORADORES.length; i += 1) {
    for (let j = i + 1; j < COLABORADORES.length; j += 1) {
      const a = home(COLABORADORES[i]);
      const b = home(COLABORADORES[j]);
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      assert.ok(
        dist >= MIN_HYPOT,
        `${COLABORADORES[i].nome} e ${COLABORADORES[j].nome} hypot=${dist.toFixed(1)}`,
      );
    }
  }
});

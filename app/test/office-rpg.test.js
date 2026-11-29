import assert from "node:assert/strict";
import test from "node:test";
import { cruzouNivel, nivelFromXp, xpPorPrioridade } from "../web/office.js";

test("nível sobe a cada 100 XP", () => {
  assert.equal(nivelFromXp(0), 1);
  assert.equal(nivelFromXp(99), 1);
  assert.equal(nivelFromXp(100), 2);
  assert.equal(cruzouNivel(90, 99), false);
  assert.equal(cruzouNivel(90, 100), true);
  assert.equal(cruzouNivel(100, 124), false);
});

test("XP de quest segue a prioridade", () => {
  assert.equal(xpPorPrioridade("alta"), 24);
  assert.equal(xpPorPrioridade("media"), 16);
  assert.equal(xpPorPrioridade("baixa"), 10);
});

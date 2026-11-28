import assert from "node:assert/strict";
import test from "node:test";
import { buildDelegationMessage, conclusaoConfirmadaParaTarefa, sessionKeyFor } from "../src/gateway-exec.js";
import { aplicarConclusaoAutomatica } from "../src/gateway-sync.js";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { run } from "../src/cli.js";
import { colaboradorPorId } from "../src/roster.js";

test("mensagem de delegação cita a tarefa e a CLI", () => {
  const colaborador = colaboradorPorId("garra");
  const message = buildDelegationMessage(
    { id: "t2", titulo: "Validar gateway", prioridade: "alta", detalhe: "porta 18789" },
    colaborador,
  );
  assert.match(message, /t2/);
  assert.match(message, /node app\/src\/cli\.js/);
  assert.match(message, /tarefa concluir --id t2/);
});

test("session key isola a sessão UI por colaborador e tarefa", () => {
  const key = sessionKeyFor(colaboradorPorId("ancla"), "t3");
  assert.equal(key, "agent:garra:ui-ancla-t3");
});

test("detecta tarefa.concluir ok true no stdout do agente", () => {
  const stdout = `tool\n{"ok":true,"comando":"tarefa.concluir","tarefa":{"id":"t4","status":"concluida","titulo":"Feito"}}`;
  const found = conclusaoConfirmadaParaTarefa({ stdout, json: null }, "t4");
  assert.equal(found.tarefa.id, "t4");
});

test("aplica conclusão automática quando o JSON confirma", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "garra-sync-"));
  const dataFile = path.join(dir, "garra.json");
  run(["init"], { dataFile });
  run(["tarefa", "add", "--titulo", "Auto"], { dataFile });

  const sync = aplicarConclusaoAutomatica(dataFile, "t1", {
    stdout: '{"ok":true,"comando":"tarefa.concluir","tarefa":{"id":"t1","status":"concluida","titulo":"Auto"}}',
    json: null,
  });
  assert.equal(sync.aplicada, true);
  assert.equal(run(["tarefa", "list"], { dataFile }).payload.tarefas.length, 0);
  assert.equal(run(["tarefa", "list", "--status", "concluida"], { dataFile }).payload.tarefas.length, 1);
});
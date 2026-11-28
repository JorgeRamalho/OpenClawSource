import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { run } from "../src/cli.js";
import {
  delegarTarefa,
  emptyOfficeState,
  finalizarExecucaoGateway,
  loadOfficeState,
  marcarExecutandoGateway,
  saveOfficeState,
} from "../src/office-store.js";
import { emptyState, saveState } from "../src/store.js";

function files() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "garra-office-"));
  return {
    garra: path.join(dir, "garra.json"),
    office: path.join(dir, "office.json"),
  };
}

test("delegação grava colaborador por tarefa na base do escritório", () => {
  const { garra, office } = files();
  saveState(garra, emptyState());
  saveOfficeState(office, emptyOfficeState());
  run(["init"], { dataFile: garra });
  run(["tarefa", "add", "--titulo", "Mapear gateway"], { dataFile: garra });

  const officeState = loadOfficeState(office);
  const { office: next, colaborador, tarefa } = delegarTarefa(officeState, garra, {
    colaboradorId: "garra",
    tarefaId: "t1",
  });
  saveOfficeState(office, next);

  assert.equal(colaborador.id, "garra");
  assert.equal(tarefa.id, "t1");
  assert.equal(loadOfficeState(office).delegacoes.t1.colaboradorId, "garra");
});

test("execução no gateway atualiza estado da delegação", () => {
  const { garra, office } = files();
  saveState(garra, emptyState());
  saveOfficeState(office, emptyOfficeState());
  run(["init"], { dataFile: garra });
  run(["tarefa", "add", "--titulo", "Ligar agente"], { dataFile: garra });

  let officeState = loadOfficeState(office);
  ({ office: officeState } = delegarTarefa(officeState, garra, { colaboradorId: "garra", tarefaId: "t1" }));
  officeState = marcarExecutandoGateway(officeState, "t1");
  officeState = finalizarExecucaoGateway(officeState, "t1", {
    ok: true,
    codigo: "ok",
    sessao: "agent:garra:ui-garra-t1",
    resumo: "Tarefa concluida na base.",
    stderr: "",
  });
  assert.equal(officeState.delegacoes.t1.estado, "entregue_gateway");
  assert.equal(officeState.delegacoes.t1.execucao.ok, true);
});
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { formatText, run } from "../src/cli.js";

function dataFile() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "garra-cli-"));
  return path.join(dir, "garra.json");
}

test("fluxo de mesa: criar, consultar, resumir e concluir", () => {
  const file = dataFile();
  const options = { dataFile: file };

  const created = run(["init"], options);
  assert.equal(created.code, 0);

  const task = run(
    ["tarefa", "add", "--titulo", "Ligar o gateway", "--prioridade", "alta", "--detalhe", "porta 18789"],
    options,
  );
  assert.equal(task.code, 0);
  assert.equal(task.payload.tarefa.id, "t1");

  run(["nota", "add", "--titulo", "Ambiente", "--corpo", "Node já atende a versão pedida."], options);

  const search = run(["buscar", "--q", "gateway"], options);
  assert.equal(search.payload.tarefas.length, 1);
  assert.equal(search.payload.notas.length, 0);

  const open = run(["tarefa", "list"], options);
  assert.equal(open.payload.filtro, "aberta");
  assert.equal(open.payload.tarefas.length, 1);

  const summary = run(["resumo"], options);
  assert.equal(summary.payload.abertas, 1);
  assert.equal(summary.payload.notas, 1);
  assert.match(formatText(summary.payload), /Ligar o gateway/);

  const done = run(["tarefa", "concluir", "--id", "t1"], options);
  assert.equal(done.payload.tarefa.status, "concluida");
  assert.equal(run(["tarefa", "list"], options).payload.tarefas.length, 0);
  assert.equal(run(["tarefa", "list", "--status", "todas"], options).payload.tarefas.length, 1);
});

test("init sem --force não apaga uma base existente", () => {
  const file = dataFile();
  const options = { dataFile: file };
  assert.equal(run(["init"], options).code, 0);
  run(["tarefa", "add", "--titulo", "Preservar"], options);
  const refused = run(["init"], options);
  assert.equal(refused.code, 1);
  assert.equal(refused.payload.codigo, "conflito");
  assert.equal(run(["tarefa", "list", "--status", "todas"], options).payload.tarefas.length, 1);
});

test("comando desconhecido e id inexistente falham sem escrever sucesso", () => {
  const file = dataFile();
  const options = { dataFile: file };
  run(["init"], options);
  assert.equal(run(["explodir"], options).payload.codigo, "comando");
  assert.equal(run(["tarefa", "concluir", "--id", "t9"], options).payload.codigo, "nao_encontrada");
  assert.match(formatText(run(["explodir"], options).payload), /^Erro/);
});

import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { addNote, addTask, completeTask, emptyState, listTasks, loadState, saveState, search, summarize } from "../src/store.js";

function withFile() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "garra-"));
  return path.join(dir, "garra.json");
}

test("grava e relê uma base vazia", () => {
  const file = withFile();
  saveState(file, emptyState());
  assert.deepEqual(loadState(file), emptyState());
});

test("cria tarefa aberta com prioridade padrão e id sequencial", () => {
  let state = emptyState();
  ({ state } = addTask(state, { titulo: "  Preparar ambiente  " }));
  ({ state } = addTask(state, { titulo: "Instalar o gateway", prioridade: "alta" }));
  assert.equal(state.tarefas[0].id, "t1");
  assert.equal(state.tarefas[0].titulo, "Preparar ambiente");
  assert.equal(state.tarefas[0].prioridade, "media");
  assert.equal(state.tarefas[0].status, "aberta");
  assert.equal(state.tarefas[1].id, "t2");
  assert.equal(listTasks(state, "aberta").tarefas.length, 2);
});

test("rejeita prioridade e título inválidos", () => {
  assert.throws(() => addTask(emptyState(), { titulo: "   " }), /Título/);
  assert.throws(() => addTask(emptyState(), { titulo: "Ok", prioridade: "urgente" }), /Prioridade/);
});

test("concluir é idempotente e some da lista de abertas", () => {
  let state = emptyState();
  let tarefa;
  ({ state, tarefa } = addTask(state, { titulo: "Validar a mesa" }));
  ({ state } = completeTask(state, tarefa.id));
  ({ state, tarefa } = completeTask(state, tarefa.id));
  assert.equal(tarefa.status, "concluida");
  assert.ok(tarefa.concluidaEm);
  assert.equal(listTasks(state, "aberta").tarefas.length, 0);
  assert.equal(listTasks(state, "concluida").tarefas.length, 1);
});

test("busca ignora acentos e encontra tarefa e nota", () => {
  let state = emptyState();
  ({ state } = addTask(state, { titulo: "Organização do laboratório", detalhe: "bancada" }));
  ({ state } = addNote(state, { titulo: "Decisão", corpo: "A mesa Garra é a fonte dos fatos." }));
  const found = search(state, "organizacao");
  assert.equal(found.tarefas.length, 1);
  const notes = search(state, "FONTE");
  assert.equal(notes.notas.length, 1);
});

test("resumo ordena destaques por prioridade", () => {
  let state = emptyState();
  ({ state } = addTask(state, { titulo: "Baixa", prioridade: "baixa" }));
  ({ state } = addTask(state, { titulo: "Alta", prioridade: "alta" }));
  ({ state } = addNote(state, { titulo: "Nota", corpo: "Registro" }));
  const summary = summarize(state);
  assert.equal(summary.abertas, 2);
  assert.equal(summary.notas, 1);
  assert.deepEqual(
    summary.destaques.map((tarefa) => tarefa.titulo),
    ["Alta", "Baixa"],
  );
});

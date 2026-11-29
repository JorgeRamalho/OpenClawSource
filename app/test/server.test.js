import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { startServer } from "../src/server.js";

async function withServer(run) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "garra-ui-"));
  const file = path.join(dir, "garra.json");
  const officeFile = path.join(dir, "office.json");
  const server = await startServer({ host: "127.0.0.1", port: 0, dataFile: file, officeFile });
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 0;
  const base = `http://127.0.0.1:${port}`;
  try {
    await run({ base, file });
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

async function json(base, pathname, options = {}) {
  const response = await fetch(`${base}${pathname}`, {
    headers: { accept: "application/json", ...(options.body ? { "content-type": "application/json" } : {}) },
    ...options,
  });
  return { status: response.status, payload: await response.json() };
}

test("serve a página da mesa e recusa travessia de caminho", async () => {
  await withServer(async ({ base }) => {
    const page = await fetch(`${base}/`);
    assert.equal(page.status, 200);
    assert.match(page.headers.get("content-type") ?? "", /text\/html/);
    assert.match(await page.text(), /Guru/);

    const css = await fetch(`${base}/app/web/styles.css`);
    assert.equal(css.status, 200);
    assert.match(css.headers.get("content-type") ?? "", /text\/css/);

    const blocked = await fetch(`${base}/package.json`);
    assert.equal(blocked.status, 403);
    const denied = await blocked.json();
    assert.equal(denied.ok, false);
    assert.equal(denied.codigo, "comando");
  });
});

test("mundo devolve elenco e delegação persiste", async () => {
  await withServer(async ({ base, file }) => {
    await json(base, "/api/tarefas", {
      method: "POST",
      body: JSON.stringify({ titulo: "Animar avatares", prioridade: "alta" }),
    });
    const mundo = await json(base, "/api/mundo");
    assert.equal(mundo.status, 200);
    assert.equal(mundo.payload.colaboradores.length, 12);
    assert.equal(mundo.payload.colaboradores.find((c) => c.id === "garra")?.nome, "Garra");
    assert.ok(mundo.payload.salas.fila);

    const delegar = await json(base, "/api/mundo/delegar", {
      method: "POST",
      body: JSON.stringify({ colaboradorId: "rastro", tarefaId: "t1" }),
    });
    assert.equal(delegar.payload.tarefa.id, "t1");
    assert.equal(delegar.payload.colaborador.id, "rastro");

    const mundo2 = await json(base, "/api/mundo");
    assert.equal(mundo2.payload.delegacoes.t1.colaboradorId, "rastro");
    void file;
  });
});

test("a API grava na mesma base da CLI: criar, resumir, buscar e concluir", async () => {
  await withServer(async ({ base }) => {
    const created = await json(base, "/api/tarefas", {
      method: "POST",
      body: JSON.stringify({ titulo: "Abrir a mesa", prioridade: "alta", detalhe: "porta 18790" }),
    });
    assert.equal(created.status, 200);
    assert.equal(created.payload.tarefa.id, "t1");

    const note = await json(base, "/api/notas", {
      method: "POST",
      body: JSON.stringify({ titulo: "Interface", corpo: "HTML, CSS e JS falam com store.js." }),
    });
    assert.equal(note.payload.nota.id, "n1");

    const summary = await json(base, "/api/resumo");
    assert.equal(summary.payload.abertas, 1);
    assert.equal(summary.payload.notas, 1);
    assert.equal(summary.payload.destaques[0].titulo, "Abrir a mesa");

    const found = await json(base, "/api/buscar?q=porta");
    assert.equal(found.payload.tarefas.length, 1);
    assert.equal(found.payload.notas.length, 0);

    const done = await json(base, "/api/tarefas/t1/concluir", { method: "POST" });
    assert.equal(done.payload.tarefa.status, "concluida");
    assert.equal((await json(base, "/api/tarefas")).payload.tarefas.length, 0);
    assert.equal((await json(base, "/api/tarefas?status=todas")).payload.tarefas.length, 1);
  });
});

test("preflight CORS responde para origem loopback", async () => {
  await withServer(async ({ base }) => {
    const response = await fetch(`${base}/api/resumo`, {
      method: "OPTIONS",
      headers: { origin: "http://127.0.0.1:5501", "access-control-request-method": "GET" },
    });
    assert.equal(response.status, 204);
    assert.equal(response.headers.get("access-control-allow-origin"), "http://127.0.0.1:5501");
  });
});

test("validação e rotas desconhecidas não são reportadas como sucesso", async () => {
  await withServer(async ({ base }) => {
    const empty = await json(base, "/api/tarefas", { method: "POST", body: JSON.stringify({ titulo: "  " }) });
    assert.equal(empty.status, 400);
    assert.equal(empty.payload.codigo, "validacao");

    const missing = await json(base, "/api/tarefas/t9/concluir", { method: "POST" });
    assert.equal(missing.status, 404);
    assert.equal(missing.payload.codigo, "nao_encontrada");

    const unknown = await json(base, "/api/explodir");
    assert.equal(unknown.status, 404);
    assert.equal(unknown.payload.codigo, "comando");
    assert.equal(unknown.payload.ok, false);
  });
});

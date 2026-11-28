import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defaultDataFile, run } from "./cli.js";
import { defaultRepoRoot } from "./gateway-exec.js";
import { iniciarExecucaoGateway } from "./gateway-queue.js";
import {
  consultarExecucao,
  defaultOfficeFile,
  delegarTarefa,
  listarDelegacoes,
  loadOfficeState,
  saveOfficeState,
} from "./office-store.js";
import { probeGateway } from "./gateway-probe.js";
import { probeBdk } from "./cursor-agent-client.js";
import { llmExecucaoDisponivel } from "./llm-availability.js";
import { COLABORADORES, SALAS } from "./roster.js";

const sourceDir = path.dirname(fileURLToPath(import.meta.url));
export const defaultWebRoot = path.resolve(sourceDir, "../..");
const WEB_ASSET_PREFIX = "app/web/";
export const defaultPort = 18790;
export const defaultHost = "127.0.0.1";
/** Altere quando rotas da API mudarem; a UI recusa servidores com revisão menor. */
export const API_REV = 3;
export { defaultGatewayPort } from "./gateway-probe.js";

const MIME = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
};

const BODY_LIMIT = 1_000_000;

const LOOPBACK_ORIGIN = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i;

function applyCors(req, res) {
  const origin = req.headers.origin;
  if (typeof origin === "string" && LOOPBACK_ORIGIN.test(origin)) {
    res.setHeader("access-control-allow-origin", origin);
    res.setHeader("access-control-allow-methods", "GET, POST, HEAD, OPTIONS");
    res.setHeader("access-control-allow-headers", "accept, content-type");
    res.setHeader("vary", "Origin");
  }
}

function sendJson(res, status, payload) {
  const body = `${JSON.stringify(payload, null, 2)}\n`;
  res.writeHead(status, {
    "cache-control": "no-store",
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(body),
  });
  res.end(body);
}

function httpStatus(payload) {
  if (payload.ok) return 200;
  switch (payload.codigo) {
    case "nao_encontrada":
      return 404;
    case "conflito":
      return 409;
    case "gateway":
      return 503;
    case "leitura":
    case "formato":
    case "interno":
      return 500;
    default:
      return 400;
  }
}

function flagArgs(body, keys) {
  const argv = [];
  for (const key of keys) {
    const value = body?.[key];
    if (value === undefined || value === null || value === "") continue;
    argv.push(`--${key}`, String(value));
  }
  return argv;
}

async function readJsonBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > BODY_LIMIT) {
      const error = new Error("Corpo acima do limite.");
      error.code = "validacao";
      throw error;
    }
    chunks.push(chunk);
  }
  if (chunks.length === 0) return {};
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
      const error = new Error("O corpo precisa ser um objeto JSON.");
      error.code = "validacao";
      throw error;
    }
    return parsed;
  } catch (error) {
    if (error.code === "validacao") throw error;
    const invalid = new Error("JSON inválido.");
    invalid.code = "validacao";
    throw invalid;
  }
}

function isInside(root, target) {
  const relative = path.relative(root, target);
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}

function staticRelativePath(pathname) {
  const decoded = decodeURIComponent(pathname);
  let relative = decoded === "/" ? "index.html" : decoded.replace(/^\/+/, "");
  if (relative === "index.html" || relative.startsWith(WEB_ASSET_PREFIX)) return relative;
  if (["styles.css", "app.js", "mark.svg", "logo.svg"].includes(relative)) return `${WEB_ASSET_PREFIX}${relative}`;
  return null;
}

function safeFile(webRoot, pathname) {
  const relative = staticRelativePath(pathname);
  if (!relative) return null;
  const target = path.resolve(webRoot, relative);
  if (!isInside(webRoot, target)) return null;
  return target;
}

async function serveStatic(webRoot, pathname, res) {
  const file = safeFile(webRoot, pathname);
  if (!file) {
    sendJson(res, 403, { ok: false, erro: "Caminho recusado.", codigo: "comando" });
    return;
  }
  let stat;
  try {
    stat = await fs.promises.stat(file);
  } catch {
    sendJson(res, 404, { ok: false, erro: "Arquivo não encontrado.", codigo: "nao_encontrada" });
    return;
  }
  if (!stat.isFile()) {
    sendJson(res, 404, { ok: false, erro: "Arquivo não encontrado.", codigo: "nao_encontrada" });
    return;
  }
  const body = await fs.promises.readFile(file);
  const type = MIME[path.extname(file).toLowerCase()] ?? "application/octet-stream";
  res.writeHead(200, {
    "cache-control": "no-cache",
    "content-type": type,
    "content-length": body.length,
  });
  res.end(body);
}

async function handleApi(req, res, url, dataFile, officeFile, repoRoot) {
  const options = { dataFile };
  const method = req.method ?? "GET";
  const route = url.pathname;

  if (method === "GET" && route === "/api/saude") {
    sendJson(res, 200, { ok: true, comando: "saude", host: defaultHost, apiRev: API_REV });
    return;
  }

  if (method === "GET" && route === "/api/resumo") {
    const result = run(["resumo"], options);
    sendJson(res, httpStatus(result.payload), result.payload);
    return;
  }

  if (method === "GET" && route === "/api/tarefas") {
    const status = url.searchParams.get("status") || "aberta";
    const result = run(["tarefa", "list", "--status", status], options);
    sendJson(res, httpStatus(result.payload), result.payload);
    return;
  }

  if (method === "POST" && route === "/api/tarefas") {
    const body = await readJsonBody(req);
    const result = run(["tarefa", "add", ...flagArgs(body, ["titulo", "prioridade", "detalhe"])], options);
    sendJson(res, httpStatus(result.payload), result.payload);
    return;
  }

  const concluir = route.match(/^\/api\/tarefas\/([^/]+)\/concluir$/);
  if (method === "POST" && concluir) {
    const result = run(["tarefa", "concluir", "--id", decodeURIComponent(concluir[1])], options);
    sendJson(res, httpStatus(result.payload), result.payload);
    return;
  }

  if (method === "GET" && route === "/api/notas") {
    const result = run(["nota", "list"], options);
    sendJson(res, httpStatus(result.payload), result.payload);
    return;
  }

  if (method === "POST" && route === "/api/notas") {
    const body = await readJsonBody(req);
    const result = run(["nota", "add", ...flagArgs(body, ["titulo", "corpo"])], options);
    sendJson(res, httpStatus(result.payload), result.payload);
    return;
  }

  if (method === "GET" && route === "/api/buscar") {
    const result = run(["buscar", "--q", url.searchParams.get("q") ?? ""], options);
    sendJson(res, httpStatus(result.payload), result.payload);
    return;
  }

  if (method === "GET" && route === "/api/mundo") {
    const [gateway, bdk] = await Promise.all([probeGateway(), probeBdk()]);
    const office = loadOfficeState(officeFile);
    sendJson(res, 200, {
      ok: true,
      comando: "mundo",
      colaboradores: COLABORADORES,
      salas: SALAS,
      delegacoes: listarDelegacoes(office),
      gateway,
      bdk,
      llmBackend: process.env.GARRA_LLM_BACKEND ?? "openclaw",
    });
    return;
  }

  if (method === "POST" && route === "/api/mundo/delegar") {
    const body = await readJsonBody(req);
    const office = loadOfficeState(officeFile);
    try {
      const resultado = delegarTarefa(office, dataFile, {
        colaboradorId: body.colaboradorId,
        tarefaId: body.tarefaId,
      });
      saveOfficeState(officeFile, resultado.office);
      const [gateway, llm] = await Promise.all([
        probeGateway(),
        llmExecucaoDisponivel(resultado.colaborador),
      ]);
      const viaLlm = llm.disponivel;
      let execucaoIniciada = false;
      if (viaLlm && body.executar !== false) {
        try {
          execucaoIniciada = iniciarExecucaoGateway({
            officeFile,
            dataFile,
            repoRoot,
            tarefaId: body.tarefaId,
            colaboradorId: body.colaboradorId,
          });
        } catch (error) {
          const payload = {
            ok: false,
            erro: error instanceof Error ? error.message : String(error),
            codigo: error?.code ?? "erro",
          };
          sendJson(res, httpStatus(payload), payload);
          return;
        }
      }
      const motor = llm.backend === "cursor" ? "Cursor SDK" : "OpenClaw";
      const mensagem = execucaoIniciada
        ? `${resultado.colaborador.nome} está executando via ${motor}. Acompanhe o status na fila.`
        : viaLlm
          ? `${resultado.colaborador.nome} sincronizou com o motor LLM; execução não foi iniciada.`
          : `${resultado.colaborador.nome} recebeu a tarefa na mesa local.`;
      sendJson(res, 200, {
        ok: true,
        comando: "mundo.delegar",
        colaborador: resultado.colaborador,
        tarefa: resultado.tarefa,
        gateway,
        bdk: llm.bdk ?? (await probeBdk()),
        llmBackend: llm.backend,
        viaLlm,
        viaOpenClaw: viaLlm && llm.backend === "openclaw",
        execucaoIniciada,
        mensagem,
      });
    } catch (error) {
      const codigo = error?.code === "validacao" || error?.code === "nao_encontrada" ? error.code : "erro";
      const payload = { ok: false, erro: error instanceof Error ? error.message : String(error), codigo };
      sendJson(res, httpStatus(payload), payload);
    }
    return;
  }

  if (method === "POST" && route === "/api/mundo/executar") {
    const body = await readJsonBody(req);
    const colaborador = COLABORADORES.find((item) => item.id === body.colaboradorId);
    const llm = await llmExecucaoDisponivel(colaborador);
    if (!llm.disponivel) {
      const erro =
        llm.backend === "cursor"
          ? "Agent SDK offline. Rode npm run bdk:serve e defina CURSOR_API_KEY."
          : "Gateway offline. Rode openclaw gateway start.";
      sendJson(res, 503, {
        ok: false,
        codigo: llm.backend === "cursor" ? "bdk" : "gateway",
        erro,
        llmBackend: llm.backend,
      });
      return;
    }
    try {
      const iniciada = iniciarExecucaoGateway({
        officeFile,
        dataFile,
        repoRoot,
        tarefaId: body.tarefaId,
        colaboradorId: body.colaboradorId,
      });
      sendJson(res, 200, {
        ok: true,
        comando: "mundo.executar",
        iniciada,
        mensagem: iniciada
          ? `Execução enfileirada (${llm.backend === "cursor" ? "Cursor SDK" : "OpenClaw"}).`
          : "Esta tarefa já está em execução.",
        llmBackend: llm.backend,
      });
    } catch (error) {
      const payload = {
        ok: false,
        erro: error instanceof Error ? error.message : String(error),
        codigo: error?.code ?? "erro",
      };
      sendJson(res, httpStatus(payload), payload);
    }
    return;
  }

  if (method === "GET" && route === "/api/mundo/execucao") {
    const tarefaId = url.searchParams.get("tarefaId") ?? "";
    const office = loadOfficeState(officeFile);
    const registro = consultarExecucao(office, tarefaId);
    if (!registro) {
      sendJson(res, 404, { ok: false, codigo: "nao_encontrada", erro: "Sem delegação para esta tarefa." });
      return;
    }
    sendJson(res, 200, { ok: true, comando: "mundo.execucao", tarefaId, delegacao: registro });
    return;
  }

  sendJson(res, 404, { ok: false, erro: "Rota desconhecida.", codigo: "comando" });
}

export function createHandler(options = {}) {
  const dataFile = options.dataFile ?? process.env.GARRA_DATA ?? defaultDataFile;
  const officeFile = options.officeFile ?? process.env.GARRA_OFFICE ?? defaultOfficeFile;
  const webRoot = options.webRoot ?? defaultWebRoot;
  const repoRoot = options.repoRoot ?? defaultRepoRoot;

  return (req, res) => {
    void (async () => {
      applyCors(req, res);
      if (req.method === "OPTIONS") {
        res.writeHead(204);
        res.end();
        return;
      }
      const url = new URL(req.url ?? "/", `http://${req.headers.host ?? `${defaultHost}:${defaultPort}`}`);
      if (url.pathname.startsWith("/api/")) {
        await handleApi(req, res, url, dataFile, officeFile, repoRoot);
        return;
      }
      if (req.method !== "GET" && req.method !== "HEAD") {
        sendJson(res, 405, { ok: false, erro: "Método não permitido.", codigo: "comando" });
        return;
      }
      await serveStatic(webRoot, url.pathname, res);
    })().catch((error) => {
      const payload = {
        ok: false,
        erro: error instanceof Error ? error.message : String(error),
        codigo: error?.code === "validacao" ? "validacao" : "interno",
      };
      if (!res.headersSent) sendJson(res, httpStatus(payload), payload);
    });
  };
}

export function startServer(options = {}) {
  const host = options.host ?? defaultHost;
  const port = options.port ?? defaultPort;
  const server = http.createServer(createHandler(options));
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => {
      server.removeListener("error", reject);
      resolve(server);
    });
  });
}

function isDirectRun() {
  const entry = process.argv[1];
  if (!entry) return false;
  return path.resolve(entry) === fileURLToPath(import.meta.url);
}

if (isDirectRun()) {
  const port = Number(process.env.GARRA_UI_PORT ?? defaultPort);
  startServer({ host: defaultHost, port })
    .then((server) => {
      const address = server.address();
      const actualPort = typeof address === "object" && address ? address.port : port;
      process.stdout.write(`Mesa Guru em http://${defaultHost}:${actualPort}\n`);
    })
    .catch((error) => {
      const hint = error?.code === "EADDRINUSE" ? ` Porta ${port} em uso. Defina GARRA_UI_PORT.` : "";
      process.stderr.write(`Não foi possível abrir a mesa.${hint}\n`);
      process.exit(1);
    });
}

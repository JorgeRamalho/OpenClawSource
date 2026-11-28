import http from "node:http";
import https from "node:https";

export const defaultBdkBaseUrl = "http://127.0.0.1:3010";
export const defaultBdkSlug = "garra-bdk";
export const defaultBdkMode = "single";

/**
 * Monta o prefixo de rotas HTTP do Agent SDK (single vs multi-agent).
 * @param {{ baseUrl?: string, slug?: string, mode?: string }} [options]
 */
export function bdkApiPrefix(options = {}) {
  const mode = (options.mode ?? process.env.GARRA_BDK_MODE ?? defaultBdkMode).toLowerCase();
  const slug = options.slug ?? process.env.GARRA_BDK_SLUG ?? defaultBdkSlug;
  const base = (options.baseUrl ?? process.env.GARRA_BDK_BASE_URL ?? defaultBdkBaseUrl).replace(/\/$/, "");
  const pathPrefix = mode === "multi" ? `/${slug}` : "";
  return { base, pathPrefix };
}

/**
 * @param {string} baseUrl
 * @param {string} pathSuffix
 * @param {{ method?: string, body?: object, timeoutMs?: number }} [options]
 */
function httpJson(baseUrl, pathSuffix, options = {}) {
  const url = new URL(pathSuffix, baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`);
  const body = options.body ? JSON.stringify(options.body) : undefined;
  const transport = url.protocol === "https:" ? https : http;

  return new Promise((resolve) => {
    const req = transport.request(
      {
        protocol: url.protocol,
        hostname: url.hostname,
        port: url.port || (url.protocol === "https:" ? 443 : 80),
        path: `${url.pathname}${url.search}`,
        method: options.method ?? (body ? "POST" : "GET"),
        headers: body
          ? { "content-type": "application/json", "content-length": Buffer.byteLength(body) }
          : undefined,
        timeout: options.timeoutMs ?? 1500,
      },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => {
          const text = Buffer.concat(chunks).toString("utf8");
          let json = null;
          try {
            json = text ? JSON.parse(text) : null;
          } catch {
            json = null;
          }
          resolve({
            ok: (res.statusCode ?? 500) >= 200 && (res.statusCode ?? 500) < 300,
            status: res.statusCode ?? 0,
            json,
            text,
          });
        });
      },
    );
    req.on("timeout", () => {
      req.destroy();
      resolve({ ok: false, status: 0, json: null, text: "", erro: "timeout" });
    });
    req.on("error", (error) => {
      resolve({ ok: false, status: 0, json: null, text: "", erro: error.message });
    });
    if (body) req.write(body);
    req.end();
  });
}

/**
 * Sonda se o Agent SDK está no ar.
 * @param {{ baseUrl?: string, slug?: string, mode?: string }} [options]
 */
export async function probeBdk(options = {}) {
  const { base, pathPrefix } = bdkApiPrefix(options);
  const info = await httpJson(base, `${pathPrefix}/v1/info`, { timeoutMs: 900 });
  return {
    online: Boolean(info.ok && info.json),
    baseUrl: base,
    slug: options.slug ?? process.env.GARRA_BDK_SLUG ?? defaultBdkSlug,
    mode: options.mode ?? process.env.GARRA_BDK_MODE ?? defaultBdkMode,
    status: info.status,
    name: info.json?.name ?? info.json?.agent?.name ?? null,
  };
}

function extractAssistantText(events) {
  const parts = [];
  for (const event of events ?? []) {
    if (event?.kind === "message.completed" && event?.data?.role === "assistant") {
      const text = event.data?.text ?? event.data?.content;
      if (typeof text === "string" && text.trim()) parts.push(text.trim());
    }
    if (event?.type === "message.completed" && event?.message?.role === "assistant") {
      const text = event.message?.text ?? event.message?.content;
      if (typeof text === "string" && text.trim()) parts.push(text.trim());
    }
    if (event?.kind === "turn.completed" && typeof event?.data?.result?.text === "string") {
      parts.push(event.data.result.text.trim());
    }
  }
  return parts.length ? parts.join("\n\n") : null;
}

function collectToolJson(events, out) {
  for (const event of events ?? []) {
    const payloads = [
      event?.data?.result,
      event?.data?.output,
      event?.data?.structuredContent,
      event?.action?.result,
    ];
    for (const payload of payloads) {
      if (!payload || typeof payload !== "object") continue;
      const cli = payload.cli ?? payload;
      if (cli?.comando === "tarefa.concluir" && cli.ok === true) out.push(cli);
      if (cli?.comando === "tarefa.concluir" && cli.tarefa?.id) out.push(cli);
    }
  }
}

/**
 * Aguarda o fim do turno consultando eventos da sessão.
 * @param {string} base
 * @param {string} pathPrefix
 * @param {string} sessionId
 * @param {number} deadlineMs
 */
async function waitForTurn(base, pathPrefix, sessionId, deadlineMs) {
  const started = Date.now();
  while (Date.now() - started < deadlineMs) {
    const ev = await httpJson(base, `${pathPrefix}/v1/session/${sessionId}/events?format=json`, {
      timeoutMs: 5000,
    });
    const events = ev.json?.events ?? [];
    const failed = events.some((e) => e.kind === "turn.failed" || e.type === "turn.failed");
    const done = events.some((e) => e.kind === "turn.completed" || e.type === "turn.completed");
    if (failed) {
      return { events, failed: true, completed: false };
    }
    if (done) {
      return { events, failed: false, completed: true };
    }
    await new Promise((r) => setTimeout(r, 800));
  }
  return { events: [], failed: false, completed: false, timeout: true };
}

/**
 * Envia mensagem ao Agent SDK e devolve forma compatível com gateway-exec.
 * @param {{ message: string, sessionKey?: string, timeoutSec?: number, fetchImpl?: typeof probeBdk }} ctx
 */
export async function runCursorAgentTurn(ctx) {
  const { base, pathPrefix } = bdkApiPrefix();
  const timeoutSec = Number(ctx.timeoutSec ?? process.env.GARRA_AGENT_TIMEOUT ?? 180);
  const deadlineMs = (timeoutSec + 15) * 1000;

  const health = await probeBdk();
  if (!health.online) {
    return {
      ok: false,
      codigo: "bdk_offline",
      erro: `Agent SDK offline em ${health.baseUrl}. Rode npm run bdk:serve.`,
      stdout: "",
      stderr: "",
      json: null,
      resumo: "BDK offline.",
    };
  }

  const title = ctx.sessionKey ? `mesa:${ctx.sessionKey}` : undefined;
  const create = await httpJson(base, `${pathPrefix}/v1/session`, {
    method: "POST",
    body: { message: ctx.message, title },
    timeoutMs: 10000,
  });

  if (!create.ok || !create.json?.sessionId) {
    return {
      ok: false,
      codigo: "bdk_session",
      erro: create.json?.message ?? create.text ?? create.erro ?? "Falha ao abrir sessão BDK.",
      stdout: create.text?.slice(0, 3200) ?? "",
      stderr: "",
      json: create.json,
      resumo: "Falha ao criar sessão BDK.",
    };
  }

  const sessionId = create.json.sessionId;
  const wait = await waitForTurn(base, pathPrefix, sessionId, deadlineMs);

  if (wait.timeout) {
    return {
      ok: false,
      codigo: "timeout",
      erro: `Turno BDK não terminou em ${timeoutSec}s.`,
      stdout: "",
      stderr: "",
      json: { sessionId },
      resumo: "Timeout no Agent SDK.",
    };
  }

  if (wait.failed) {
    return {
      ok: false,
      codigo: "agente",
      erro: "Turno BDK falhou.",
      stdout: JSON.stringify({ sessionId, events: wait.events?.length }),
      stderr: "",
      json: { sessionId, events: wait.events },
      resumo: "Turno BDK falhou.",
    };
  }

  const text = extractAssistantText(wait.events) ?? "";
  const toolJson = [];
  collectToolJson(wait.events, toolJson);

  let json = { sessionId, text, toolResults: toolJson };
  const conclusao = toolJson.find((item) => item.comando === "tarefa.concluir" && item.ok === true);
  if (conclusao) {
    json = { ...conclusao, sessionId, text };
  }

  return {
    ok: true,
    codigo: "ok",
    stdout: text.slice(0, 3200),
    stderr: "",
    json,
    resumo: text.slice(0, 400) || `Sessão ${sessionId} concluída.`,
  };
}
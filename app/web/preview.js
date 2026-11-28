/** Detecção e dados do modo vitrine (ex.: Vercel) sem API da mesa. */

export const PREVIEW_WRITE_MSG =
  "Modo vitrine: gravar exige npm run mesa em http://127.0.0.1:18790 no seu computador.";

const REMOTE_HOST_PATTERNS = [
  /\.vercel\.app$/i,
  /\.netlify\.app$/i,
  /\.pages\.dev$/i,
  /\.github\.io$/i,
];

let cachedSnapshot = null;

export function isLoopbackHost(hostname) {
  return hostname === "127.0.0.1" || hostname === "localhost" || hostname === "::1";
}

/** Host público estático: Vercel etc., ou qualquer origem que não seja loopback. */
export function isRemoteStaticHost() {
  const { hostname, port, protocol } = window.location;
  if (protocol === "file:") return false;
  if (port === "18790") return false;
  if (isLoopbackHost(hostname)) return false;
  if (REMOTE_HOST_PATTERNS.some((re) => re.test(hostname))) return true;
  return true;
}

export async function loadPreviewSnapshot() {
  if (cachedSnapshot) return cachedSnapshot;
  const url = new URL("./preview-snapshot.json", import.meta.url);
  const response = await fetch(url, { headers: { accept: "application/json" } });
  if (!response.ok) throw new Error("Snapshot de vitrine indisponível.");
  cachedSnapshot = await response.json();
  return cachedSnapshot;
}

export function applyPreviewState(state, snapshot) {
  state.modo = "preview";
  state.erro = "";
  state.avisoEscritorio = "";
  state.resumo = structuredClone(snapshot.resumo);
  state.mundo = structuredClone(snapshot.mundo);
  state.tarefas = structuredClone(snapshot.tarefas);
  state.notas = structuredClone(snapshot.notas);
}

export function previewBusca(snapshot, termo) {
  const q = termo.trim().toLowerCase();
  if (!q) return { termo, tarefas: [], notas: [] };
  const norm = (s) =>
    String(s)
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toLowerCase();
  const tarefas = snapshot.tarefas.filter(
    (t) => norm(t.titulo).includes(norm(q)) || norm(t.detalhe ?? "").includes(norm(q)),
  );
  const notas = snapshot.notas.filter(
    (n) => norm(n.titulo).includes(norm(q)) || norm(n.corpo ?? "").includes(norm(q)),
  );
  return { termo, tarefas, notas };
}

export function previewBannerHtml(escapeHtml) {
  return `<p class="banner banner-preview" role="status">Modo vitrine — layout e elenco de demonstração. Para dados reais, rode <code>npm run mesa</code> e abra <code>http://127.0.0.1:18790</code>.</p>`;
}
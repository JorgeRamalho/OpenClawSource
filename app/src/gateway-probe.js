import http from "node:http";

export const defaultGatewayPort = 18789;
export const defaultHost = "127.0.0.1";

/**
 * Verifica se o gateway OpenClaw responde em loopback.
 * @param {string} [host]
 * @param {number} [port]
 */
export function probeGateway(host = defaultHost, port = defaultGatewayPort) {
  return new Promise((resolve) => {
    const req = http.request(
      { host, port, path: "/", method: "GET", timeout: 900 },
      (res) => {
        res.resume();
        resolve({ online: true, host, porta: port, status: res.statusCode ?? 0 });
      },
    );
    req.on("timeout", () => {
      req.destroy();
      resolve({ online: false, host, porta: port });
    });
    req.on("error", () => resolve({ online: false, host, porta: port }));
    req.end();
  });
}
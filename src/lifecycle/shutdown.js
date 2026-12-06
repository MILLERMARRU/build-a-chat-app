// ══ Cierre ordenado ─────────────────────────────────────
// Al recibir SIGINT o SIGTERM se deja de aceptar conexiones, se avisa a
// cada cliente con un cierre normal y, si alguno no responde a tiempo,
// se corta su conexión.

// Código de cierre WebSocket "Going Away": el servidor se está apagando
export const SHUTDOWN_CLOSE_CODE = 1001;
export const SHUTDOWN_CLOSE_REASON = 'Server shutting down';

/**
 * @param {{
 *   server: import('node:http').Server,
 *   wss: import('ws').WebSocketServer,
 *   timeoutMs?: number,
 *   logger?: Pick<Console, 'log'>,
 * }} deps
 * @returns {(signal?: string) => Promise<void>} Se puede llamar varias veces; cierra una sola vez
 */
export function createShutdown({ server, wss, timeoutMs = 5000, logger = console }) {
  let closing = null;

  return function shutdown(signal = 'shutdown') {
    closing ??= new Promise((resolve) => {
      logger.log(`${signal} recibido: cerrando el servidor de chat...`);

      const forceTimer = setTimeout(() => {
        for (const client of wss.clients) {
          client.terminate();
        }
      }, timeoutMs);
      forceTimer.unref();

      // Con un servidor HTTP externo, ws no lo cierra ni cierra los
      // sockets abiertos: hay que hacerlo aquí
      wss.close();
      server.close(() => {
        clearTimeout(forceTimer);
        resolve();
      });

      for (const client of wss.clients) {
        client.close(SHUTDOWN_CLOSE_CODE, SHUTDOWN_CLOSE_REASON);
      }
    });

    return closing;
  };
}

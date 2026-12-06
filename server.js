import http from 'http';
import fs from 'fs';
import { WebSocketServer } from 'ws';
import { config } from './src/config/index.js';
import { buildConnectionHandler, buildRequestHandler } from './src/container.js';
import { createShutdown } from './src/lifecycle/shutdown.js';

const PORT = 3001;

// ══ Servidor HTTP ───────────────────────────────────────
// Sirve la interfaz de public/: index.html en "/" y script.js
const server = http.createServer(
  buildRequestHandler({ publicDir: config.publicDir, readFile: fs.promises.readFile }),
);

// ══ Servidor WebSocket ──────────────────────────────────
// Comparte el puerto del servidor HTTP: ws://localhost:3001?username=...
const wss = new WebSocketServer({ server, maxPayload: config.maxPayloadBytes });

wss.on('connection', buildConnectionHandler({ clients: wss.clients }));

// ws reemite aquí los errores del servidor HTTP, como un puerto ocupado
wss.on('error', (error) => {
  console.error(`Error en el servidor de chat: ${error.message}`);
  process.exitCode = 1;
});

server.listen(PORT, () => {
  console.log(`Chat server running at http://localhost:${PORT}`);
});

// ══ Cierre ordenado ─────────────────────────────────────
const shutdown = createShutdown({ server, wss, timeoutMs: config.shutdownTimeoutMs });

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);

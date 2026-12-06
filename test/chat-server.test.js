// ══ Pruebas de integración del chat ─────────────────────
// Levantan el servidor HTTP + WebSocket igual que server.js, en un
// puerto libre, y conectan clientes reales con el paquete ws.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { WebSocket, WebSocketServer } from 'ws';
import { config } from '../src/config/index.js';
import { buildConnectionHandler, buildRequestHandler } from '../src/container.js';
import { createShutdown, SHUTDOWN_CLOSE_CODE } from '../src/lifecycle/shutdown.js';

const silentLogger = { log() {}, error() {} };

async function startChatServer() {
  const server = http.createServer(
    buildRequestHandler({ publicDir: config.publicDir, readFile: fs.readFile, logger: silentLogger }),
  );
  const wss = new WebSocketServer({ server, maxPayload: config.maxPayloadBytes });
  wss.on('connection', buildConnectionHandler({ clients: wss.clients, logger: silentLogger }));

  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();

  return {
    httpUrl: `http://localhost:${port}`,
    wsUrl: `ws://localhost:${port}`,
    shutdown: createShutdown({ server, wss, timeoutMs: 1000, logger: silentLogger }),
  };
}

/** Conecta un cliente que guarda todo lo que recibe desde el primer momento */
async function connectClient(wsUrl, username) {
  const socket = new WebSocket(`${wsUrl}/?username=${encodeURIComponent(username)}`);
  const received = [];
  socket.on('message', (data) => received.push(JSON.parse(data.toString())));
  await once(socket, 'open');

  return {
    socket,
    received,
    send: (payload) => socket.send(typeof payload === 'string' ? payload : JSON.stringify(payload)),
    async waitFor(predicate, timeoutMs = 2000) {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        const message = received.find(predicate);
        if (message) return message;
        await delay(10);
      }
      throw new Error(`${username} no recibió el mensaje esperado. Recibidos: ${JSON.stringify(received)}`);
    },
    async close() {
      if (socket.readyState === WebSocket.CLOSED) return;
      socket.close();
      await once(socket, 'close');
    },
  };
}

const isSystem = (text) => (message) => message.type === 'system' && message.text === text;
const isChatFrom = (username) => (message) => message.type === 'chat' && message.username === username;

let chat;

before(async () => {
  chat = await startChatServer();
});

after(() => chat.shutdown());

test('sirve la interfaz del chat: index.html y script.js', async () => {
  const page = await fetch(`${chat.httpUrl}/`);
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-type'), /text\/html/);
  assert.match(await page.text(), /<title>Chat App<\/title>/);

  const script = await fetch(`${chat.httpUrl}/script.js`);
  assert.equal(script.status, 200);
  assert.match(script.headers.get('content-type'), /javascript/);
});

test('al entrar alguien, todos reciben "<username> joined", también quien entra', async () => {
  const observer = await connectClient(chat.wsUrl, 'Observer');
  const alice = await connectClient(chat.wsUrl, 'Alice');

  await observer.waitFor(isSystem('Alice joined'));
  await alice.waitFor(isSystem('Alice joined'));

  await Promise.all([observer.close(), alice.close()]);
});

test('un mensaje llega a todos, incluido quien lo envía', async () => {
  const alice = await connectClient(chat.wsUrl, 'Alice');
  const bob = await connectClient(chat.wsUrl, 'Bob');

  alice.send({ username: 'Alice', text: 'Hello everyone!' });

  const expected = { type: 'chat', username: 'Alice', text: 'Hello everyone!' };
  assert.deepEqual(await alice.waitFor(isChatFrom('Alice')), expected);
  assert.deepEqual(await bob.waitFor(isChatFrom('Alice')), expected);

  await Promise.all([alice.close(), bob.close()]);
});

test('no se puede escribir con el nombre de otro usuario', async () => {
  const mallory = await connectClient(chat.wsUrl, 'Mallory');
  const bob = await connectClient(chat.wsUrl, 'Bob');

  mallory.send({ username: 'Bob', text: 'Soy Bob' });

  const message = await bob.waitFor((m) => m.type === 'chat' && m.text === 'Soy Bob');
  assert.equal(message.username, 'Mallory');

  await Promise.all([mallory.close(), bob.close()]);
});

test('un mensaje inválido devuelve un error solo a quien lo envió', async () => {
  const alice = await connectClient(chat.wsUrl, 'Alice');
  const bob = await connectClient(chat.wsUrl, 'Bob');

  alice.send('esto no es JSON');
  alice.send({ text: 'después del error' });

  await alice.waitFor((m) => m.type === 'error' && m.text === 'Message must be valid JSON');
  // Bob recibe el mensaje válido posterior, así que el error ya habría llegado si se hubiera difundido
  await bob.waitFor((m) => m.type === 'chat' && m.text === 'después del error');
  assert.ok(bob.received.every((m) => m.type !== 'error'));

  await Promise.all([alice.close(), bob.close()]);
});

test('al salir alguien, los demás reciben "<username> left"', async () => {
  const alice = await connectClient(chat.wsUrl, 'Alice');
  const bob = await connectClient(chat.wsUrl, 'Bob');

  await alice.close();

  await bob.waitFor(isSystem('Alice left'));
  await bob.close();
});

test('cierra la conexión si un mensaje supera el tamaño máximo', async () => {
  const alice = await connectClient(chat.wsUrl, 'Alice');
  const closed = once(alice.socket, 'close');

  alice.send({ text: 'a'.repeat(config.maxPayloadBytes + 1) });

  const [code] = await closed;
  assert.equal(code, 1009); // Message Too Big
});

test('el cierre ordenado desconecta a los clientes con el código 1001', async () => {
  const other = await startChatServer();
  const alice = await connectClient(other.wsUrl, 'Alice');
  const closed = once(alice.socket, 'close');

  await other.shutdown('SIGTERM');

  const [code] = await closed;
  assert.equal(code, SHUTDOWN_CLOSE_CODE);
  // Llamarlo otra vez no falla: devuelve el mismo cierre
  await other.shutdown('SIGINT');
});

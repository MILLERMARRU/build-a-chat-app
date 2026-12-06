// ══ Pruebas del envío de mensajes ───────────────────────
// Usan sockets falsos: solo importan readyState y send().

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { createMessenger } from '../src/transport/messenger.js';

function fakeSocket(readyState = WebSocket.OPEN) {
  return {
    readyState,
    sent: [],
    send(payload) {
      this.sent.push(payload);
    },
  };
}

test('broadcast envía el mismo JSON a todos los clientes abiertos', () => {
  const clients = new Set([fakeSocket(), fakeSocket()]);
  const message = { type: 'system', text: 'Alice joined' };

  createMessenger(clients).broadcast(message);

  for (const client of clients) {
    assert.deepEqual(client.sent, [JSON.stringify(message)]);
  }
});

test('broadcast omite los clientes que no están abiertos', () => {
  const open = fakeSocket();
  const others = [WebSocket.CONNECTING, WebSocket.CLOSING, WebSocket.CLOSED].map(fakeSocket);

  createMessenger(new Set([open, ...others])).broadcast({ type: 'system', text: 'hola' });

  assert.equal(open.sent.length, 1);
  for (const client of others) {
    assert.deepEqual(client.sent, []);
  }
});

test('broadcast usa los clientes actuales, no los del momento de crearlo', () => {
  const clients = new Set();
  const messenger = createMessenger(clients);
  const lateClient = fakeSocket();

  clients.add(lateClient);
  messenger.broadcast({ type: 'system', text: 'hola' });

  assert.equal(lateClient.sent.length, 1);
});

test('send entrega el mensaje solo al cliente indicado', () => {
  const target = fakeSocket();
  const other = fakeSocket();
  const message = { type: 'error', text: 'Message text is required' };

  createMessenger(new Set([target, other])).send(target, message);

  assert.deepEqual(target.sent, [JSON.stringify(message)]);
  assert.deepEqual(other.sent, []);
});

test('send no escribe en un socket cerrado', () => {
  const closed = fakeSocket(WebSocket.CLOSED);

  createMessenger(new Set()).send(closed, { type: 'error', text: 'x' });

  assert.deepEqual(closed.sent, []);
});

// ══ Pruebas del manejador de conexiones ─────────────────
// El socket es un EventEmitter: se emiten a mano los eventos que
// produciría ws y se comprueba qué le pide el manejador a la sala.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createConnectionHandler } from '../src/handlers/connection.handler.js';
import { createUsernameParser } from '../src/parsers/username.parser.js';
import { createIncomingMessageParser } from '../src/parsers/incoming-message.parser.js';

function setup({ messageParser = createIncomingMessageParser() } = {}) {
  const roomCalls = [];
  const replies = [];
  const errors = [];

  const handleConnection = createConnectionHandler({
    chatRoom: {
      join: (username) => roomCalls.push(['join', username]),
      post: (username, text) => roomCalls.push(['post', username, text]),
      leave: (username) => roomCalls.push(['leave', username]),
    },
    messenger: { send: (socket, message) => replies.push({ socket, message }) },
    usernameParser: createUsernameParser(),
    messageParser,
    logger: { error: (...args) => errors.push(args) },
  });

  const socket = new EventEmitter();
  const connect = (url = '/?username=Alice') => handleConnection(socket, { url });
  const receive = (text) => socket.emit('message', Buffer.from(text), false);

  return { socket, connect, receive, roomCalls, replies, errors };
}

test('al conectarse anuncia la entrada con el nombre de la URL', () => {
  const { connect, roomCalls } = setup();

  connect('/?username=Alice');

  assert.deepEqual(roomCalls, [['join', 'Alice']]);
});

test('publica el texto con el nombre de la conexión, no el del mensaje', () => {
  const { connect, receive, roomCalls } = setup();
  connect('/?username=Alice');

  receive(JSON.stringify({ username: 'Bob', text: 'Hola' }));

  assert.deepEqual(roomCalls.at(-1), ['post', 'Alice', 'Hola']);
});

test('un mensaje inválido recibe un error solo en ese socket', () => {
  const { socket, connect, receive, roomCalls, replies } = setup();
  connect();

  receive('esto no es JSON');

  assert.deepEqual(roomCalls, [['join', 'Alice']]);
  assert.equal(replies.length, 1);
  assert.equal(replies[0].socket, socket);
  assert.deepEqual(replies[0].message, { type: 'error', text: 'Message must be valid JSON' });
});

test('rechaza los mensajes binarios', () => {
  const { socket, connect, roomCalls, replies } = setup();
  connect();

  socket.emit('message', Buffer.from([1, 2, 3]), true);

  assert.deepEqual(roomCalls, [['join', 'Alice']]);
  assert.deepEqual(replies[0].message, { type: 'error', text: 'Binary messages are not supported' });
});

test('al cerrarse anuncia la salida', () => {
  const { socket, connect, roomCalls } = setup();
  connect('/?username=Alice');

  socket.emit('close', 1000, Buffer.alloc(0));

  assert.deepEqual(roomCalls, [['join', 'Alice'], ['leave', 'Alice']]);
});

test('un fallo inesperado se registra y no detiene el servidor', () => {
  const brokenParser = {
    parse: () => {
      throw new Error('fallo interno');
    },
  };
  const { connect, receive, replies, errors } = setup({ messageParser: brokenParser });
  connect();

  assert.doesNotThrow(() => receive('{"text":"Hola"}'));
  assert.equal(errors.length, 1);
  assert.deepEqual(replies[0].message, { type: 'error', text: 'Message could not be delivered' });
});

test('los errores del socket se registran en lugar de lanzarse', () => {
  const { socket, connect, errors } = setup();
  connect();

  assert.doesNotThrow(() => socket.emit('error', new Error('Max payload size exceeded')));
  assert.equal(errors.length, 1);
});

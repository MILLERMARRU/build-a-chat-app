// ══ Pruebas de la sala de chat ──────────────────────────
// Un messenger falso registra lo que la sala difunde.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createChatRoom } from '../src/services/chat-room.service.js';

function createRoomWithSpy() {
  const broadcasts = [];
  const room = createChatRoom({ messenger: { broadcast: (message) => broadcasts.push(message) } });
  return { room, broadcasts };
}

test('join anuncia "<username> joined" como mensaje de sistema', () => {
  const { room, broadcasts } = createRoomWithSpy();

  room.join('Alice');

  assert.deepEqual(broadcasts, [{ type: 'system', text: 'Alice joined' }]);
});

test('post difunde { type: "chat", username, text }', () => {
  const { room, broadcasts } = createRoomWithSpy();

  room.post('Alice', 'Hello everyone!');

  assert.deepEqual(broadcasts, [{ type: 'chat', username: 'Alice', text: 'Hello everyone!' }]);
});

test('leave anuncia "<username> left" como mensaje de sistema', () => {
  const { room, broadcasts } = createRoomWithSpy();

  room.leave('Alice');

  assert.deepEqual(broadcasts, [{ type: 'system', text: 'Alice left' }]);
});

test('lanza un TypeError si no recibe un messenger válido', () => {
  assert.throws(() => createChatRoom({}), TypeError);
  assert.throws(() => createChatRoom({ messenger: {} }), TypeError);
});

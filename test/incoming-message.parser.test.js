// ══ Pruebas del analizador de mensajes entrantes ────────

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createIncomingMessageParser, MAX_TEXT_LENGTH } from '../src/parsers/incoming-message.parser.js';
import { InvalidMessageError } from '../src/errors/invalid-message.error.js';

const parser = createIncomingMessageParser();

/** Comprueba que parse lanza InvalidMessageError con el motivo esperado */
function assertInvalid(raw, reason) {
  assert.throws(
    () => parser.parse(raw),
    (error) => error instanceof InvalidMessageError && error.message === reason,
    `entrada: ${raw}`,
  );
}

test('devuelve solo el texto, sin espacios en los extremos', () => {
  const raw = JSON.stringify({ username: 'Alice', text: '  Hello everyone!  ' });

  assert.deepEqual(parser.parse(raw), { text: 'Hello everyone!' });
});

test('rechaza lo que no es JSON', () => {
  assertInvalid('hola', 'Message must be valid JSON');
  assertInvalid('{"text":', 'Message must be valid JSON');
});

test('rechaza JSON que no es un objeto', () => {
  for (const raw of ['null', '42', '"hola"', '[]', '["hola"]']) {
    assertInvalid(raw, 'Message must be a JSON object');
  }
});

test('exige un texto no vacío', () => {
  for (const payload of [{}, { text: '' }, { text: '   ' }, { text: 42 }, { text: null }]) {
    assertInvalid(JSON.stringify(payload), 'Message text is required');
  }
});

test(`limita el texto a ${MAX_TEXT_LENGTH} caracteres`, () => {
  const atLimit = 'a'.repeat(MAX_TEXT_LENGTH);

  assert.equal(parser.parse(JSON.stringify({ text: atLimit })).text, atLimit);
  assertInvalid(
    JSON.stringify({ text: `${atLimit}a` }),
    `Message text must be at most ${MAX_TEXT_LENGTH} characters`,
  );
});

test('acepta otro límite de longitud', () => {
  const custom = createIncomingMessageParser({ maxTextLength: 5 });

  assert.equal(custom.parse('{"text":"hola"}').text, 'hola');
  assert.throws(() => custom.parse('{"text":"hola mundo"}'), InvalidMessageError);
});

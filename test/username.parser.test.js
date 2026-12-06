// ══ Pruebas del analizador del nombre de usuario ────────

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createUsernameParser, DEFAULT_USERNAME } from '../src/parsers/username.parser.js';

const parser = createUsernameParser();

test('lee el nombre del parámetro username de la URL', () => {
  assert.equal(parser.parse('/?username=Alice'), 'Alice');
  assert.equal(parser.parse('/?room=general&username=Bob'), 'Bob');
});

test('decodifica caracteres codificados en la URL', () => {
  assert.equal(parser.parse('/?username=Ana%20Mar%C3%ADa'), 'Ana María');
});

test('quita los espacios de los extremos', () => {
  assert.equal(parser.parse('/?username=%20%20Alice%20'), 'Alice');
});

test('usa "Anonymous" si el nombre falta o está vacío', () => {
  assert.equal(DEFAULT_USERNAME, 'Anonymous');

  for (const url of ['/', '/?username=', '/?username=%20%20', undefined]) {
    assert.equal(parser.parse(url), 'Anonymous', `url=${url}`);
  }
});

test('recorta a 20 caracteres sin partir emojis', () => {
  assert.equal(parser.parse(`/?username=${'a'.repeat(30)}`), 'a'.repeat(20));

  const emojis = '😀'.repeat(25);
  const result = parser.parse(`/?username=${encodeURIComponent(emojis)}`);
  assert.equal(Array.from(result).length, 20);
  assert.equal(result, '😀'.repeat(20));
});

test('acepta otro límite y otro nombre por defecto', () => {
  const custom = createUsernameParser({ maxLength: 3, fallback: 'Guest' });

  assert.equal(custom.parse('/?username=Alice'), 'Ali');
  assert.equal(custom.parse('/'), 'Guest');
});

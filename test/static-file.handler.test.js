// ══ Pruebas del manejador de archivos estáticos ─────────
// Un servidor HTTP real con un sistema de archivos en memoria: se
// comprueban las respuestas y que nunca se lea nada fuera de la raíz.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { createStaticFileHandler } from '../src/handlers/static-file.handler.js';

const ROOT = path.resolve('fake-public');
const FILES = new Map([
  [path.join(ROOT, 'index.html'), '<!DOCTYPE html><title>Chat</title>'],
  [path.join(ROOT, 'script.js'), 'console.log("chat");'],
  [path.join(ROOT, 'locked.html'), null], // simula un archivo sin permisos de lectura
]);

const readPaths = [];
const loggedErrors = [];

async function fakeReadFile(filePath) {
  readPaths.push(filePath);

  if (!FILES.has(filePath)) {
    throw Object.assign(new Error('not found'), { code: 'ENOENT' });
  }
  const content = FILES.get(filePath);
  if (content === null) {
    throw Object.assign(new Error('permission denied'), { code: 'EACCES' });
  }
  return Buffer.from(content);
}

let server;
let baseUrl;

before(async () => {
  const handler = createStaticFileHandler({
    rootDir: ROOT,
    readFile: fakeReadFile,
    logger: { error: (...args) => loggedErrors.push(args) },
  });
  server = http.createServer(handler);
  await new Promise((resolve) => server.listen(0, resolve));
  baseUrl = `http://localhost:${server.address().port}`;
});

after(() => {
  server.closeAllConnections();
  return new Promise((resolve) => server.close(resolve));
});

test('GET / responde 200 con index.html como text/html', async () => {
  const response = await fetch(`${baseUrl}/`);

  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /^text\/html/);
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(await response.text(), FILES.get(path.join(ROOT, 'index.html')));
});

test('GET /script.js responde con el tipo de JavaScript', async () => {
  const response = await fetch(`${baseUrl}/script.js`);

  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /^text\/javascript/);
});

test('HEAD / responde las cabeceras sin cuerpo', async () => {
  const response = await fetch(`${baseUrl}/`, { method: 'HEAD' });

  assert.equal(response.status, 200);
  assert.equal(Number(response.headers.get('content-length')), FILES.get(path.join(ROOT, 'index.html')).length);
  assert.equal(await response.text(), '');
});

test('un archivo inexistente responde 404', async () => {
  const response = await fetch(`${baseUrl}/missing.css`);

  assert.equal(response.status, 404);
  assert.equal(await response.text(), 'Not Found');
});

test('no lee archivos fuera de la carpeta pública', async () => {
  const attempts = ['/..%2Fpackage.json', '/%2e%2e%2f%2e%2e%2fsecret.txt', '/..%5Cpackage.json', '/index.html%00.js', '/%E0%A4%A'];

  for (const attempt of attempts) {
    const response = await fetch(`${baseUrl}${attempt}`);
    assert.equal(response.status, 404, attempt);
  }

  for (const filePath of readPaths) {
    assert.ok(filePath.startsWith(`${ROOT}${path.sep}`), `leyó fuera de la raíz: ${filePath}`);
  }
});

test('otros métodos responden 405 con la cabecera Allow', async () => {
  const response = await fetch(`${baseUrl}/`, { method: 'POST' });

  assert.equal(response.status, 405);
  assert.equal(response.headers.get('allow'), 'GET, HEAD');
});

test('un error de lectura responde 500 sin exponer detalles', async () => {
  const response = await fetch(`${baseUrl}/locked.html`);

  assert.equal(response.status, 500);
  assert.equal(await response.text(), 'Internal Server Error');
  assert.equal(loggedErrors.length, 1);
});

test('lanza un TypeError si no recibe readFile', () => {
  assert.throws(() => createStaticFileHandler({ rootDir: ROOT }), TypeError);
});

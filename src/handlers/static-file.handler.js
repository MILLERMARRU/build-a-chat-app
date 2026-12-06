import path from 'node:path';
import { contentTypeFor } from '../http/content-types.js';

// ══ Manejador HTTP de archivos estáticos ────────────────
// Sirve la interfaz del chat desde public/: "/" devuelve index.html y
// el resto de rutas se buscan dentro de la misma carpeta. Nada fuera
// de ella es accesible.

const ALLOWED_METHODS = 'GET, HEAD';

/**
 * @param {{
 *   rootDir: string,
 *   readFile: (filePath: string) => Promise<Buffer>,
 *   indexFile?: string,
 *   logger?: Pick<Console, 'error'>,
 * }} deps
 * @returns {(req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => Promise<void>}
 */
export function createStaticFileHandler({ rootDir, readFile, indexFile = 'index.html', logger = console }) {
  if (typeof readFile !== 'function') {
    throw new TypeError('createStaticFileHandler necesita una función readFile');
  }

  const root = path.resolve(rootDir);

  return async function handleRequest(req, res) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      sendText(res, 405, 'Method Not Allowed', { Allow: ALLOWED_METHODS });
      return;
    }

    const filePath = resolveFilePath(root, req.url, indexFile);
    if (!filePath) {
      sendText(res, 404, 'Not Found');
      return;
    }

    try {
      const content = await readFile(filePath);

      res.writeHead(200, {
        'Content-Type': contentTypeFor(filePath),
        'Content-Length': content.length,
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(req.method === 'HEAD' ? undefined : content);
    } catch (error) {
      if (error.code === 'ENOENT' || error.code === 'EISDIR') {
        sendText(res, 404, 'Not Found');
        return;
      }

      logger.error(`No se pudo leer ${filePath}:`, error);
      sendText(res, 500, 'Internal Server Error');
    }
  };
}

/**
 * Convierte la URL pedida en una ruta dentro de root.
 * Devuelve null si la URL está mal formada o apunta fuera de root.
 */
function resolveFilePath(root, requestUrl, indexFile) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(requestUrl, 'http://localhost').pathname);
  } catch {
    return null;
  }

  if (pathname.includes('\0')) {
    return null;
  }

  const relativePath = pathname.endsWith('/') ? `${pathname}${indexFile}` : pathname;
  const filePath = path.resolve(root, `.${relativePath}`);

  return filePath.startsWith(`${root}${path.sep}`) ? filePath : null;
}

function sendText(res, statusCode, text, headers = {}) {
  res.writeHead(statusCode, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': Buffer.byteLength(text),
    ...headers,
  });
  res.end(text);
}

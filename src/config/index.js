import { fileURLToPath } from 'node:url';

// ══ Configuración del servidor ──────────────────────────
// Valores de infraestructura. Los límites del dominio (longitud del
// nombre y del texto) viven en sus analizadores.

export const config = Object.freeze({
  // Ruta absoluta: no depende de la carpeta desde la que se arranque node
  publicDir: fileURLToPath(new URL('../../public/', import.meta.url)),
  // Tamaño máximo de un mensaje WebSocket. ws admite 100 MiB por
  // defecto; un mensaje de chat válido ocupa unos pocos KB
  maxPayloadBytes: 16 * 1024,
  // Tiempo que se espera a los clientes al cerrar antes de cortarlos
  shutdownTimeoutMs: 5000,
});

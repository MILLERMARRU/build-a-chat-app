// ══ Analizador del nombre de usuario ────────────────────
// El nombre llega en la URL de conexión: ws://host:3001?username=Ana.
// Se fija una sola vez por conexión y es la identidad que el servidor
// usa en todos los mensajes de ese cliente.

export const DEFAULT_USERNAME = 'Anonymous';
// Igual que el maxlength del campo de usuario en public/index.html
export const MAX_USERNAME_LENGTH = 20;

/**
 * @param {{ maxLength?: number, fallback?: string }} [options]
 */
export function createUsernameParser({
  maxLength = MAX_USERNAME_LENGTH,
  fallback = DEFAULT_USERNAME,
} = {}) {
  return {
    /**
     * @param {string} [requestUrl] req.url de la petición de upgrade, p. ej. "/?username=Ana"
     * @returns {string} Nombre recortado, o el valor por defecto si viene vacío
     */
    parse(requestUrl = '/') {
      const raw = new URL(requestUrl, 'http://localhost').searchParams.get('username') ?? '';
      // Array.from cuenta caracteres reales y no parte un emoji por la mitad
      const username = Array.from(raw.trim()).slice(0, maxLength).join('').trim();

      return username || fallback;
    },
  };
}

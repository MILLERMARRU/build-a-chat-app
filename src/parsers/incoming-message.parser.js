import { InvalidMessageError } from '../errors/invalid-message.error.js';

// ══ Analizador de mensajes entrantes ────────────────────
// El cliente envía JSON con la forma { username, text }. Solo se usa
// `text`: el autor es el nombre con el que se abrió la conexión, así un
// cliente no puede escribir haciéndose pasar por otro.

export const MAX_TEXT_LENGTH = 1000;

/**
 * @param {{ maxTextLength?: number }} [options]
 */
export function createIncomingMessageParser({ maxTextLength = MAX_TEXT_LENGTH } = {}) {
  return {
    /**
     * @param {string} raw Contenido del mensaje de texto recibido
     * @returns {{ text: string }}
     * @throws {InvalidMessageError}
     */
    parse(raw) {
      const data = parseJson(raw);

      if (data === null || typeof data !== 'object' || Array.isArray(data)) {
        throw new InvalidMessageError('Message must be a JSON object');
      }

      const text = typeof data.text === 'string' ? data.text.trim() : '';

      if (!text) {
        throw new InvalidMessageError('Message text is required');
      }
      if (text.length > maxTextLength) {
        throw new InvalidMessageError(`Message text must be at most ${maxTextLength} characters`);
      }

      return { text };
    },
  };
}

function parseJson(raw) {
  try {
    return JSON.parse(raw);
  } catch {
    throw new InvalidMessageError('Message must be valid JSON');
  }
}

import { chatMessage, joinedMessage, leftMessage } from '../messages/message.factory.js';

// ══ Sala de chat ────────────────────────────────────────
// Reglas del chat: quién entra, quién escribe y quién sale se anuncia a
// toda la sala. No conoce los sockets: delega el envío en el messenger.

/**
 * @param {{ messenger: { broadcast: (message: object) => void } }} deps
 */
export function createChatRoom({ messenger }) {
  if (!messenger || typeof messenger.broadcast !== 'function') {
    throw new TypeError('createChatRoom necesita un messenger con broadcast()');
  }

  return {
    /** Anuncia a todos, incluido el recién llegado, que alguien entró */
    join(username) {
      messenger.broadcast(joinedMessage(username));
    },

    /** Reenvía el mensaje a todos, incluido quien lo escribió */
    post(username, text) {
      messenger.broadcast(chatMessage(username, text));
    },

    /** Anuncia a quienes siguen conectados que alguien salió */
    leave(username) {
      messenger.broadcast(leftMessage(username));
    },
  };
}

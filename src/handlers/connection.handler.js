import { InvalidMessageError } from '../errors/invalid-message.error.js';
import { errorMessage } from '../messages/message.factory.js';

// ══ Manejador de conexiones WebSocket ───────────────────
// Traduce los eventos de cada socket (conexión, mensaje, cierre) a
// operaciones de la sala. Los mensajes inválidos solo los ve quien los
// envió; el resto de la sala no se entera.

/**
 * @param {{
 *   chatRoom: ReturnType<typeof import('../services/chat-room.service.js').createChatRoom>,
 *   messenger: ReturnType<typeof import('../transport/messenger.js').createMessenger>,
 *   usernameParser: { parse: (requestUrl?: string) => string },
 *   messageParser: { parse: (raw: string) => { text: string } },
 *   logger?: Pick<Console, 'error'>,
 * }} deps
 * @returns {(socket: import('ws').WebSocket, req: import('node:http').IncomingMessage) => void}
 */
export function createConnectionHandler({ chatRoom, messenger, usernameParser, messageParser, logger = console }) {
  return function handleConnection(socket, req) {
    const username = usernameParser.parse(req.url);

    socket.on('message', (data, isBinary) => {
      if (isBinary) {
        messenger.send(socket, errorMessage('Binary messages are not supported'));
        return;
      }

      try {
        const { text } = messageParser.parse(data.toString('utf8'));
        chatRoom.post(username, text);
      } catch (error) {
        if (error instanceof InvalidMessageError) {
          messenger.send(socket, errorMessage(error.message));
          return;
        }

        // Un fallo inesperado no debe tumbar el servidor ni a los demás clientes
        logger.error(`Error al procesar un mensaje de ${username}:`, error);
        messenger.send(socket, errorMessage('Message could not be delivered'));
      }
    });

    socket.on('close', () => chatRoom.leave(username));

    // Sin este listener, un error del socket (p. ej. un mensaje mayor que
    // maxPayload) se convertiría en una excepción no capturada
    socket.on('error', (error) => {
      logger.error(`Error en la conexión de ${username}:`, error.message);
    });

    chatRoom.join(username);
  };
}

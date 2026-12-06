import { createUsernameParser } from './parsers/username.parser.js';
import { createIncomingMessageParser } from './parsers/incoming-message.parser.js';
import { createMessenger } from './transport/messenger.js';
import { createChatRoom } from './services/chat-room.service.js';
import { createConnectionHandler } from './handlers/connection.handler.js';
import { createStaticFileHandler } from './handlers/static-file.handler.js';

// ══ Contenedor de dependencias ──────────────────────────
// Único lugar que conoce las implementaciones concretas y las conecta.
// server.js solo crea los servidores y les pasa estos manejadores.

/**
 * Manejador HTTP que sirve la interfaz del chat.
 *
 * @param {{ publicDir: string, readFile: (filePath: string) => Promise<Buffer>, logger?: Pick<Console, 'error'> }} deps
 */
export function buildRequestHandler({ publicDir, readFile, logger = console }) {
  return createStaticFileHandler({ rootDir: publicDir, readFile, logger });
}

/**
 * Manejador del evento 'connection' del WebSocketServer.
 *
 * @param {{ clients: Iterable<import('ws').WebSocket>, logger?: Pick<Console, 'error'> }} deps
 */
export function buildConnectionHandler({ clients, logger = console }) {
  const messenger = createMessenger(clients);

  return createConnectionHandler({
    chatRoom: createChatRoom({ messenger }),
    messenger,
    usernameParser: createUsernameParser(),
    messageParser: createIncomingMessageParser(),
    logger,
  });
}

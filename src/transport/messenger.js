import { WebSocket } from 'ws';

// ══ Envío de mensajes a los sockets ─────────────────────
// Serializa los mensajes y los entrega solo a conexiones abiertas: un
// socket que se está cerrando lanzaría un error al recibir datos.

/**
 * @param {Iterable<import('ws').WebSocket>} clients Normalmente wss.clients
 */
export function createMessenger(clients) {
  return {
    /**
     * Envía el mismo mensaje a todos los clientes conectados.
     *
     * @param {import('../messages/message.factory.js').OutgoingMessage} message
     */
    broadcast(message) {
      // Se serializa una vez, no una por cliente
      const payload = JSON.stringify(message);

      for (const client of clients) {
        if (client.readyState === WebSocket.OPEN) {
          client.send(payload);
        }
      }
    },

    /**
     * Envía un mensaje a un único cliente.
     *
     * @param {import('ws').WebSocket} client
     * @param {import('../messages/message.factory.js').OutgoingMessage} message
     */
    send(client, message) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify(message));
      }
    },
  };
}

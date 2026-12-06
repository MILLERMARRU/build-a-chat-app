// ══ Formato de los mensajes salientes ───────────────────
// Único lugar que define la forma de lo que el servidor envía a los
// clientes. public/script.js pinta "chat" con el nombre de usuario y
// cualquier otro tipo como texto plano.

export const MessageType = Object.freeze({
  SYSTEM: 'system',
  CHAT: 'chat',
  ERROR: 'error',
});

/**
 * @typedef {{ type: 'system' | 'error', text: string }} NoticeMessage
 * @typedef {{ type: 'chat', username: string, text: string }} ChatMessage
 * @typedef {NoticeMessage | ChatMessage} OutgoingMessage
 */

/** @returns {NoticeMessage} */
export function systemMessage(text) {
  return { type: MessageType.SYSTEM, text };
}

/** @returns {NoticeMessage} */
export function joinedMessage(username) {
  return systemMessage(`${username} joined`);
}

/** @returns {NoticeMessage} */
export function leftMessage(username) {
  return systemMessage(`${username} left`);
}

/** @returns {ChatMessage} */
export function chatMessage(username, text) {
  return { type: MessageType.CHAT, username, text };
}

/** @returns {NoticeMessage} */
export function errorMessage(text) {
  return { type: MessageType.ERROR, text };
}

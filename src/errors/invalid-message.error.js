// ══ Error de dominio: mensaje inválido ──────────────────
// Lo lanza el analizador cuando un cliente envía algo que no es un
// mensaje de chat válido. Su texto se devuelve tal cual al remitente,
// así que nunca debe incluir detalles internos.

export class InvalidMessageError extends Error {
  /**
   * @param {string} reason Motivo legible por el usuario
   */
  constructor(reason) {
    super(reason);
    this.name = 'InvalidMessageError';
  }
}

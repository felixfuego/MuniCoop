/** Mensajes de los errores de caja, comunes a cobros, cuentas y desembolsos. */
export const ERRORES_CAJA: Record<string, string> = {
  SIN_CAJA: "No tienes una caja abierta. Ábrela en «Mi caja» y vuelve a intentarlo.",
  CAJA_DE_OTRO_DIA: "Tu caja abierta es de otro día. Ciérrala en «Mi caja» y abre la de hoy.",
  EFECTIVO_INSUFICIENTE: "No hay suficiente efectivo en la caja para entregar ese monto.",
  CAJA_YA_CERRADA:
    "La caja donde se registró ya se cerró. Quien lo registró debe abrir caja, o ábrela tú, para mover el dinero.",
};

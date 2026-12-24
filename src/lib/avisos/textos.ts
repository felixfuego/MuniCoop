import { formatearFecha, formatearLempiras } from "@/lib/utils";

/** Lo que ocurrió y se le cuenta al socio. */
export type Hecho =
  | { tipo: "SOLICITUD_RECIBIDA"; monto: unknown }
  | { tipo: "PRESTAMO_APROBADO"; monto: unknown }
  | { tipo: "PRESTAMO_RECHAZADO"; monto: unknown }
  | { tipo: "PRESTAMO_ENTREGADO"; monto: unknown; enCuenta: boolean }
  | { tipo: "REFINANCIAMIENTO_APLICADO"; monto: unknown }
  | { tipo: "PAGO_RECIBIDO"; monto: unknown; recibo: number }
  | { tipo: "PAGO_ANULADO"; monto: unknown; recibo: number }
  | {
      tipo: "DEPOSITO" | "RETIRO" | "DEPOSITO_ANULADO" | "RETIRO_ANULADO";
      monto: unknown;
      cuenta: "ahorro" | "aportación";
      saldo: unknown;
    }
  | { tipo: "CUOTA_POR_VENCER" | "CUOTA_VENCIDA"; monto: unknown; numero: number; vence: Date };

function contenido(h: Hecho): { asunto: string; cuerpo: string } {
  const monto = formatearLempiras(h.monto);
  switch (h.tipo) {
    case "SOLICITUD_RECIBIDA":
      return {
        asunto: "Recibimos tu solicitud de préstamo",
        cuerpo: `Recibimos tu solicitud de préstamo por ${monto}. Te avisaremos cuando haya una respuesta.`,
      };
    case "PRESTAMO_APROBADO":
      return {
        asunto: "Tu préstamo fue aprobado",
        cuerpo: `Tu solicitud de préstamo por ${monto} fue aprobada.`,
      };
    case "PRESTAMO_RECHAZADO":
      return {
        asunto: "Respuesta a tu solicitud de préstamo",
        cuerpo: `Tu solicitud de préstamo por ${monto} no fue aprobada. Consulta el motivo en la cooperativa.`,
      };
    case "PRESTAMO_ENTREGADO":
      return {
        asunto: "Entregamos tu préstamo",
        cuerpo: `Entregamos ${monto} de tu préstamo${h.enCuenta ? " en tu cuenta de ahorro" : ""}.`,
      };
    case "REFINANCIAMIENTO_APLICADO":
      return {
        asunto: "Tu refinanciamiento está vigente",
        cuerpo: `Tu préstamo anterior quedó cerrado y su saldo de ${monto} pasó a un préstamo nuevo.`,
      };
    case "PAGO_RECIBIDO":
      return {
        asunto: `Recibimos tu pago (recibo ${h.recibo})`,
        cuerpo: `Recibimos tu pago de ${monto}. Recibo N.º ${h.recibo}.`,
      };
    case "PAGO_ANULADO":
      return {
        asunto: `Se anuló el recibo ${h.recibo}`,
        cuerpo: `Se anuló el pago de ${monto} del recibo N.º ${h.recibo}. Si tienes dudas, consulta en la cooperativa.`,
      };
    case "DEPOSITO":
    case "RETIRO": {
      const operacion = h.tipo === "DEPOSITO" ? "Depósito" : "Retiro";
      return {
        asunto: `${operacion} en tu cuenta de ${h.cuenta}`,
        cuerpo: `${operacion} de ${monto} en tu cuenta de ${h.cuenta}. Saldo: ${formatearLempiras(h.saldo)}. Si no lo reconoces, avisa a la cooperativa.`,
      };
    }
    case "DEPOSITO_ANULADO":
    case "RETIRO_ANULADO": {
      const operacion = h.tipo === "DEPOSITO_ANULADO" ? "depósito" : "retiro";
      return {
        asunto: `Se anuló un ${operacion}`,
        cuerpo: `Se anuló un ${operacion} de ${monto} en tu cuenta de ${h.cuenta}. Saldo: ${formatearLempiras(h.saldo)}.`,
      };
    }
    case "CUOTA_POR_VENCER":
      return {
        asunto: "Tu cuota está por vencer",
        cuerpo: `Tu cuota N.º ${h.numero} por ${monto} vence el ${formatearFecha(h.vence)}.`,
      };
    case "CUOTA_VENCIDA":
      return {
        asunto: "Tienes una cuota vencida",
        cuerpo: `Tu cuota N.º ${h.numero} por ${monto} venció el ${formatearFecha(h.vence)}. Ponte al día para no pagar más mora.`,
      };
  }
}

export function redactar(hecho: Hecho, para: { nombres: string; nombreApp: string }) {
  const { asunto, cuerpo } = contenido(hecho);
  return {
    asunto,
    // El formato de moneda usa espacios que no se cortan y algunos teléfonos muestran mal.
    texto: `Hola ${para.nombres}:\n\n${cuerpo}\n\n${para.nombreApp}`.replace(/[\u00a0\u202f]/g, " "),
  };
}

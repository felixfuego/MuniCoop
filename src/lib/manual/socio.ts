import type { Tema } from "./tipos";

/** Ayuda del portal. Los nombres entre «comillas» son los de la pantalla. */
export const AYUDA_SOCIO: Tema[] = [
  {
    id: "saldos",
    titulo: "Ver tus saldos y movimientos",
    pasos: [
      "En «Resumen» están tus ahorros, tu aportación y tus préstamos activos.",
      "Elige «Ver movimientos» para el detalle. Donde haya un comprobante, puedes abrirlo.",
    ],
  },
  {
    id: "estado-cuenta",
    titulo: "Descargar tu estado de cuenta",
    pasos: ["En «Resumen», junto a «Estado de cuenta», elige «PDF» o «Excel»."],
  },
  {
    id: "cuota",
    titulo: "Saber cuánto debes pagar",
    pasos: ["En «Préstamos», abre el tuyo. Verás lo vencido, la próxima cuota y su fecha."],
    notas: [
      "«Para pagarlo todo hoy» es lo que costaría terminar el préstamo hoy.",
      "Los pagos se hacen en la cooperativa. El portal no recibe dinero.",
    ],
  },
  {
    id: "recibos",
    titulo: "Ver tus recibos",
    pasos: ["Abre tu préstamo y toca el número de recibo en «Tus pagos»."],
  },
  {
    id: "solicitar",
    titulo: "Pedir un préstamo",
    pasos: [
      "En «Préstamos», elige «Solicitar préstamo».",
      "Escribe el monto, el tipo, los meses y para qué es. Verás la cuota aproximada.",
      "Elige «Enviar solicitud».",
    ],
    notas: [
      "Enviarla no garantiza la aprobación. La cooperativa puede pedirte documentos o avales.",
      "Puedes elegir «Retirar solicitud» mientras nadie la haya revisado.",
      "Solo puedes tener una solicitud en trámite.",
    ],
  },
  {
    id: "avisos",
    titulo: "Elegir cómo te avisamos",
    pasos: ["En «Perfil», ve a «Avisos», marca «Correo» o «WhatsApp» y elige «Guardar avisos»."],
  },
  {
    id: "datos",
    titulo: "Cambiar tus datos o beneficiarios",
    intro: "Se cambian en la cooperativa, con tu documento de identidad.",
  },
  {
    id: "clave",
    titulo: "Cambiar o recuperar tu contraseña",
    pasos: ["Abre el menú y elige «Cambiar contraseña»."],
    notas: [
      "Si la olvidaste, pide una nueva en la cooperativa.",
      "Después de 5 intentos fallidos, espera 15 minutos.",
    ],
    aviso: "La cooperativa nunca te pedirá tu contraseña por teléfono, correo ni WhatsApp.",
  },
];

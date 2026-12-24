import { ESTADOS_SOCIO, METODOS_INTERES } from "@/lib/estados";
import { formatearLempiras, formatearPorcentaje } from "@/lib/utils";

export const ACCIONES: Record<string, string> = {
  ABONO_CAPITAL_EXTRAORDINARIO: "Abono a capital",
  ABRIR_CAJA: "Abrió caja",
  ACTIVAR_ACCESO_PORTAL: "Activó el portal del socio",
  ACTUALIZAR_CONFIGURACION_APP: "Cambió nombre o logo",
  ACTUALIZAR_SOCIO: "Editó un socio",
  ACTUALIZAR_TIPO_PRESTAMO: "Editó un tipo de préstamo",
  ACTUALIZAR_USUARIO: "Editó un usuario",
  ANULAR_MOVIMIENTO_CAJA: "Anuló un movimiento de caja",
  AGREGAR_AVAL: "Agregó un aval",
  ANULAR_PAGO: "Anuló un pago",
  APLICAR_REFINANCIAMIENTO: "Aplicó un refinanciamiento",
  APROBAR_NIVEL_PRESTAMO: "Aprobó un préstamo",
  CAMBIAR_AVISOS_SOCIO: "Cambió los avisos del socio",
  CAMBIAR_BENEFICIARIOS: "Cambió beneficiarios",
  CAMBIAR_ESTADO_SOCIO: "Cambió el estado de un socio",
  CAMBIAR_NIVELES_APROBACION: "Cambió los niveles de aprobación",
  CAMBIAR_PASSWORD: "Cambió su contraseña",
  CAMBIAR_TASA_INTERES: "Cambió una tasa de interés",
  CANCELAR_PRESTAMO: "Canceló una solicitud",
  CERRAR_CAJA: "Cerró caja",
  COBRAR_CARGOS_REFINANCIAMIENTO: "Cobró cargos de refinanciamiento",
  COBRAR_CUOTA: "Cobró un préstamo",
  CONTEO_NO_CUADRA: "Conteo de caja que no cuadró",
  CREAR_SOCIO: "Registró un socio",
  CREAR_TIPO_PRESTAMO: "Creó un tipo de préstamo",
  CREAR_USUARIO: "Creó un usuario",
  DEPOSITO_AHORRO: "Depósito en ahorro",
  DEPOSITO_APORTACION: "Depósito en aportación",
  DESEMBOLSAR_PRESTAMO: "Entregó un préstamo",
  EGRESO_CAJA: "Egreso de caja",
  EXPORTAR_ESTADO_CUENTA: "Descargó un estado de cuenta",
  EXPORTAR_REPORTE: "Descargó un reporte",
  INGRESO_CAJA: "Ingreso a caja",
  PAGAR_INTERES_MENSUAL: "Pago mensual de interés",
  QUITAR_AVAL: "Quitó un aval",
  RECHAZAR_PRESTAMO: "Rechazó un préstamo",
  RESTABLECER_PASSWORD_USUARIO: "Restableció una contraseña",
  RETIRO_AHORRO: "Retiro de ahorro",
  RETIRO_APORTACION: "Retiro de aportación",
  REVERSAR_MOVIMIENTO_AHORRO: "Anuló un movimiento de ahorro",
  REVERSAR_MOVIMIENTO_APORTACION: "Anuló un movimiento de aportación",
  REVISAR_CAJA: "Revisó una caja",
  SOCIO_DESCARGAR_ESTADO_CUENTA: "Descargó su estado de cuenta",
  SOCIO_RETIRAR_SOLICITUD: "Retiró su solicitud de préstamo",
  SOCIO_SOLICITAR_PRESTAMO: "Pidió un préstamo en línea",
  SOLICITAR_REFINANCIAMIENTO: "Solicitó un refinanciamiento",
  TRAMITAR_SOLICITUD: "Tramitó una solicitud en línea",
  SUBIR_DOCUMENTO: "Subió un documento",
};

export const nombreAccion = (accion: string) => ACCIONES[accion] ?? accion;

const CAMPOS: Record<string, string> = {
  activo: "Activo",
  avales: "Avales",
  avisosCorreo: "Avisos por correo",
  avisosWhatsapp: "Avisos por WhatsApp",
  beneficiarios: "Beneficiarios",
  comentario: "Comentario",
  avalesRequeridos: "Avales necesarios",
  comisionDesembolso: "Comisión",
  concepto: "Concepto",
  contado: "Contado",
  cuenta: "Cuenta",
  desde: "Desde",
  diasGracia: "Días de gracia",
  diferencia: "Diferencia",
  dni: "DNI",
  emailPortal: "Correo",
  estado: "Estado",
  fallidas: "Con error",
  esperado: "Debía haber",
  fondoInicial: "Fondo",
  forma: "Forma",
  formato: "Formato",
  hasta: "Hasta",
  interesNoCobrado: "Interés no cobrado",
  mesesReducidos: "Cuotas menos",
  metodoInteres: "Método de interés",
  monto: "Monto",
  montoMaximo: "Monto máximo",
  motivo: "Motivo",
  nivel: "Nivel",
  nivelAprobacionMax: "Nivel de aprobación",
  nombre: "Nombre",
  nombreApp: "Nombre",
  nombreArchivo: "Archivo",
  nota: "Nota",
  numero: "Número",
  numeroSocio: "Socio",
  observacion: "Explicación",
  omitidas: "Sin interés que pagar",
  periodo: "Mes",
  plazoMaximoMeses: "Plazo máximo",
  porcentajeGastosAdministrativos: "Gastos administrativos",
  procesadas: "Cuentas pagadas",
  recibo: "Recibo",
  reporte: "Reporte",
  rol: "Rol",
  saldoResultante: "Saldo",
  tasaAnterior: "Tasa anterior",
  tasaInteresMensual: "Interés mensual",
  tasaMoraMensual: "Mora mensual",
  tasaNueva: "Tasa nueva",
  tipo: "Tipo",
  yaPagadas: "Ya pagadas antes",
};

const DINERO = new Set([
  "comisionDesembolso",
  "contado",
  "diferencia",
  "esperado",
  "fondoInicial",
  "interesNoCobrado",
  "monto",
  "montoMaximo",
  "saldoResultante",
]);
const PORCENTAJES = new Set([
  "porcentajeGastosAdministrativos",
  "tasaAnterior",
  "tasaInteresMensual",
  "tasaMoraMensual",
  "tasaNueva",
]);
/** Códigos guardados en el detalle, con el nombre que ve la gente. */
const VALORES: Record<string, Record<string, string>> = {
  cuenta: { AHORRO: "Ahorro", APORTACION: "Aportación" },
  forma: {
    CUENTA_AHORRO: "A la cuenta de ahorro",
    EFECTIVO: "Efectivo",
    TRANSFERENCIA: "Transferencia",
    CHEQUE: "Cheque",
  },
  estado: Object.fromEntries(
    Object.entries(ESTADOS_SOCIO).map(([codigo, { etiqueta }]) => [codigo, etiqueta]),
  ),
  metodoInteres: METODOS_INTERES,
  rol: {
    ADMIN: "Administrador",
    CAJERO: "Cajero",
    ANALISTA_CREDITO: "Analista de crédito",
    APROBADOR: "Aprobador",
    GERENCIA: "Gerencia",
  },
  tipo: {
    DNI_FRENTE: "DNI (frente)",
    DNI_REVERSO: "DNI (reverso)",
    RECIBO_LUZ: "Recibo de luz",
    RTN: "RTN",
    CONSTANCIA_TRABAJO: "Constancia de trabajo",
  },
};
/** Identificadores internos: no le dicen nada a quien lee. */
const OCULTOS = /Id$/;

/** "nivel2" -> "Nivel 2" (niveles de aprobación). */
const NIVEL = /^nivel(\d)$/;
const nombreCampo = (campo: string) => CAMPOS[campo] ?? campo.replace(NIVEL, "Nivel $1");

function texto(campo: string, valor: unknown): string {
  if (NIVEL.test(campo)) {
    // "ANALISTA_CREDITO hasta 8000"
    return String(valor).replace(/^\w+/, (rol) => VALORES.rol[rol] ?? rol);
  }
  if (typeof valor === "boolean") return valor ? "Sí" : "No";
  if (typeof valor === "object" && valor !== null && "antes" in valor && "despues" in valor) {
    const nombre = (v: unknown) => VALORES[campo]?.[String(v)] ?? (v || "(vacío)");
    return `${nombre(valor.antes)} → ${nombre(valor.despues)}`;
  }
  if (typeof valor === "object") return JSON.stringify(valor);
  if (DINERO.has(campo)) return formatearLempiras(valor);
  if (PORCENTAJES.has(campo)) return formatearPorcentaje(valor);
  return VALORES[campo]?.[String(valor)] ?? String(valor);
}

/** El detalle guardado, en una línea legible. */
export function describirDetalle(detalle: unknown): string {
  if (typeof detalle !== "object" || detalle === null || Array.isArray(detalle)) return "";
  return Object.entries(detalle)
    .filter(([campo, valor]) => valor !== null && valor !== "" && !OCULTOS.test(campo))
    .map(([campo, valor]) => `${nombreCampo(campo)}: ${texto(campo, valor)}`)
    .join(" · ");
}

/** Página donde se ve lo que la acción tocó, si existe. */
export function rutaEntidad(entidad: string, id: string): string | null {
  // Las tareas mensuales anotan el período en vez de una cuenta.
  if (/^\d{4}-/.test(id)) return null;
  const base: Record<string, string> = {
    Prestamo: "prestamos",
    Socio: "socios",
    Caja: "cajas",
    CuentaAhorro: "ahorros",
    CuentaAportacion: "aportaciones",
  };
  return base[entidad] ? `/backoffice/${base[entidad]}/${id}` : null;
}

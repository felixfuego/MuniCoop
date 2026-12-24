import type { EstadoTarea } from "@/generated/prisma/client";

export type VarianteBadge =
  | "default"
  | "secondary"
  | "destructive"
  | "success"
  | "warning"
  | "outline";

export interface InfoEstado {
  etiqueta: string;
  variante: VarianteBadge;
}

function crearResolvedor<T extends string>(mapa: Record<T, InfoEstado>) {
  return (estado: T | string): InfoEstado =>
    mapa[estado as T] ?? { etiqueta: estado, variante: "outline" };
}

export const ESTADOS_PRESTAMO: Record<string, InfoEstado> = {
  SOLICITADO: { etiqueta: "En revisión", variante: "warning" },
  EN_APROBACION: { etiqueta: "En aprobación", variante: "warning" },
  APROBADO: { etiqueta: "Aprobado", variante: "success" },
  ACTIVO: { etiqueta: "Activo", variante: "success" },
  PAGADO: { etiqueta: "Pagado", variante: "secondary" },
  REFINANCIADO: { etiqueta: "Refinanciado", variante: "outline" },
  EN_MORA: { etiqueta: "En mora", variante: "destructive" },
  RECHAZADO: { etiqueta: "Rechazado", variante: "destructive" },
  CANCELADO: { etiqueta: "Cancelado", variante: "outline" },
};
export const infoEstadoPrestamo = crearResolvedor(ESTADOS_PRESTAMO);

export const ESTADOS_CUOTA: Record<string, InfoEstado> = {
  PENDIENTE: { etiqueta: "Pendiente", variante: "warning" },
  PAGADA: { etiqueta: "Pagada", variante: "success" },
  VENCIDA: { etiqueta: "Vencida", variante: "destructive" },
  REFINANCIADA: { etiqueta: "Refinanciada", variante: "outline" },
  ELIMINADA: { etiqueta: "Ya no se cobra", variante: "outline" },
};
export const infoEstadoCuota = crearResolvedor(ESTADOS_CUOTA);

export const ESTADOS_SOCIO: Record<string, InfoEstado> = {
  ACTIVO: { etiqueta: "Activo", variante: "success" },
  INACTIVO: { etiqueta: "De baja", variante: "secondary" },
  SUSPENDIDO: { etiqueta: "Suspendido", variante: "destructive" },
};
export const infoEstadoSocio = crearResolvedor(ESTADOS_SOCIO);

export const ESTADOS_TAREA: Record<EstadoTarea, InfoEstado> = {
  EN_CURSO: { etiqueta: "En curso", variante: "secondary" },
  COMPLETADA: { etiqueta: "Al día", variante: "success" },
  FALLIDA: { etiqueta: "Con error", variante: "destructive" },
  OMITIDA: { etiqueta: "En espera", variante: "outline" },
};

export const TIPOS_MOVIMIENTO: Record<string, InfoEstado> = {
  DEPOSITO: { etiqueta: "Depósito", variante: "success" },
  RETIRO: { etiqueta: "Retiro", variante: "warning" },
  INTERES: { etiqueta: "Interés", variante: "outline" },
  REVERSO: { etiqueta: "Anulación", variante: "destructive" },
  DESEMBOLSO: { etiqueta: "Préstamo recibido", variante: "success" },
};
export const infoTipoMovimiento = crearResolvedor(TIPOS_MOVIMIENTO);

export const DECISIONES_APROBACION: Record<string, InfoEstado> = {
  APROBADO: { etiqueta: "Aprobó", variante: "success" },
  RECHAZADO: { etiqueta: "Rechazó", variante: "destructive" },
};
export const infoDecisionAprobacion = crearResolvedor(DECISIONES_APROBACION);

export const ESTADOS_USUARIO: Record<string, InfoEstado> = {
  ACTIVO: { etiqueta: "Activo", variante: "success" },
  INACTIVO: { etiqueta: "Inactivo", variante: "secondary" },
};

export const METODOS_PAGO: Record<string, string> = {
  EFECTIVO: "Efectivo",
  TRANSFERENCIA: "Transferencia",
  CHEQUE: "Cheque",
  DEDUCCION_PLANILLA: "Deducción de planilla",
};

export const FORMAS_DESEMBOLSO: Record<string, string> = {
  CUENTA_AHORRO: "A su cuenta de ahorro",
  EFECTIVO: "Efectivo de mi caja",
  TRANSFERENCIA: "Transferencia",
  CHEQUE: "Cheque",
};

/** Nombre de un solo movimiento. */
export const TIPO_MOVIMIENTO_CAJA: Record<string, string> = {
  PAGO_PRESTAMO: "Pago de préstamo",
  DEPOSITO: "Depósito",
  RETIRO: "Retiro",
  DESEMBOLSO: "Entrega de préstamo",
  INGRESO: "Ingreso a caja",
  EGRESO: "Egreso de caja",
  ANULACION: "Anulación",
};

/** Nombre del grupo, para los totales. */
export const TIPOS_MOVIMIENTO_CAJA: Record<string, string> = {
  PAGO_PRESTAMO: "Pagos de préstamos",
  DEPOSITO: "Depósitos",
  RETIRO: "Retiros",
  DESEMBOLSO: "Préstamos entregados",
  INGRESO: "Otros ingresos",
  EGRESO: "Otros egresos",
  ANULACION: "Anulaciones",
};

export const TIPOS_PAGO: Record<string, string> = {
  CUOTA_NORMAL: "Pago de cuotas",
  ABONO_CAPITAL_EXTRAORDINARIO: "Abono a capital",
  PAGO_INICIAL: "Pago inicial",
  CARGOS_REFINANCIAMIENTO: "Gastos y comisión de refinanciamiento",
};

export const METODOS_INTERES: Record<string, string> = {
  FIJO: "Fijo sobre el monto original",
  SOBRE_SALDO: "Sobre saldo (cuota nivelada)",
};

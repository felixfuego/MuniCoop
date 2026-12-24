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
  SOLICITADO: { etiqueta: "Solicitado", variante: "secondary" },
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
};
export const infoEstadoCuota = crearResolvedor(ESTADOS_CUOTA);

export const ESTADOS_SOCIO: Record<string, InfoEstado> = {
  ACTIVO: { etiqueta: "Activo", variante: "success" },
  INACTIVO: { etiqueta: "Inactivo", variante: "secondary" },
  SUSPENDIDO: { etiqueta: "Suspendido", variante: "destructive" },
};
export const infoEstadoSocio = crearResolvedor(ESTADOS_SOCIO);

export const TIPOS_MOVIMIENTO: Record<string, InfoEstado> = {
  DEPOSITO: { etiqueta: "Depósito", variante: "success" },
  RETIRO: { etiqueta: "Retiro", variante: "warning" },
  INTERES: { etiqueta: "Interés", variante: "outline" },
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

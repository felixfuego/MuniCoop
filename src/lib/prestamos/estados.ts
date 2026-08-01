import type { EstadoPrestamo } from "@/generated/prisma/client";

const TRANSICIONES: Record<EstadoPrestamo, EstadoPrestamo[]> = {
  SOLICITADO: ["EN_APROBACION", "RECHAZADO", "CANCELADO"],
  EN_APROBACION: ["EN_APROBACION", "APROBADO", "RECHAZADO", "CANCELADO"],
  APROBADO: ["ACTIVO", "CANCELADO"],
  ACTIVO: ["PAGADO", "REFINANCIADO", "EN_MORA"],
  EN_MORA: ["ACTIVO", "PAGADO", "REFINANCIADO"],
  PAGADO: [],
  REFINANCIADO: [],
  RECHAZADO: [],
  CANCELADO: [],
};

export function puedeTransicionar(actual: EstadoPrestamo, siguiente: EstadoPrestamo): boolean {
  return TRANSICIONES[actual]?.includes(siguiente) ?? false;
}

import type { Rol } from "@/generated/prisma/client";

/** Roles que autorizan la anulación de un pago o de un movimiento de cuenta. */
export function puedeAnular(rol: Rol | undefined): boolean {
  return rol === "ADMIN" || rol === "APROBADOR" || rol === "GERENCIA";
}

/** Roles que manejan dinero: cobran, reciben, entregan y abren caja. */
export function esDeCaja(rol: Rol | undefined): boolean {
  return rol === "ADMIN" || rol === "CAJERO";
}

/** Roles que ven los reportes de la cooperativa y la auditoría. */
export function puedeVerReportes(rol: Rol | undefined): boolean {
  return rol === "ADMIN" || rol === "GERENCIA";
}

/** Roles que ven las cajas de todos, las revisan y cierran una abandonada. */
export function puedeSupervisarCaja(rol: Rol | undefined): boolean {
  return rol === "ADMIN" || rol === "GERENCIA";
}

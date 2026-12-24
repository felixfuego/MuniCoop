import type { Rol } from "@/generated/prisma/client";

/** Roles que autorizan la anulación de un pago o de un movimiento de cuenta. */
export function puedeAnular(rol: Rol | undefined): boolean {
  return rol === "ADMIN" || rol === "APROBADOR" || rol === "GERENCIA";
}

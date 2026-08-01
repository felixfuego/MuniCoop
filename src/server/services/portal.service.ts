import { db } from "@/lib/db";

/**
 * Consultas del portal de socios: siempre reciben el `socioId` de la sesión
 * autenticada (nunca un id llegado del cliente), para que un socio jamás
 * pueda ver datos de otro solo cambiando un id en la URL.
 */

export async function obtenerResumenPortal(socioId: string) {
  return db.socio.findUnique({
    where: { id: socioId },
    include: {
      cuentaAhorro: true,
      cuentaAportacion: true,
      prestamos: {
        where: { estado: { in: ["ACTIVO", "EN_MORA"] } },
        orderBy: { fechaDesembolso: "desc" },
      },
    },
  });
}

export async function obtenerCuentaAhorroDelSocio(socioId: string) {
  return db.cuentaAhorro.findUnique({
    where: { socioId },
    include: { movimientos: { orderBy: { fecha: "desc" } } },
  });
}

export async function obtenerCuentaAportacionDelSocio(socioId: string) {
  return db.cuentaAportacion.findUnique({
    where: { socioId },
    include: { movimientos: { orderBy: { fecha: "desc" } } },
  });
}

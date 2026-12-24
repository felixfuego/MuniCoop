import { db } from "@/lib/db";
import { obtenerComprobante } from "@/server/services/caja.service";
import { obtenerRecibo } from "@/server/services/cobro.service";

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

const MOVIMIENTOS = {
  movimientos: {
    orderBy: { fecha: "desc" },
    include: { reversadoPor: { select: { id: true } }, movimientoCaja: { select: { id: true } } },
  },
} as const;

export async function obtenerCuentaAhorroDelSocio(socioId: string) {
  return db.cuentaAhorro.findUnique({
    where: { socioId },
    include: MOVIMIENTOS,
  });
}

export async function obtenerCuentaAportacionDelSocio(socioId: string) {
  return db.cuentaAportacion.findUnique({
    where: { socioId },
    include: MOVIMIENTOS,
  });
}

export async function obtenerReciboDelSocio(pagoId: string, socioId: string) {
  const propio = await db.pago.count({ where: { id: pagoId, prestamo: { socioId } } });
  return propio ? obtenerRecibo(pagoId) : null;
}

export async function obtenerComprobanteDelSocio(movimientoId: string, socioId: string) {
  const propio = await db.movimientoCaja.count({
    where: {
      id: movimientoId,
      OR: [
        { movimientoAhorro: { cuentaAhorro: { socioId } } },
        { movimientoAportacion: { cuentaAportacion: { socioId } } },
        { prestamo: { socioId } },
      ],
    },
  });
  return propio ? obtenerComprobante(movimientoId) : null;
}

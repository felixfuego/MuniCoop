import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { CUOTA_SIN_PAGAR } from "@/server/services/cuotas";

export async function obtenerResumenDashboard() {
  const [totalSocios, prestamosActivos, prestamosEnAprobacion, solicitudesEnLinea, ahorros, aportaciones, capital] =
    await Promise.all([
      db.socio.count({ where: { estado: "ACTIVO" } }),
      db.prestamo.count({ where: { estado: { in: ["ACTIVO", "EN_MORA"] } } }),
      db.prestamo.count({ where: { estado: "EN_APROBACION" } }),
      db.prestamo.count({ where: { estado: "SOLICITADO" } }),
      db.cuentaAhorro.aggregate({ _sum: { saldo: true } }),
      db.cuentaAportacion.aggregate({ _sum: { saldo: true } }),
      db.cuotaAmortizacion.aggregate({
        where: {
          estado: { in: CUOTA_SIN_PAGAR },
          prestamo: { estado: { in: ["ACTIVO", "EN_MORA"] } },
        },
        _sum: { abonoCapital: true, capitalPagado: true },
      }),
    ]);

  return {
    totalSocios,
    prestamosActivos,
    /** Capital que los socios todavía deben, sin intereses. */
    carteraActiva: (capital._sum.abonoCapital ?? new Prisma.Decimal(0)).minus(
      capital._sum.capitalPagado ?? 0,
    ),
    prestamosEnAprobacion,
    solicitudesEnLinea,
    totalAhorros: ahorros._sum.saldo ?? new Prisma.Decimal(0),
    totalAportaciones: aportaciones._sum.saldo ?? new Prisma.Decimal(0),
  };
}

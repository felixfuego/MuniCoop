import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";

export async function obtenerResumenDashboard() {
  const [totalSocios, prestamosActivos, prestamosEnAprobacion, ahorros, aportaciones] =
    await Promise.all([
      db.socio.count({ where: { estado: "ACTIVO" } }),
      db.prestamo.findMany({
        where: { estado: "ACTIVO" },
        select: { montoSolicitado: true },
      }),
      db.prestamo.count({ where: { estado: "EN_APROBACION" } }),
      db.cuentaAhorro.aggregate({ _sum: { saldo: true } }),
      db.cuentaAportacion.aggregate({ _sum: { saldo: true } }),
    ]);

  const carteraActiva = prestamosActivos.reduce(
    (acc, p) => acc.plus(p.montoSolicitado),
    new Prisma.Decimal(0),
  );

  return {
    totalSocios,
    prestamosActivos: prestamosActivos.length,
    carteraActiva,
    prestamosEnAprobacion,
    totalAhorros: ahorros._sum.saldo ?? new Prisma.Decimal(0),
    totalAportaciones: aportaciones._sum.saldo ?? new Prisma.Decimal(0),
  };
}

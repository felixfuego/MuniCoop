import { db } from "@/lib/db";

export async function obtenerEstadoCuentaSocio(socioId: string) {
  return db.socio.findUnique({
    where: { id: socioId },
    include: {
      cuentaAhorro: {
        include: { movimientos: { orderBy: { fecha: "asc" } } },
      },
      cuentaAportacion: {
        include: { movimientos: { orderBy: { fecha: "asc" } } },
      },
      prestamos: {
        include: { cuotas: { orderBy: { numeroCuota: "asc" } } },
        orderBy: { createdAt: "desc" },
      },
    },
  });
}

export type EstadoCuentaSocio = NonNullable<
  Awaited<ReturnType<typeof obtenerEstadoCuentaSocio>>
>;

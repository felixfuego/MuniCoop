import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";

type Cliente = typeof db | Prisma.TransactionClient;

export async function obtenerNivelesVigentes(cliente: Cliente = db) {
  const ahora = new Date();
  return cliente.configuracionNivelesAprobacion.findMany({
    where: {
      vigenteDesde: { lte: ahora },
      OR: [{ vigenteHasta: null }, { vigenteHasta: { gte: ahora } }],
    },
    orderBy: [{ nivel: "asc" }, { vigenteDesde: "desc" }],
  });
}

/** Niveles que debe pasar un préstamo de este monto, del primero al último. */
export async function obtenerNivelesRequeridos(monto: Prisma.Decimal, cliente: Cliente = db) {
  const configs = await obtenerNivelesVigentes(cliente);

  if (configs.length === 0) {
    throw new Error("SIN_NIVELES_CONFIGURADOS");
  }

  const nivelDestino =
    configs.find(
      (c) =>
        monto.greaterThanOrEqualTo(c.montoMinimo) &&
        (c.montoMaximo === null || monto.lessThanOrEqualTo(c.montoMaximo)),
    ) ?? configs[configs.length - 1];

  return configs.filter((c) => c.nivel <= nivelDestino.nivel);
}

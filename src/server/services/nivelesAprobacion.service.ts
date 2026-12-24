import { db } from "@/lib/db";
import { Prisma, type Rol } from "@/generated/prisma/client";
import { registrarAuditoria } from "@/server/services/audit.service";

type Cliente = typeof db | Prisma.TransactionClient;

/** Niveles que regían en una fecha. Una solicitud sigue los del día en que se presentó. */
export async function obtenerNivelesVigentes(cliente: Cliente = db, fecha = new Date()) {
  return cliente.configuracionNivelesAprobacion.findMany({
    where: {
      vigenteDesde: { lte: fecha },
      OR: [{ vigenteHasta: null }, { vigenteHasta: { gt: fecha } }],
    },
    orderBy: [{ nivel: "asc" }, { vigenteDesde: "desc" }],
  });
}

/** Niveles que debe pasar un préstamo de este monto, del primero al último. */
export async function obtenerNivelesRequeridos(
  monto: Prisma.Decimal,
  cliente: Cliente = db,
  fecha = new Date(),
) {
  const configs = await obtenerNivelesVigentes(cliente, fecha);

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

export interface NivelInput {
  rolRequerido: Rol;
  /** Hasta qué monto alcanza este nivel; el último no tiene tope. */
  montoMaximo: number | null;
}

/** Reemplaza los niveles. Los anteriores se conservan para las solicitudes en trámite. */
export async function guardarNiveles(niveles: NivelInput[], usuarioId: string) {
  const topes = niveles.map((n) => n.montoMaximo);
  const ordenados = topes.every((tope, i) =>
    i === topes.length - 1
      ? tope === null
      : tope !== null && tope > 0 && (i === 0 || tope > topes[i - 1]!),
  );
  if (niveles.length < 1 || niveles.length > 3 || !ordenados) throw new Error("TOPES_INVALIDOS");

  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('municoop:niveles'))`;
    const ahora = new Date();
    await tx.configuracionNivelesAprobacion.updateMany({
      where: { vigenteHasta: null },
      data: { vigenteHasta: ahora },
    });
    await tx.configuracionNivelesAprobacion.createMany({
      data: niveles.map((n, i) => ({
        nivel: i + 1,
        rolRequerido: n.rolRequerido,
        montoMinimo: i === 0 ? 0 : new Prisma.Decimal(topes[i - 1]!).plus("0.01"),
        montoMaximo: n.montoMaximo,
        vigenteDesde: ahora,
      })),
    });
    await registrarAuditoria(tx, {
      usuarioId,
      accion: "CAMBIAR_NIVELES_APROBACION",
      entidad: "ConfiguracionNivelesAprobacion",
      entidadId: ahora.toISOString(),
      detalle: Object.fromEntries(
        niveles.map((n, i) => [`nivel${i + 1}`, `${n.rolRequerido} hasta ${n.montoMaximo ?? "sin tope"}`]),
      ),
    });
  });
}

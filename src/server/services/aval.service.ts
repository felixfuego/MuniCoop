import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { registrarAuditoria } from "@/server/services/audit.service";
import { bloquearPrestamo } from "@/server/services/cuotas";
import { exigirSocioActivo } from "@/server/services/socio.service";

/** Los avales se cambian solo antes de la primera firma: quien aprueba lo hace contando con ellos. */
export function avalesAbiertos(prestamo: { estado: string; aprobaciones: unknown[] }): boolean {
  return (
    prestamo.estado === "SOLICITADO" ||
    (prestamo.estado === "EN_APROBACION" && prestamo.aprobaciones.length === 0)
  );
}

async function abrirParaCambiar(tx: Prisma.TransactionClient, prestamoId: string) {
  await bloquearPrestamo(tx, prestamoId);
  const prestamo = await tx.prestamo.findUniqueOrThrow({
    where: { id: prestamoId },
    include: { aprobaciones: { select: { id: true } }, socio: { select: { dni: true } } },
  });
  if (!avalesAbiertos(prestamo)) throw new Error("AVALES_CERRADOS");
  return prestamo;
}

/** Si el DNI es de un socio, se enlaza y se usan sus datos registrados. */
export async function agregarAval(
  args: { prestamoId: string; dni: string; nombre: string; telefono: string },
  usuarioId: string,
) {
  return db.$transaction(async (tx) => {
    const prestamo = await abrirParaCambiar(tx, args.prestamoId);
    if (prestamo.socio.dni === args.dni) throw new Error("AVAL_ES_TITULAR");
    if (await tx.aval.findFirst({ where: { prestamoId: prestamo.id, dni: args.dni } })) {
      throw new Error("AVAL_REPETIDO");
    }

    const socio = await tx.socio.findUnique({ where: { dni: args.dni } });
    if (socio) await exigirSocioActivo(tx, socio.id);
    const nombre = socio ? `${socio.nombres} ${socio.apellidos}` : args.nombre;
    const telefono = socio?.telefonoNumero ?? args.telefono;
    if (!nombre || !telefono) throw new Error("AVAL_INCOMPLETO");

    const aval = await tx.aval.create({
      data: { prestamoId: prestamo.id, dni: args.dni, nombre, telefono, socioId: socio?.id },
    });
    await registrarAuditoria(tx, {
      usuarioId,
      accion: "AGREGAR_AVAL",
      entidad: "Prestamo",
      entidadId: prestamo.id,
      detalle: { nombre, dni: args.dni },
    });
    return aval;
  });
}

export async function quitarAval(args: { avalId: string; usuarioId: string }) {
  const { prestamoId } = await db.aval.findUniqueOrThrow({ where: { id: args.avalId } });
  return db.$transaction(async (tx) => {
    await abrirParaCambiar(tx, prestamoId);
    const aval = await tx.aval.delete({ where: { id: args.avalId } });
    await registrarAuditoria(tx, {
      usuarioId: args.usuarioId,
      accion: "QUITAR_AVAL",
      entidad: "Prestamo",
      entidadId: prestamoId,
      detalle: { nombre: aval.nombre, dni: aval.dni },
    });
  });
}

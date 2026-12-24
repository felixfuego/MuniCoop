import { db } from "@/lib/db";
import type { EstadoPrestamo, Prisma } from "@/generated/prisma/client";
import { diaHonduras, rangoDia } from "@/lib/fechas";
import { registrarAuditoria } from "@/server/services/audit.service";
import { encolarAviso, transaccionConAvisos } from "@/server/services/avisos.service";
import { bloquearPrestamo } from "@/server/services/cuotas";
import { crearSolicitud, type CrearSolicitudPrestamoInput } from "@/server/services/prestamo.service";
import { exigirSocioActivo } from "@/server/services/socio.service";

const EN_TRAMITE: EstadoPrestamo[] = ["SOLICITADO", "EN_APROBACION", "APROBADO"];
const MAX_POR_DIA = 3;

/** Si el socio ya tiene un préstamo nuevo en trámite, no puede pedir otro en línea. */
export async function tieneSolicitudEnTramite(
  socioId: string,
  cliente: typeof db | Prisma.TransactionClient = db,
) {
  const abiertas = await cliente.prestamo.count({
    where: { socioId, prestamoOrigenId: null, estado: { in: EN_TRAMITE } },
  });
  return abiertas > 0;
}

/** Solicitud hecha por el socio en el portal. Espera a que un analista la tramite. */
export async function solicitarEnLinea(input: CrearSolicitudPrestamoInput & { destino: string }) {
  const { destino, ...solicitud } = input;
  return transaccionConAvisos(async (tx) => {
    // Bloquea al socio: dos envíos simultáneos crearían dos solicitudes.
    await exigirSocioActivo(tx, input.socioId);
    if (await tieneSolicitudEnTramite(input.socioId, tx)) throw new Error("YA_TIENE_SOLICITUD");
    const hoy = await tx.prestamo.count({
      where: {
        socioId: input.socioId,
        enLinea: true,
        fechaSolicitud: { gte: rangoDia(diaHonduras(new Date())).desde },
      },
    });
    if (hoy >= MAX_POR_DIA) throw new Error("DEMASIADAS_SOLICITUDES");

    const prestamo = await crearSolicitud(tx, solicitud, {
      enLinea: true,
      estado: "SOLICITADO",
      destino,
    });
    await registrarAuditoria(tx, {
      accion: "SOCIO_SOLICITAR_PRESTAMO",
      entidad: "Prestamo",
      entidadId: prestamo.id,
      detalle: { monto: prestamo.montoSolicitado.toString() },
    });
    await encolarAviso(tx, {
      socioId: input.socioId,
      sobre: prestamo.id,
      hecho: { tipo: "SOLICITUD_RECIBIDA", monto: prestamo.montoSolicitado },
    });
    return prestamo;
  });
}

/** El socio desiste antes de que alguien la revise. */
export async function retirarSolicitud(prestamoId: string, socioId: string) {
  return db.$transaction(async (tx) => {
    await bloquearPrestamo(tx, prestamoId);
    const prestamo = await tx.prestamo.findUnique({ where: { id: prestamoId } });
    if (prestamo?.socioId !== socioId) throw new Error("NO_ENCONTRADO");
    if (prestamo.estado !== "SOLICITADO") throw new Error("ESTADO_INVALIDO");
    await registrarAuditoria(tx, {
      accion: "SOCIO_RETIRAR_SOLICITUD",
      entidad: "Prestamo",
      entidadId: prestamo.id,
    });
    await tx.prestamo.update({ where: { id: prestamo.id }, data: { estado: "CANCELADO" } });
  });
}

/**
 * Tramitar la pasa a aprobación y quien lo hace cuenta como solicitante: ya no
 * puede aprobarla ni entregar el dinero.
 */
export async function revisarSolicitud(args: {
  prestamoId: string;
  usuarioId: string;
  decision: "TRAMITAR" | "RECHAZAR";
  motivo?: string;
}) {
  return transaccionConAvisos(async (tx) => {
    await bloquearPrestamo(tx, args.prestamoId);
    const prestamo = await tx.prestamo.findUniqueOrThrow({ where: { id: args.prestamoId } });
    if (prestamo.estado !== "SOLICITADO") throw new Error("ESTADO_INVALIDO");
    const tramitar = args.decision === "TRAMITAR";
    if (tramitar) await exigirSocioActivo(tx, prestamo.socioId);

    await registrarAuditoria(tx, {
      usuarioId: args.usuarioId,
      accion: tramitar ? "TRAMITAR_SOLICITUD" : "RECHAZAR_PRESTAMO",
      entidad: "Prestamo",
      entidadId: prestamo.id,
      ...(args.motivo && { detalle: { motivo: args.motivo } }),
    });
    if (!tramitar) {
      await encolarAviso(tx, {
        socioId: prestamo.socioId,
        sobre: prestamo.id,
        hecho: { tipo: "PRESTAMO_RECHAZADO", monto: prestamo.montoSolicitado },
      });
    }
    return tx.prestamo.update({
      where: { id: prestamo.id },
      data: tramitar
        ? { estado: "EN_APROBACION", solicitadoPorId: args.usuarioId }
        : { estado: "RECHAZADO" },
    });
  });
}

export async function listarSolicitudesPorRevisar() {
  return db.prestamo.findMany({
    where: { estado: "SOLICITADO" },
    include: {
      socio: { select: { nombres: true, apellidos: true, numeroSocio: true } },
      tipoPrestamo: { select: { nombre: true } },
    },
    orderBy: { fechaSolicitud: "asc" },
  });
}

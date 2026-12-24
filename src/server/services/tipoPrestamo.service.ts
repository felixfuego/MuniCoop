import { db } from "@/lib/db";
import type { MetodoInteres, Prisma, TipoPrestamo } from "@/generated/prisma/client";
import { registrarAuditoria } from "@/server/services/audit.service";

export interface TipoPrestamoInput {
  nombre: string;
  metodoInteres: MetodoInteres;
  tasaInteresMensual: number;
  plazoMaximoMeses: number;
  montoMaximo: number | null;
  porcentajeGastosAdministrativos: number;
  comisionDesembolso: number;
  tasaMoraMensual: number;
  diasGracia: number;
  avalesRequeridos: number;
  activo: boolean;
}

export async function listarTiposPrestamo(filtro?: { soloActivos: boolean }) {
  return db.tipoPrestamo.findMany({
    where: filtro?.soloActivos ? { activo: true } : undefined,
    orderBy: { nombre: "asc" },
  });
}

export async function obtenerTipoPrestamo(id: string) {
  return db.tipoPrestamo.findUnique({ where: { id } });
}

export async function guardarTipoPrestamo(
  id: string | null,
  input: TipoPrestamoInput,
  usuarioId: string,
) {
  return db.$transaction(async (tx) => {
    const tipo = id
      ? await tx.tipoPrestamo.update({ where: { id }, data: input })
      : await tx.tipoPrestamo.create({ data: input });
    await registrarAuditoria(tx, {
      usuarioId,
      accion: id ? "ACTUALIZAR_TIPO_PRESTAMO" : "CREAR_TIPO_PRESTAMO",
      entidad: "TipoPrestamo",
      entidadId: tipo.id,
      detalle: { ...input },
    });
    return tipo;
  });
}

/** Lo que necesita el formulario de solicitud, sin los Decimal que no viajan al navegador. */
export function aOpcionTipo(t: TipoPrestamo) {
  return {
    id: t.id,
    nombre: t.nombre,
    metodoInteres: t.metodoInteres,
    tasaInteresMensual: Number(t.tasaInteresMensual),
    plazoMaximoMeses: t.plazoMaximoMeses,
    tasaMoraMensual: Number(t.tasaMoraMensual),
    diasGracia: t.diasGracia,
    avalesRequeridos: t.avalesRequeridos,
  };
}

/** Condiciones que se copian al préstamo nuevo desde el tipo elegido. */
export async function condicionesDeTipo(
  tx: Prisma.TransactionClient,
  args: { tipoPrestamoId: string; mesesAPagar: number },
) {
  const tipo = await tx.tipoPrestamo.findUnique({ where: { id: args.tipoPrestamoId } });
  if (!tipo?.activo) throw new Error("TIPO_NO_DISPONIBLE");
  if (args.mesesAPagar > tipo.plazoMaximoMeses) throw new Error("PLAZO_EXCEDE_MAXIMO");

  return {
    tipo,
    datos: {
      tipoPrestamoId: tipo.id,
      metodoInteres: tipo.metodoInteres,
      tasaInteresMensual: tipo.tasaInteresMensual,
      tasaInteresAnual: tipo.tasaInteresMensual.times(12),
      tasaMoraMensual: tipo.tasaMoraMensual,
      diasGracia: tipo.diasGracia,
      avalesRequeridos: tipo.avalesRequeridos,
      porcentajeGastosAdministrativos: tipo.porcentajeGastosAdministrativos,
      comisionDesembolso: tipo.comisionDesembolso,
      mesesAPagar: args.mesesAPagar,
      plazoAnios: Math.ceil(args.mesesAPagar / 12),
    },
  };
}

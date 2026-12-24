import { db } from "@/lib/db";
import {
  Prisma,
  type MetodoPago,
  type Rol,
  type TipoMovimientoCaja,
} from "@/generated/prisma/client";
import { puedeSupervisarCaja } from "@/lib/auth/permisos";
import { resumirCaja, totalConteo, type Conteo } from "@/lib/caja/engine";
import { diaHonduras, rangoDia } from "@/lib/fechas";
import { registrarAuditoria } from "@/server/services/audit.service";

type Tx = Prisma.TransactionClient;

/**
 * Bloqueos: la caja se toma siempre al final, después del préstamo o la cuenta,
 * para que dos operaciones no se esperen entre sí.
 */
async function bloquearCajaAbiertaDe(tx: Tx, usuarioId: string) {
  await tx.$queryRaw`SELECT id FROM cajas WHERE "abiertaPorId" = ${usuarioId} FOR UPDATE`;
  return tx.caja.findUnique({ where: { abiertaPorId: usuarioId } });
}

async function bloquearCaja(tx: Tx, cajaId: string) {
  await tx.$queryRaw`SELECT id FROM cajas WHERE id = ${cajaId} FOR UPDATE`;
  return tx.caja.findUniqueOrThrow({ where: { id: cajaId } });
}

async function resumenDe(tx: Tx, caja: { id: string; fondoInicial: Prisma.Decimal }) {
  const movimientos = await tx.movimientoCaja.findMany({
    where: { cajaId: caja.id },
    select: { tipo: true, metodoPago: true, monto: true },
  });
  return resumirCaja(caja.fondoInicial, movimientos);
}

async function comprobarEfectivo(
  tx: Tx,
  caja: { id: string; fondoInicial: Prisma.Decimal },
  metodoPago: MetodoPago,
  monto: Prisma.Decimal,
) {
  if (metodoPago !== "EFECTIVO" || !monto.isNegative()) return;
  const { efectivoEsperado } = await resumenDe(tx, caja);
  if (efectivoEsperado.plus(monto.toString()).isNegative()) {
    throw new Error("EFECTIVO_INSUFICIENTE");
  }
}

/**
 * Anota en la caja abierta de quien opera el dinero que entra (positivo) o sale
 * (negativo). Sin caja abierta de hoy, la operación completa se rechaza.
 */
export async function registrarEnCaja(
  tx: Tx,
  args: {
    usuarioId: string;
    tipo: Exclude<TipoMovimientoCaja, "ANULACION">;
    metodoPago: MetodoPago;
    monto: Prisma.Decimal;
    concepto: string;
    pagoId?: string;
    movimientoAhorroId?: string;
    movimientoAportacionId?: string;
    prestamoId?: string;
  },
) {
  const { usuarioId, ...datos } = args;
  const caja = await bloquearCajaAbiertaDe(tx, usuarioId);
  if (!caja) throw new Error("SIN_CAJA");
  if (diaHonduras(caja.abiertaEn) !== diaHonduras(new Date())) throw new Error("CAJA_DE_OTRO_DIA");
  await comprobarEfectivo(tx, caja, args.metodoPago, args.monto);

  return tx.movimientoCaja.create({
    data: { ...datos, cajaId: caja.id, registradoPorId: usuarioId },
  });
}

/**
 * Deshace en caja un pago o movimiento anulado. El dinero sale de la caja donde
 * entró; si ya se cerró, de la que tenga abierta quien lo registró o, si no,
 * quien autoriza. Un cierre nunca se altera.
 */
export async function reversarEnCaja(
  tx: Tx,
  args: {
    original:
      | { pagoId: string }
      | { movimientoAhorroId: string }
      | { movimientoAportacionId: string }
      | { id: string };
    usuarioId: string;
    motivo: string;
  },
) {
  const original = await tx.movimientoCaja.findUnique({ where: args.original });
  // Anterior al control de caja: no hay nada que deshacer.
  if (!original) return null;

  let caja: Awaited<ReturnType<typeof bloquearCajaAbiertaDe>> = await bloquearCaja(
    tx,
    original.cajaId,
  );
  if (caja.estado !== "ABIERTA") {
    caja =
      (await bloquearCajaAbiertaDe(tx, original.registradoPorId)) ??
      (await bloquearCajaAbiertaDe(tx, args.usuarioId));
  }
  if (!caja) throw new Error("CAJA_YA_CERRADA");

  const monto = original.monto.negated();
  await comprobarEfectivo(tx, caja, original.metodoPago, monto);
  return tx.movimientoCaja.create({
    data: {
      cajaId: caja.id,
      tipo: "ANULACION",
      metodoPago: original.metodoPago,
      monto,
      concepto: `Anula ${original.numero}: ${args.motivo}`,
      registradoPorId: args.usuarioId,
      reversaAId: original.id,
    },
  });
}

/** "Socio 000001 Nombre Apellido", para el concepto de los movimientos. */
export async function etiquetaSocio(tx: Tx, socioId: string): Promise<string> {
  const s = await tx.socio.findUniqueOrThrow({
    where: { id: socioId },
    select: { numeroSocio: true, nombres: true, apellidos: true },
  });
  return `Socio ${s.numeroSocio} ${s.nombres} ${s.apellidos}`;
}

export async function abrirCaja(args: { cajeroId: string; fondoInicial: number }) {
  return db.$transaction(async (tx) => {
    const caja = await tx.caja
      .create({
        data: {
          cajeroId: args.cajeroId,
          abiertaPorId: args.cajeroId,
          fondoInicial: args.fondoInicial,
        },
      })
      .catch((error: unknown) => {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
          throw new Error("YA_TIENE_CAJA");
        }
        throw error;
      });
    await registrarAuditoria(tx, {
      usuarioId: args.cajeroId,
      accion: "ABRIR_CAJA",
      entidad: "Caja",
      entidadId: caja.id,
      detalle: { numero: caja.numero, fondoInicial: caja.fondoInicial.toString() },
    });
    return caja;
  });
}

/** Efectivo que entra o sale sin ser de un socio: cambio, gastos, envíos al banco. */
export async function registrarMovimientoManual(args: {
  usuarioId: string;
  tipo: "INGRESO" | "EGRESO";
  monto: number;
  concepto: string;
}) {
  return db.$transaction(async (tx) => {
    const monto = new Prisma.Decimal(args.monto);
    const movimiento = await registrarEnCaja(tx, {
      usuarioId: args.usuarioId,
      tipo: args.tipo,
      metodoPago: "EFECTIVO",
      monto: args.tipo === "EGRESO" ? monto.negated() : monto,
      concepto: args.concepto,
    });
    await registrarAuditoria(tx, {
      usuarioId: args.usuarioId,
      accion: `${args.tipo}_CAJA`,
      entidad: "Caja",
      entidadId: movimiento.cajaId,
      detalle: { numero: movimiento.numero, monto: monto.toString(), concepto: args.concepto },
    });
    return movimiento;
  });
}

/** Solo ingresos y egresos: lo demás se anula desde el préstamo o la cuenta. */
export async function anularMovimientoManual(args: {
  movimientoId: string;
  usuarioId: string;
  motivo: string;
}) {
  return db.$transaction(async (tx) => {
    const { cajaId } = await tx.movimientoCaja.findUniqueOrThrow({
      where: { id: args.movimientoId },
      select: { cajaId: true },
    });
    const caja = await bloquearCaja(tx, cajaId);
    if (caja.estado !== "ABIERTA") throw new Error("CAJA_CERRADA");

    const original = await tx.movimientoCaja.findUniqueOrThrow({
      where: { id: args.movimientoId },
      include: { reversadoPor: { select: { id: true } } },
    });
    if (original.tipo !== "INGRESO" && original.tipo !== "EGRESO") throw new Error("NO_REVERSABLE");
    if (original.reversadoPor) throw new Error("YA_ANULADO");
    if (original.registradoPorId === args.usuarioId) throw new Error("MISMA_PERSONA");

    const reverso = await reversarEnCaja(tx, { ...args, original: { id: original.id } });
    await registrarAuditoria(tx, {
      usuarioId: args.usuarioId,
      accion: "ANULAR_MOVIMIENTO_CAJA",
      entidad: "Caja",
      entidadId: cajaId,
      detalle: { numero: original.numero, monto: original.monto.toString(), motivo: args.motivo },
    });
    return reverso;
  });
}

/**
 * Cierra la caja con el efectivo contado. Si no cuadra y no hay explicación, no
 * cierra y devuelve la diferencia; ese primer conteo queda en la auditoría.
 */
export async function cerrarCaja(args: {
  cajaId: string;
  usuario: { id: string; rol: Rol };
  conteo: Conteo;
  observacion?: string;
}) {
  return db.$transaction(async (tx) => {
    const caja = await bloquearCaja(tx, args.cajaId);
    if (caja.cajeroId !== args.usuario.id && !puedeSupervisarCaja(args.usuario.rol)) {
      throw new Error("SIN_AUTORIZACION");
    }
    if (caja.estado !== "ABIERTA") throw new Error("CAJA_CERRADA");

    const esperado = new Prisma.Decimal(
      (await resumenDe(tx, caja)).efectivoEsperado.toFixed(2),
    );
    const contado = new Prisma.Decimal(totalConteo(args.conteo).toFixed(2));
    const diferencia = contado.minus(esperado);
    const cerrada = diferencia.isZero() || Boolean(args.observacion);

    await registrarAuditoria(tx, {
      usuarioId: args.usuario.id,
      accion: cerrada ? "CERRAR_CAJA" : "CONTEO_NO_CUADRA",
      entidad: "Caja",
      entidadId: caja.id,
      detalle: {
        numero: caja.numero,
        esperado: esperado.toString(),
        contado: contado.toString(),
        diferencia: diferencia.toString(),
        ...(args.observacion && { observacion: args.observacion }),
      },
    });
    if (cerrada) {
      await tx.caja.update({
        where: { id: caja.id },
        data: {
          estado: "CERRADA",
          abiertaPorId: null,
          cerradaEn: new Date(),
          cerradaPorId: args.usuario.id,
          efectivoEsperado: esperado,
          efectivoContado: contado,
          diferencia,
          conteo: args.conteo,
          observacion: args.observacion || null,
        },
      });
    }
    return { cerrada, numero: caja.numero, diferencia };
  });
}

/** Visto bueno de un supervisor que no abrió ni cerró esa caja. */
export async function revisarCaja(args: { cajaId: string; usuarioId: string; nota?: string }) {
  return db.$transaction(async (tx) => {
    const caja = await bloquearCaja(tx, args.cajaId);
    if (caja.estado !== "CERRADA") throw new Error("CAJA_ABIERTA");
    if (caja.revisadaEn) throw new Error("YA_REVISADA");
    if (caja.cajeroId === args.usuarioId || caja.cerradaPorId === args.usuarioId) {
      throw new Error("MISMA_PERSONA");
    }
    await registrarAuditoria(tx, {
      usuarioId: args.usuarioId,
      accion: "REVISAR_CAJA",
      entidad: "Caja",
      entidadId: caja.id,
      detalle: { numero: caja.numero, ...(args.nota && { nota: args.nota }) },
    });
    return tx.caja.update({
      where: { id: caja.id },
      data: {
        revisadaEn: new Date(),
        revisadaPorId: args.usuarioId,
        notaRevision: args.nota || null,
      },
    });
  });
}

export type SituacionCaja = "ABIERTA" | "SIN_CAJA" | "DE_OTRO_DIA";

/** Si la persona puede mover dinero ahora mismo. */
export async function situacionCaja(usuarioId: string): Promise<SituacionCaja> {
  const caja = await db.caja.findUnique({ where: { abiertaPorId: usuarioId } });
  if (!caja) return "SIN_CAJA";
  return diaHonduras(caja.abiertaEn) === diaHonduras(new Date()) ? "ABIERTA" : "DE_OTRO_DIA";
}

const PERSONA = { select: { id: true, nombre: true, apellido: true } } as const;

const DETALLE_CAJA = {
  cajero: PERSONA,
  cerradaPor: PERSONA,
  revisadaPor: PERSONA,
  movimientos: {
    orderBy: { numero: "desc" },
    include: { reversadoPor: { select: { id: true } } },
  },
} as const satisfies Prisma.CajaInclude;

export async function obtenerCajaAbierta(usuarioId: string) {
  return db.caja.findUnique({ where: { abiertaPorId: usuarioId }, include: DETALLE_CAJA });
}

export async function obtenerCaja(cajaId: string) {
  return db.caja.findUnique({ where: { id: cajaId }, include: DETALLE_CAJA });
}

export async function listarUltimasCajasDe(cajeroId: string) {
  return db.caja.findMany({
    where: { cajeroId, estado: "CERRADA" },
    orderBy: { numero: "desc" },
    take: 10,
    include: { cajero: PERSONA },
  });
}

/** Cierre del día: cada caja, los totales de todas y las que quedaron abiertas de otros días. */
export async function obtenerCierreDelDia(dia: string) {
  const { desde, hasta } = rangoDia(dia);
  const [cajas, atrasadas] = await Promise.all([
    db.caja.findMany({
      where: { abiertaEn: { gte: desde, lt: hasta } },
      orderBy: { numero: "asc" },
      include: {
        cajero: PERSONA,
        movimientos: { select: { tipo: true, metodoPago: true, monto: true } },
      },
    }),
    db.caja.findMany({
      where: { estado: "ABIERTA", abiertaEn: { lt: desde } },
      orderBy: { numero: "asc" },
      include: { cajero: PERSONA },
    }),
  ]);
  const cero = new Prisma.Decimal(0);
  const fondos = cajas.reduce((t, c) => t.plus(c.fondoInicial), cero);

  return {
    cajas: cajas.map(({ movimientos, ...caja }) => ({
      ...caja,
      esperado: resumirCaja(caja.fondoInicial, movimientos).efectivoEsperado,
    })),
    atrasadas,
    fondos,
    resumen: resumirCaja(
      fondos,
      cajas.flatMap((c) => c.movimientos),
    ),
    /** Suma de lo contado en las cajas ya cerradas. */
    contado: cajas.reduce((t, c) => t.plus(c.efectivoContado ?? 0), cero),
    diferencia: cajas.reduce((t, c) => t.plus(c.diferencia ?? 0), cero),
  };
}

export async function obtenerComprobante(movimientoId: string) {
  return db.movimientoCaja.findUnique({
    where: { id: movimientoId },
    include: {
      caja: { select: { numero: true } },
      registradoPor: PERSONA,
      reversadoPor: { select: { fecha: true, concepto: true, registradoPor: PERSONA } },
    },
  });
}

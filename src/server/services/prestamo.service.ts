import { Decimal } from "decimal.js";
import { db } from "@/lib/db";
import { Prisma, type MetodoPago } from "@/generated/prisma/client";
import { generarTablaAmortizacion, aplicarAbonoCapitalExtraordinario } from "@/lib/amortizacion/engine";
import type { CuotaCalculada } from "@/lib/amortizacion/types";
import { puedeTransicionar } from "@/lib/prestamos/estados";
import { registrarAuditoria } from "@/server/services/audit.service";
import { notificarDecisionPrestamo, notificarDesembolsoPrestamo } from "@/server/services/notificaciones.service";

/** Las notificaciones son de mejor esfuerzo: si el envío falla, no debe afectar la operación ya confirmada en la base de datos. */
function notificarSinBloquear(notificar: () => Promise<void>) {
  notificar().catch((error: unknown) => {
    console.error("No se pudo enviar la notificación del préstamo:", error);
  });
}

export interface CrearSolicitudPrestamoInput {
  socioId: string;
  montoSolicitado: number;
  plazoAnios: number;
  mesesAPagar: number;
  tasaInteresMensual: number;
  tasaInteresAnual: number;
  porcentajeGastosAdministrativos: number;
  comisionDesembolso: number;
}

async function obtenerNivelesRequeridos(monto: Prisma.Decimal) {
  const ahora = new Date();
  const configs = await db.configuracionNivelesAprobacion.findMany({
    where: {
      vigenteDesde: { lte: ahora },
      OR: [{ vigenteHasta: null }, { vigenteHasta: { gte: ahora } }],
    },
    orderBy: { nivel: "asc" },
  });

  if (configs.length === 0) {
    throw new Error("No hay niveles de aprobación configurados.");
  }

  const nivelDestino =
    configs.find(
      (c) =>
        monto.greaterThanOrEqualTo(c.montoMinimo) &&
        (c.montoMaximo === null || monto.lessThanOrEqualTo(c.montoMaximo)),
    ) ?? configs[configs.length - 1];

  return configs.filter((c) => c.nivel <= nivelDestino.nivel);
}

export async function crearSolicitudPrestamo(
  input: CrearSolicitudPrestamoInput,
  solicitadoPorId: string,
) {
  const montoSolicitado = new Prisma.Decimal(input.montoSolicitado);
  const porcentajeGastos = new Prisma.Decimal(input.porcentajeGastosAdministrativos);
  const comisionDesembolso = new Prisma.Decimal(input.comisionDesembolso);

  const gastosAdministrativos = montoSolicitado.times(porcentajeGastos).toDecimalPlaces(2);
  const montoADepositar = montoSolicitado.minus(gastosAdministrativos).minus(comisionDesembolso);

  const niveles = await obtenerNivelesRequeridos(montoSolicitado);
  const nivelAprobacionRequerido = niveles.at(-1)!.nivel;

  return db.prestamo.create({
    data: {
      socioId: input.socioId,
      solicitadoPorId,
      montoSolicitado,
      plazoAnios: input.plazoAnios,
      mesesAPagar: input.mesesAPagar,
      tasaInteresMensual: input.tasaInteresMensual,
      tasaInteresAnual: input.tasaInteresAnual,
      porcentajeGastosAdministrativos: porcentajeGastos,
      gastosAdministrativos,
      comisionDesembolso,
      montoADepositar,
      nivelAprobacionRequerido,
      nivelAprobacionActual: niveles[0].nivel,
      estado: "EN_APROBACION",
    },
  });
}

export async function listarPrestamos(filtro?: { socioId?: string }) {
  return db.prestamo.findMany({
    where: filtro,
    include: {
      socio: { select: { id: true, nombres: true, apellidos: true, numeroSocio: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function obtenerPrestamoPorId(prestamoId: string) {
  return db.prestamo.findUnique({
    where: { id: prestamoId },
    include: {
      socio: { select: { id: true, nombres: true, apellidos: true, numeroSocio: true } },
      solicitadoPor: { select: { nombre: true, apellido: true } },
      aprobadoPor: { select: { nombre: true, apellido: true } },
      desembolsadoPor: { select: { nombre: true, apellido: true } },
      aprobaciones: {
        include: { usuario: { select: { nombre: true, apellido: true, rol: true } } },
        orderBy: { nivel: "asc" },
      },
      cuotas: { orderBy: { numeroCuota: "asc" } },
      abonosCapital: { orderBy: { createdAt: "desc" } },
      prestamoOrigen: { select: { id: true } },
      prestamoRefinanciado: { select: { id: true } },
    },
  });
}

/** Préstamos en EN_APROBACION cuyo nivel actual puede decidir este usuario. */
export async function listarPendientesDeAprobacionPara(usuarioId: string) {
  const usuario = await db.usuario.findUnique({ where: { id: usuarioId } });
  if (!usuario?.nivelAprobacionMax) return [];

  const ahora = new Date();
  const configs = await db.configuracionNivelesAprobacion.findMany({
    where: {
      vigenteDesde: { lte: ahora },
      OR: [{ vigenteHasta: null }, { vigenteHasta: { gte: ahora } }],
      nivel: { lte: usuario.nivelAprobacionMax },
      rolRequerido: usuario.rol === "ADMIN" ? undefined : usuario.rol,
    },
  });
  const nivelesPermitidos = configs.map((c) => c.nivel);
  if (nivelesPermitidos.length === 0) return [];

  return db.prestamo.findMany({
    where: { estado: "EN_APROBACION", nivelAprobacionActual: { in: nivelesPermitidos } },
    include: {
      socio: { select: { id: true, nombres: true, apellidos: true, numeroSocio: true } },
    },
    orderBy: { createdAt: "asc" },
  });
}

export async function obtenerConfiguracionNivel(nivel: number) {
  return db.configuracionNivelesAprobacion.findFirst({
    where: { nivel },
    orderBy: { vigenteDesde: "desc" },
  });
}

export async function registrarAprobacion(args: {
  prestamoId: string;
  usuarioId: string;
  decision: "APROBADO" | "RECHAZADO";
  comentario?: string;
}) {
  const resultado = await db.$transaction(async (tx) => {
    const prestamo = await tx.prestamo.findUniqueOrThrow({ where: { id: args.prestamoId } });

    if (prestamo.estado !== "EN_APROBACION") {
      throw new Error("ESTADO_INVALIDO");
    }

    const usuario = await tx.usuario.findUniqueOrThrow({ where: { id: args.usuarioId } });
    const nivel = prestamo.nivelAprobacionActual;
    const configNivel = await tx.configuracionNivelesAprobacion.findFirst({
      where: { nivel },
      orderBy: { vigenteDesde: "desc" },
    });

    const autorizado =
      usuario.rol === "ADMIN" ||
      (configNivel?.rolRequerido === usuario.rol && (usuario.nivelAprobacionMax ?? 0) >= nivel);

    if (!autorizado) {
      throw new Error("SIN_AUTORIZACION");
    }

    await tx.aprobacionPrestamo.create({
      data: {
        prestamoId: prestamo.id,
        nivel,
        usuarioId: args.usuarioId,
        decision: args.decision,
        comentario: args.comentario,
      },
    });

    await registrarAuditoria(tx, {
      usuarioId: args.usuarioId,
      accion: args.decision === "APROBADO" ? "APROBAR_NIVEL_PRESTAMO" : "RECHAZAR_PRESTAMO",
      entidad: "Prestamo",
      entidadId: prestamo.id,
      detalle: { nivel, comentario: args.comentario ?? null },
    });

    if (args.decision === "RECHAZADO") {
      if (!puedeTransicionar(prestamo.estado, "RECHAZADO")) throw new Error("TRANSICION_INVALIDA");
      return tx.prestamo.update({
        where: { id: prestamo.id },
        data: { estado: "RECHAZADO" },
      });
    }

    const esUltimoNivel = nivel >= prestamo.nivelAprobacionRequerido;

    if (esUltimoNivel) {
      if (!puedeTransicionar(prestamo.estado, "APROBADO")) throw new Error("TRANSICION_INVALIDA");
      return tx.prestamo.update({
        where: { id: prestamo.id },
        data: {
          estado: "APROBADO",
          fechaAprobado: new Date(),
          aprobadoPorId: args.usuarioId,
        },
      });
    }

    return tx.prestamo.update({
      where: { id: prestamo.id },
      data: { nivelAprobacionActual: nivel + 1 },
    });
  });

  notificarSinBloquear(() => notificarDecisionPrestamo(resultado));

  return resultado;
}

export async function desembolsarPrestamo(args: { prestamoId: string; desembolsadoPorId: string }) {
  const resultado = await db.$transaction(async (tx) => {
    const prestamo = await tx.prestamo.findUniqueOrThrow({ where: { id: args.prestamoId } });

    if (prestamo.estado !== "APROBADO") {
      throw new Error("ESTADO_INVALIDO");
    }
    if (!puedeTransicionar(prestamo.estado, "ACTIVO")) {
      throw new Error("TRANSICION_INVALIDA");
    }

    const fechaDesembolso = new Date();
    const tabla = generarTablaAmortizacion({
      monto: prestamo.montoSolicitado,
      tasaMensual: prestamo.tasaInteresMensual,
      meses: prestamo.mesesAPagar,
      fechaInicio: fechaDesembolso,
    });

    await tx.cuotaAmortizacion.createMany({
      data: tabla.cuotas.map((cuota) => ({
        prestamoId: prestamo.id,
        numeroCuota: cuota.numero,
        fechaVencimiento: cuota.fechaVencimiento,
        abonoCapital: cuota.abonoCapital.toFixed(2),
        abonoInteres: cuota.abonoInteres.toFixed(2),
        cuota: cuota.cuota.toFixed(2),
        saldoPendiente: cuota.saldoPendiente.toFixed(2),
      })),
    });

    await registrarAuditoria(tx, {
      usuarioId: args.desembolsadoPorId,
      accion: "DESEMBOLSAR_PRESTAMO",
      entidad: "Prestamo",
      entidadId: prestamo.id,
    });

    return tx.prestamo.update({
      where: { id: prestamo.id },
      data: {
        estado: "ACTIVO",
        fechaDesembolso,
        desembolsadoPorId: args.desembolsadoPorId,
      },
    });
  });

  notificarSinBloquear(() => notificarDesembolsoPrestamo(resultado));

  return resultado;
}

export async function registrarAbonoCapitalExtraordinario(args: {
  prestamoId: string;
  monto: number;
  metodoPago: MetodoPago;
  referencia?: string;
  registradoPorId: string;
}) {
  return db.$transaction(async (tx) => {
    const prestamo = await tx.prestamo.findUniqueOrThrow({ where: { id: args.prestamoId } });

    if (prestamo.estado !== "ACTIVO" && prestamo.estado !== "EN_MORA") {
      throw new Error("ESTADO_INVALIDO");
    }

    const cuotasPendientesDb = await tx.cuotaAmortizacion.findMany({
      where: { prestamoId: prestamo.id, estado: "PENDIENTE" },
      orderBy: { numeroCuota: "asc" },
    });

    if (cuotasPendientesDb.length === 0) {
      throw new Error("SIN_CUOTAS_PENDIENTES");
    }

    const cuotasPendientes: CuotaCalculada[] = cuotasPendientesDb.map((c) => ({
      numero: c.numeroCuota,
      fechaVencimiento: c.fechaVencimiento,
      abonoCapital: new Decimal(c.abonoCapital.toString()),
      abonoInteres: new Decimal(c.abonoInteres.toString()),
      cuota: new Decimal(c.cuota.toString()),
      saldoPendiente: new Decimal(c.saldoPendiente.toString()),
    }));

    const montoAbono = new Prisma.Decimal(args.monto);
    const saldoAntes = cuotasPendientes.reduce((acc, c) => acc.plus(c.cuota.toString()), new Prisma.Decimal(0));

    if (montoAbono.greaterThan(saldoAntes.toString())) {
      throw new Error("ABONO_EXCEDE_SALDO");
    }

    const nuevasCuotas = aplicarAbonoCapitalExtraordinario({
      cuotasPendientes,
      montoAbono: montoAbono.toString(),
    });

    await tx.cuotaAmortizacion.deleteMany({
      where: { prestamoId: prestamo.id, estado: "PENDIENTE" },
    });

    if (nuevasCuotas.length > 0) {
      await tx.cuotaAmortizacion.createMany({
        data: nuevasCuotas.map((c) => ({
          prestamoId: prestamo.id,
          numeroCuota: c.numero,
          fechaVencimiento: c.fechaVencimiento,
          abonoCapital: c.abonoCapital.toFixed(2),
          abonoInteres: c.abonoInteres.toFixed(2),
          cuota: c.cuota.toFixed(2),
          saldoPendiente: c.saldoPendiente.toFixed(2),
        })),
      });
    }

    const pago = await tx.pago.create({
      data: {
        prestamoId: prestamo.id,
        monto: montoAbono,
        tipo: "ABONO_CAPITAL_EXTRAORDINARIO",
        metodoPago: args.metodoPago,
        referencia: args.referencia,
        registradoPorId: args.registradoPorId,
      },
    });

    const saldoDespues = nuevasCuotas.reduce(
      (acc, c) => acc.plus(c.cuota.toString()),
      new Prisma.Decimal(0),
    );

    await tx.abonoCapital.create({
      data: {
        prestamoId: prestamo.id,
        pagoId: pago.id,
        monto: montoAbono,
        saldoAntes,
        saldoDespues,
        mesesReducidos: cuotasPendientes.length - nuevasCuotas.length,
        registradoPorId: args.registradoPorId,
      },
    });

    if (nuevasCuotas.length === 0) {
      await tx.prestamo.update({ where: { id: prestamo.id }, data: { estado: "PAGADO" } });
    }

    await registrarAuditoria(tx, {
      usuarioId: args.registradoPorId,
      accion: "ABONO_CAPITAL_EXTRAORDINARIO",
      entidad: "Prestamo",
      entidadId: prestamo.id,
      detalle: { monto: montoAbono.toString(), mesesReducidos: cuotasPendientes.length - nuevasCuotas.length },
    });

    return pago;
  });
}

import { db } from "@/lib/db";
import { Prisma, type MetodoPago } from "@/generated/prisma/client";
import { calcularMaximoAbono } from "@/lib/amortizacion/engine";
import { calcularDeuda, repartirPago } from "@/lib/cobro/engine";
import { registrarAuditoria } from "@/server/services/audit.service";
import { encolarAviso, transaccionConAvisos } from "@/server/services/avisos.service";
import { etiquetaSocio, registrarEnCaja, reversarEnCaja } from "@/server/services/caja.service";
import {
  aCuotaCalculada,
  aCuotaPorCobrar,
  bloquearPrestamo,
  CUOTA_SIN_PAGAR,
  respaldarCuotas,
  restaurarCuotas,
  siguienteRecibo,
  sincronizarEstados,
} from "@/server/services/cuotas";

interface DatosPago {
  prestamoId: string;
  metodoPago: MetodoPago;
  referencia?: string;
  registradoPorId: string;
}

/** El monto supera lo que se puede cobrar; `maximo` es lo que sí se puede. */
export class PagoExcedeDeudaError extends Error {
  constructor(readonly maximo: string) {
    super("PAGO_EXCEDE_DEUDA");
  }
}

function condicionesMora(prestamo: { tasaMoraMensual: Prisma.Decimal; diasGracia: number }) {
  return {
    tasaMoraMensual: prestamo.tasaMoraMensual.toString(),
    diasGracia: prestamo.diasGracia,
  };
}

/** Anota en la caja de quien cobró un pago recién registrado y avisa al socio. */
export async function anotarPagoEnCaja(
  tx: Prisma.TransactionClient,
  pago: {
    id: string;
    numeroRecibo: number;
    monto: Prisma.Decimal;
    metodoPago: MetodoPago;
    registradoPorId: string;
  },
  socioId: string,
) {
  await registrarEnCaja(tx, {
    usuarioId: pago.registradoPorId,
    tipo: "PAGO_PRESTAMO",
    metodoPago: pago.metodoPago,
    monto: pago.monto,
    concepto: `Recibo ${pago.numeroRecibo} · ${await etiquetaSocio(tx, socioId)}`,
    pagoId: pago.id,
  });
  await encolarAviso(tx, {
    socioId,
    sobre: pago.id,
    hecho: { tipo: "PAGO_RECIBIDO", monto: pago.monto, recibo: pago.numeroRecibo },
  });
}

/** Lo que debe hoy un préstamo activo, o null si no tiene nada por cobrar. */
export async function obtenerDeuda(prestamoId: string, fecha = new Date()) {
  const prestamo = await db.prestamo.findUniqueOrThrow({
    where: { id: prestamoId },
    include: {
      cuotas: { where: { estado: { in: CUOTA_SIN_PAGAR } }, orderBy: { numeroCuota: "asc" } },
    },
  });
  if (prestamo.estado !== "ACTIVO" && prestamo.estado !== "EN_MORA") return null;

  const deuda = calcularDeuda(
    prestamo.cuotas.map(aCuotaPorCobrar),
    condicionesMora(prestamo),
    fecha,
  );
  const abonoMaximo = calcularMaximoAbono(prestamo.cuotas.map(aCuotaCalculada), fecha);
  return { ...deuda, paraLiquidar: deuda.vencido.total.plus(abonoMaximo) };
}

export async function registrarPago(args: DatosPago & { monto: number; fecha?: Date }) {
  const fecha = args.fecha ?? new Date();

  return transaccionConAvisos(async (tx) => {
    await bloquearPrestamo(tx, args.prestamoId);
    const prestamo = await tx.prestamo.findUniqueOrThrow({ where: { id: args.prestamoId } });
    if (prestamo.estado !== "ACTIVO" && prestamo.estado !== "EN_MORA") {
      throw new Error("ESTADO_INVALIDO");
    }

    const cuotas = await tx.cuotaAmortizacion.findMany({
      where: { prestamoId: prestamo.id, estado: { in: CUOTA_SIN_PAGAR } },
      orderBy: { numeroCuota: "asc" },
    });
    const cuotasSinPagar = cuotas.map(aCuotaPorCobrar);
    const condiciones = condicionesMora(prestamo);

    const { total: deuda } = calcularDeuda(cuotasSinPagar, condiciones, fecha);
    const monto = new Prisma.Decimal(args.monto);
    if (monto.greaterThan(deuda.total.toString())) {
      throw new PagoExcedeDeudaError(deuda.total.toFixed(2));
    }

    const { aplicaciones, total } = repartirPago({
      cuotasSinPagar,
      monto: monto.toString(),
      condiciones,
      fecha,
    });
    const porNumero = new Map(cuotas.map((c) => [c.numeroCuota, c]));

    const pago = await tx.pago.create({
      data: {
        prestamoId: prestamo.id,
        cuotaAmortizacionId: porNumero.get(aplicaciones[0].numero)!.id,
        monto,
        tipo: "CUOTA_NORMAL",
        metodoPago: args.metodoPago,
        referencia: args.referencia || null,
        fecha,
        registradoPorId: args.registradoPorId,
        numeroRecibo: await siguienteRecibo(tx),
        mora: total.mora.toFixed(2),
        interes: total.interes.toFixed(2),
        capital: total.capital.toFixed(2),
        respaldo: respaldarCuotas(cuotas),
        aplicaciones: {
          create: aplicaciones.map((a) => ({
            cuotaId: porNumero.get(a.numero)!.id,
            mora: a.mora.toFixed(2),
            interes: a.interes.toFixed(2),
            capital: a.capital.toFixed(2),
          })),
        },
      },
      omit: { respaldo: true },
    });

    for (const { numero, mora, interes, capital, despues } of aplicaciones) {
      const cuota = porNumero.get(numero)!;
      const moraPagada = cuota.moraPagada.plus(mora.toFixed(2));
      const saldada = despues.mora.isZero() && despues.interes.isZero() && despues.capital.isZero();
      await tx.cuotaAmortizacion.update({
        where: { id: cuota.id },
        data: {
          moraPagada,
          moraGenerada: moraPagada.plus(despues.mora.toFixed(2)),
          diasMoraCalculados: despues.diasMoraCalculados,
          interesPagado: { increment: interes.toFixed(2) },
          capitalPagado: { increment: capital.toFixed(2) },
          ...(saldada && { estado: "PAGADA" as const }),
        },
      });
    }

    const estado = await sincronizarEstados(tx, prestamo.id, fecha);
    await anotarPagoEnCaja(tx, pago, prestamo.socioId);

    await registrarAuditoria(tx, {
      usuarioId: args.registradoPorId,
      accion: "COBRAR_CUOTA",
      entidad: "Prestamo",
      entidadId: prestamo.id,
      detalle: { pagoId: pago.id, recibo: pago.numeroRecibo, monto: monto.toString() },
    });

    return { pago, liquidado: estado === "PAGADO" };
  });
}

/** Gastos y comisión de un refinanciamiento: no hay desembolso del cual descontarlos. */
export async function registrarCargosRefinanciamiento(args: DatosPago) {
  return transaccionConAvisos(async (tx) => {
    await bloquearPrestamo(tx, args.prestamoId);
    const prestamo = await tx.prestamo.findUniqueOrThrow({
      where: { id: args.prestamoId },
      include: { pagos: { where: { tipo: "CARGOS_REFINANCIAMIENTO", anuladoEn: null } } },
    });
    const monto = cargosPendientes(prestamo);
    if (monto.lessThanOrEqualTo(0)) throw new Error("SIN_CARGOS_PENDIENTES");

    const pago = await tx.pago.create({
      data: {
        prestamoId: prestamo.id,
        monto,
        tipo: "CARGOS_REFINANCIAMIENTO",
        metodoPago: args.metodoPago,
        referencia: args.referencia || null,
        registradoPorId: args.registradoPorId,
        numeroRecibo: await siguienteRecibo(tx),
      },
      omit: { respaldo: true },
    });
    await anotarPagoEnCaja(tx, pago, prestamo.socioId);
    await registrarAuditoria(tx, {
      usuarioId: args.registradoPorId,
      accion: "COBRAR_CARGOS_REFINANCIAMIENTO",
      entidad: "Prestamo",
      entidadId: prestamo.id,
      detalle: { pagoId: pago.id, recibo: pago.numeroRecibo, monto: monto.toString() },
    });
    return pago;
  });
}

export function cargosPendientes(prestamo: {
  prestamoOrigenId: string | null;
  fechaDesembolso: Date | null;
  gastosAdministrativos: Prisma.Decimal | null;
  comisionDesembolso: Prisma.Decimal;
  pagos: { tipo: string; anuladoEn: Date | null }[];
}): Prisma.Decimal {
  const cobrado = prestamo.pagos.some(
    (p) => p.tipo === "CARGOS_REFINANCIAMIENTO" && p.anuladoEn === null,
  );
  if (!prestamo.prestamoOrigenId || !prestamo.fechaDesembolso || cobrado) {
    return new Prisma.Decimal(0);
  }
  return prestamo.comisionDesembolso.plus(prestamo.gastosAdministrativos ?? 0);
}

/**
 * Anula un pago y deja el préstamo como estaba antes. Solo el último, porque
 * los siguientes se repartieron contando con él; y lo autoriza una persona
 * distinta de quien lo cobró.
 */
export async function anularPago(args: { pagoId: string; usuarioId: string; motivo: string }) {
  const { prestamoId } = await db.pago.findUniqueOrThrow({
    where: { id: args.pagoId },
    select: { prestamoId: true },
  });

  return transaccionConAvisos(async (tx) => {
    await bloquearPrestamo(tx, prestamoId);
    const pago = await tx.pago.findUniqueOrThrow({
      where: { id: args.pagoId },
      include: { prestamo: true },
    });
    if (pago.anuladoEn) throw new Error("YA_ANULADO");
    if (pago.registradoPorId === args.usuarioId) throw new Error("MISMA_PERSONA");

    if (pago.tipo !== "CARGOS_REFINANCIAMIENTO") {
      if (!["ACTIVO", "EN_MORA", "PAGADO"].includes(pago.prestamo.estado)) {
        throw new Error("ESTADO_INVALIDO");
      }
      if (!pago.respaldo) throw new Error("SIN_RESPALDO");
      const posteriores = await tx.pago.count({
        where: {
          prestamoId,
          anuladoEn: null,
          tipo: { not: "CARGOS_REFINANCIAMIENTO" },
          numeroRecibo: { gt: pago.numeroRecibo },
        },
      });
      if (posteriores > 0) throw new Error("NO_ES_EL_ULTIMO");

      await restaurarCuotas(tx, pago.respaldo);
      await sincronizarEstados(tx, prestamoId, new Date());
    }

    await reversarEnCaja(tx, {
      original: { pagoId: pago.id },
      usuarioId: args.usuarioId,
      motivo: args.motivo,
    });
    await encolarAviso(tx, {
      socioId: pago.prestamo.socioId,
      sobre: pago.id,
      hecho: { tipo: "PAGO_ANULADO", monto: pago.monto, recibo: pago.numeroRecibo },
    });
    await registrarAuditoria(tx, {
      usuarioId: args.usuarioId,
      accion: "ANULAR_PAGO",
      entidad: "Prestamo",
      entidadId: prestamoId,
      detalle: {
        pagoId: pago.id,
        recibo: pago.numeroRecibo,
        monto: pago.monto.toString(),
        motivo: args.motivo,
      },
    });

    return tx.pago.update({
      where: { id: pago.id },
      data: {
        anuladoEn: new Date(),
        anuladoPorId: args.usuarioId,
        motivoAnulacion: args.motivo,
      },
      omit: { respaldo: true },
    });
  });
}

export async function obtenerRecibo(pagoId: string) {
  return db.pago.findUnique({
    where: { id: pagoId },
    omit: { respaldo: true },
    include: {
      registradoPor: { select: { nombre: true, apellido: true } },
      anuladoPor: { select: { nombre: true, apellido: true } },
      aplicaciones: {
        include: { cuota: { select: { numeroCuota: true, fechaVencimiento: true } } },
        orderBy: { cuota: { numeroCuota: "asc" } },
      },
      prestamo: {
        select: {
          id: true,
          socio: { select: { nombres: true, apellidos: true, numeroSocio: true } },
        },
      },
    },
  });
}

/** Job diario: marca cuotas vencidas y préstamos en mora, o al día si ya no deben. */
export async function actualizarMora(fecha = new Date()) {
  const prestamos = await db.prestamo.findMany({
    where: { estado: { in: ["ACTIVO", "EN_MORA"] } },
    select: { id: true },
  });
  const resumen = { revisados: 0, enMora: 0, fallidos: 0 };

  for (const { id } of prestamos) {
    try {
      const estado = await db.$transaction(async (tx) => {
        await bloquearPrestamo(tx, id);
        const actual = await tx.prestamo.findUniqueOrThrow({ where: { id } });
        // Pudo cerrarse entre la lista y este momento.
        if (actual.estado !== "ACTIVO" && actual.estado !== "EN_MORA") return actual.estado;
        return sincronizarEstados(tx, id, fecha);
      });
      resumen.revisados++;
      if (estado === "EN_MORA") resumen.enMora++;
    } catch (error) {
      resumen.fallidos++;
      console.error(`No se pudo actualizar la mora del préstamo ${id}:`, error);
    }
  }
  return resumen;
}

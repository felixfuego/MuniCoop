import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { generarTablaRefinanciamiento } from "@/lib/amortizacion/engine";
import { registrarAuditoria } from "@/server/services/audit.service";

export interface RefinanciarPrestamoInput {
  prestamoOrigenId: string;
  tasaInteresMensual: number;
  tasaInteresAnual: number;
  plazoAnios: number;
  mesesAPagar: number;
  porcentajeGastosAdministrativos: number;
  comisionDesembolso: number;
  motivo?: string;
}

export async function refinanciarPrestamo(input: RefinanciarPrestamoInput, aprobadoPorId: string) {
  return db.$transaction(async (tx) => {
    const original = await tx.prestamo.findUniqueOrThrow({
      where: { id: input.prestamoOrigenId },
      include: { cuotas: { where: { estado: "PENDIENTE" } } },
    });

    if (original.estado !== "ACTIVO" && original.estado !== "EN_MORA") {
      throw new Error("ESTADO_INVALIDO");
    }
    if (original.cuotas.length === 0) {
      throw new Error("SIN_SALDO_PENDIENTE");
    }

    const saldoCapitalPendiente = original.cuotas.reduce(
      (acc, c) => acc.plus(c.abonoCapital),
      new Prisma.Decimal(0),
    );
    const saldoInteresPendiente = original.cuotas.reduce(
      (acc, c) => acc.plus(c.abonoInteres),
      new Prisma.Decimal(0),
    );
    const montoTotalRefinanciado = saldoCapitalPendiente.plus(saldoInteresPendiente);

    await tx.cuotaAmortizacion.deleteMany({
      where: { prestamoId: original.id, estado: "PENDIENTE" },
    });
    await tx.prestamo.update({ where: { id: original.id }, data: { estado: "REFINANCIADO" } });

    const porcentajeGastos = new Prisma.Decimal(input.porcentajeGastosAdministrativos);
    const comisionDesembolso = new Prisma.Decimal(input.comisionDesembolso);
    const gastosAdministrativos = montoTotalRefinanciado.times(porcentajeGastos).toDecimalPlaces(2);
    const montoADepositar = montoTotalRefinanciado.minus(gastosAdministrativos).minus(comisionDesembolso);
    const fechaInicio = new Date();

    const nuevo = await tx.prestamo.create({
      data: {
        socioId: original.socioId,
        solicitadoPorId: aprobadoPorId,
        aprobadoPorId,
        desembolsadoPorId: aprobadoPorId,
        prestamoOrigenId: original.id,
        fechaAprobado: fechaInicio,
        fechaDesembolso: fechaInicio,
        montoSolicitado: montoTotalRefinanciado,
        plazoAnios: input.plazoAnios,
        mesesAPagar: input.mesesAPagar,
        tasaInteresMensual: input.tasaInteresMensual,
        tasaInteresAnual: input.tasaInteresAnual,
        porcentajeGastosAdministrativos: porcentajeGastos,
        gastosAdministrativos,
        comisionDesembolso,
        montoADepositar,
        nivelAprobacionRequerido: 1,
        nivelAprobacionActual: 1,
        estado: "ACTIVO",
      },
    });

    const tabla = generarTablaRefinanciamiento({
      saldoTrasladado: montoTotalRefinanciado,
      tasaMensualNueva: input.tasaInteresMensual,
      mesesNuevo: input.mesesAPagar,
      fechaInicio,
    });

    await tx.cuotaAmortizacion.createMany({
      data: tabla.cuotas.map((cuota) => ({
        prestamoId: nuevo.id,
        numeroCuota: cuota.numero,
        fechaVencimiento: cuota.fechaVencimiento,
        abonoCapital: cuota.abonoCapital.toFixed(2),
        abonoInteres: cuota.abonoInteres.toFixed(2),
        cuota: cuota.cuota.toFixed(2),
        saldoPendiente: cuota.saldoPendiente.toFixed(2),
      })),
    });

    await tx.refinanciamiento.create({
      data: {
        prestamoOrigenId: original.id,
        prestamoNuevoId: nuevo.id,
        saldoCapitalPendiente,
        saldoInteresPendiente,
        montoTotalRefinanciado,
        motivo: input.motivo,
        aprobadoPorId,
      },
    });

    await registrarAuditoria(tx, {
      usuarioId: aprobadoPorId,
      accion: "REFINANCIAR_PRESTAMO",
      entidad: "Prestamo",
      entidadId: original.id,
      detalle: { prestamoNuevoId: nuevo.id, montoTotalRefinanciado: montoTotalRefinanciado.toString() },
    });

    return nuevo;
  });
}

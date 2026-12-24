import { db } from "@/lib/db";
import { Prisma, type Prestamo } from "@/generated/prisma/client";
import { calcularSaldoRefinanciable } from "@/lib/amortizacion/engine";
import { calcularDeuda } from "@/lib/cobro/engine";
import { registrarAuditoria } from "@/server/services/audit.service";
import {
  aCuotaCalculada,
  aCuotaPorCobrar,
  bloquearPrestamo,
  CUOTA_SIN_PAGAR,
} from "@/server/services/cuotas";
import { condicionesDeTipo } from "@/server/services/tipoPrestamo.service";
import { obtenerNivelesRequeridos } from "@/server/services/nivelesAprobacion.service";

export interface RefinanciarPrestamoInput {
  prestamoOrigenId: string;
  tipoPrestamoId: string;
  mesesAPagar: number;
  motivo?: string;
}

/** El saldo creció después de la aprobación; hay que cobrar `diferencia` antes de aplicar. */
export class SaldoSuperaAprobadoError extends Error {
  constructor(readonly diferencia: string) {
    super("SALDO_SUPERA_APROBADO");
  }
}

/** Saldo que pasaría hoy a un préstamo nuevo. El préstamo debe estar bloqueado por quien llama. */
async function obtenerSaldoATrasladar(tx: Prisma.TransactionClient, prestamoId: string) {
  const original = await tx.prestamo.findUniqueOrThrow({
    where: { id: prestamoId },
    include: {
      cuotas: { where: { estado: { in: CUOTA_SIN_PAGAR } }, orderBy: { numeroCuota: "asc" } },
    },
  });

  if (original.estado !== "ACTIVO" && original.estado !== "EN_MORA") {
    throw new Error("ORIGEN_NO_ACTIVO");
  }

  const ahora = new Date();
  const saldo = calcularSaldoRefinanciable(original.cuotas.map(aCuotaCalculada), ahora);
  const { mora } = calcularDeuda(
    original.cuotas.map(aCuotaPorCobrar),
    { tasaMoraMensual: original.tasaMoraMensual.toString(), diasGracia: original.diasGracia },
    ahora,
  ).total;
  const total = saldo.total.plus(mora);
  if (total.lessThanOrEqualTo(0)) {
    throw new Error("SIN_SALDO_PENDIENTE");
  }

  return {
    original,
    capital: new Prisma.Decimal(saldo.capital.toFixed(2)),
    interes: new Prisma.Decimal(saldo.interes.toFixed(2)),
    mora: new Prisma.Decimal(mora.toFixed(2)),
    total: new Prisma.Decimal(total.toFixed(2)),
  };
}

/**
 * Crea la solicitud de refinanciamiento. Pasa por los mismos niveles de
 * aprobación que un préstamo de ese monto; el préstamo original sigue vigente
 * hasta que la solicitud aprobada se aplica.
 */
export async function solicitarRefinanciamiento(
  input: RefinanciarPrestamoInput,
  solicitadoPorId: string,
) {
  return db.$transaction(async (tx) => {
    await bloquearPrestamo(tx, input.prestamoOrigenId);

    const abiertas = await tx.prestamo.count({
      where: {
        prestamoOrigenId: input.prestamoOrigenId,
        estado: { in: ["SOLICITADO", "EN_APROBACION", "APROBADO"] },
      },
    });
    if (abiertas > 0) throw new Error("REFINANCIAMIENTO_EN_TRAMITE");

    const { original, total } = await obtenerSaldoATrasladar(tx, input.prestamoOrigenId);
    const { datos } = await condicionesDeTipo(tx, input);
    const fechaSolicitud = new Date();
    const niveles = await obtenerNivelesRequeridos(total, tx, fechaSolicitud);

    const nuevo = await tx.prestamo.create({
      data: {
        ...datos,
        socioId: original.socioId,
        solicitadoPorId,
        fechaSolicitud,
        prestamoOrigenId: original.id,
        motivoRefinanciamiento: input.motivo || null,
        montoSolicitado: total,
        gastosAdministrativos: total
          .times(datos.porcentajeGastosAdministrativos)
          .toDecimalPlaces(2),
        // El dinero no se entrega: paga el préstamo anterior.
        montoADepositar: 0,
        nivelAprobacionRequerido: niveles.at(-1)!.nivel,
        nivelAprobacionActual: niveles[0].nivel,
        estado: "EN_APROBACION",
      },
    });

    await registrarAuditoria(tx, {
      usuarioId: solicitadoPorId,
      accion: "SOLICITAR_REFINANCIAMIENTO",
      entidad: "Prestamo",
      entidadId: original.id,
      detalle: { prestamoNuevoId: nuevo.id, monto: total.toString() },
    });

    return nuevo;
  });
}

/**
 * Cierra el préstamo original y traslada su saldo a `nuevo`, dentro de la
 * transacción que lo desembolsa. Devuelve el monto definitivo del préstamo nuevo.
 */
export async function trasladarSaldo(
  tx: Prisma.TransactionClient,
  nuevo: Prestamo,
): Promise<Prisma.Decimal> {
  const origenId = nuevo.prestamoOrigenId!;
  await bloquearPrestamo(tx, origenId);
  const { original, capital, interes, mora, total } = await obtenerSaldoATrasladar(tx, origenId);

  // Entre la solicitud y hoy el saldo pudo bajar (abonos) o subir (venció otra
  // cuota o corrió la mora). Si subió, la diferencia se cobra antes de aplicar.
  if (total.greaterThan(nuevo.montoSolicitado)) {
    throw new SaldoSuperaAprobadoError(total.minus(nuevo.montoSolicitado).toFixed(2));
  }

  await tx.cuotaAmortizacion.updateMany({
    where: { prestamoId: original.id, estado: { in: CUOTA_SIN_PAGAR } },
    data: { estado: "REFINANCIADA" },
  });
  await tx.prestamo.update({ where: { id: original.id }, data: { estado: "REFINANCIADO" } });
  await tx.refinanciamiento.create({
    data: {
      prestamoOrigenId: original.id,
      prestamoNuevoId: nuevo.id,
      saldoCapitalPendiente: capital,
      saldoInteresPendiente: interes,
      saldoMoraPendiente: mora,
      montoTotalRefinanciado: total,
      motivo: nuevo.motivoRefinanciamiento,
      aprobadoPorId: nuevo.aprobadoPorId!,
    },
  });

  return total;
}

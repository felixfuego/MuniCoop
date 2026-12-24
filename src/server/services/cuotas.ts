import { Decimal } from "decimal.js";
import type { CuotaAmortizacion, EstadoCuota, Prisma } from "@/generated/prisma/client";
import type { CuotaCalculada } from "@/lib/amortizacion/types";
import { diasDeAtraso, type CuotaPorCobrar } from "@/lib/cobro/engine";

export const CUOTA_SIN_PAGAR: EstadoCuota[] = ["PENDIENTE", "VENCIDA"];

const decimal = (valor: Prisma.Decimal) => new Decimal(valor.toString());

/** Lo que falta pagar de la cuota, sin mora. */
export function aCuotaCalculada(c: CuotaAmortizacion): CuotaCalculada {
  const abonoCapital = decimal(c.abonoCapital.minus(c.capitalPagado));
  const abonoInteres = decimal(c.abonoInteres.minus(c.interesPagado));
  return {
    numero: c.numeroCuota,
    fechaVencimiento: c.fechaVencimiento,
    abonoCapital,
    abonoInteres,
    cuota: abonoCapital.plus(abonoInteres),
    saldoPendiente: decimal(c.saldoPendiente),
  };
}

export function aCuotaPorCobrar(c: CuotaAmortizacion): CuotaPorCobrar {
  const { numero, fechaVencimiento, abonoCapital, abonoInteres } = aCuotaCalculada(c);
  return {
    numero,
    fechaVencimiento,
    capital: abonoCapital,
    interes: abonoInteres,
    mora: decimal(c.moraGenerada.minus(c.moraPagada)),
    diasMoraCalculados: c.diasMoraCalculados,
  };
}

/** Bloquea el préstamo hasta terminar la transacción, para que dos operaciones no se pisen. */
export async function bloquearPrestamo(tx: Prisma.TransactionClient, prestamoId: string) {
  await tx.$queryRaw`SELECT id FROM prestamos WHERE id = ${prestamoId} FOR UPDATE`;
}

/** Siguiente número de recibo, sin huecos ni repetidos aunque cobren varias cajas a la vez. */
export async function siguienteRecibo(tx: Prisma.TransactionClient): Promise<number> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('municoop:numero_recibo'))`;
  const { _max } = await tx.pago.aggregate({ _max: { numeroRecibo: true } });
  return (_max.numeroRecibo ?? 0) + 1;
}

/**
 * Pone al día los estados según lo que falta pagar: cuotas vencidas o
 * pendientes, y préstamo pagado, al día o en mora (atraso mayor que la gracia).
 */
export async function sincronizarEstados(
  tx: Prisma.TransactionClient,
  prestamoId: string,
  fecha: Date,
) {
  const prestamo = await tx.prestamo.findUniqueOrThrow({ where: { id: prestamoId } });
  const sinPagar = await tx.cuotaAmortizacion.findMany({
    where: { prestamoId, estado: { in: CUOTA_SIN_PAGAR } },
    orderBy: { numeroCuota: "asc" },
  });

  let mayorAtraso = 0;
  for (const cuota of sinPagar) {
    const atraso = diasDeAtraso(cuota.fechaVencimiento, fecha);
    mayorAtraso = Math.max(mayorAtraso, atraso);
    const estado: EstadoCuota = atraso > 0 ? "VENCIDA" : "PENDIENTE";
    if (cuota.estado !== estado) {
      await tx.cuotaAmortizacion.update({ where: { id: cuota.id }, data: { estado } });
    }
  }

  const estado =
    sinPagar.length === 0 ? "PAGADO" : mayorAtraso > prestamo.diasGracia ? "EN_MORA" : "ACTIVO";
  if (prestamo.estado !== estado) {
    await tx.prestamo.update({ where: { id: prestamoId }, data: { estado } });
  }
  return estado;
}

/** Copia de las cuotas sin pagar antes de cobrar, para poder anular el pago con exactitud. */
export function respaldarCuotas(cuotas: CuotaAmortizacion[]): Prisma.InputJsonValue {
  return cuotas.map((c) => ({
    id: c.id,
    estado: c.estado,
    abonoCapital: c.abonoCapital.toString(),
    abonoInteres: c.abonoInteres.toString(),
    cuota: c.cuota.toString(),
    saldoPendiente: c.saldoPendiente.toString(),
    capitalPagado: c.capitalPagado.toString(),
    interesPagado: c.interesPagado.toString(),
    moraPagada: c.moraPagada.toString(),
    moraGenerada: c.moraGenerada.toString(),
    diasMoraCalculados: c.diasMoraCalculados,
  }));
}

export async function restaurarCuotas(tx: Prisma.TransactionClient, respaldo: Prisma.JsonValue) {
  for (const { id, ...datos } of respaldo as unknown as (Prisma.CuotaAmortizacionUpdateInput & {
    id: string;
  })[]) {
    await tx.cuotaAmortizacion.update({ where: { id }, data: datos });
  }
}

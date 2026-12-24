import { Decimal } from "decimal.js";
import type { CuotaAmortizacion, EstadoCuota, Prisma } from "@/generated/prisma/client";
import type { CuotaCalculada } from "@/lib/amortizacion/types";

export const CUOTA_SIN_PAGAR: EstadoCuota[] = ["PENDIENTE", "VENCIDA"];

export function aCuotaCalculada(c: CuotaAmortizacion): CuotaCalculada {
  return {
    numero: c.numeroCuota,
    fechaVencimiento: c.fechaVencimiento,
    abonoCapital: new Decimal(c.abonoCapital.toString()),
    abonoInteres: new Decimal(c.abonoInteres.toString()),
    cuota: new Decimal(c.cuota.toString()),
    saldoPendiente: new Decimal(c.saldoPendiente.toString()),
  };
}

/** Bloquea el préstamo hasta terminar la transacción, para que dos operaciones no se pisen. */
export async function bloquearPrestamo(tx: Prisma.TransactionClient, prestamoId: string) {
  await tx.$queryRaw`SELECT id FROM prestamos WHERE id = ${prestamoId} FOR UPDATE`;
}

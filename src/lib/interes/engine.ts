import { Prisma } from "@/generated/prisma/client";

/** Interés mensual simple: saldo * (tasaAnual / 12), redondeado a 2 decimales. */
export function calcularInteresMensual(
  saldo: Prisma.Decimal,
  tasaAnual: Prisma.Decimal,
): Prisma.Decimal {
  return saldo.mul(tasaAnual).div(12).toDecimalPlaces(2);
}

/** Último instante del mes ("AAAA-MM") en Honduras: la tasa de ese momento es la que se paga. */
export function finDePeriodo(periodo: string): Date {
  const [anio, mes] = periodo.split("-").map(Number);
  return new Date(Date.UTC(anio, mes, 1, 6) - 1);
}

/**
 * Mes que se paga al correr la tarea: el último ya terminado, en hora de
 * Honduras (UTC-6, sin horario de verano). Formato "AAAA-MM".
 */
export function periodoAPagar(ahora: Date): string {
  const enHonduras = new Date(ahora.getTime() - 6 * 60 * 60 * 1000);
  const mesAnterior = new Date(
    Date.UTC(enHonduras.getUTCFullYear(), enHonduras.getUTCMonth() - 1, 1),
  );
  return mesAnterior.toISOString().slice(0, 7);
}
